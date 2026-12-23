const prisma = require('../config/prisma');
const AppError = require('../utils/appError');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { generateDocumentCode } = require('../utils/codeGenerator');
const { toNumber, roundMoney } = require('../utils/decimal');
const { attachVietQr } = require('../utils/vietqr');
const {
  computePromotionDiscount,
  assertPromotionApplicable,
} = require('./promotion.service');

const STAFF_MAX_MANUAL_DISCOUNT_PERCENT = 10;

const ORDER_DETAIL_INCLUDE = {
  customer: {
    select: { id: true, fullName: true, phone: true, email: true, address: true },
  },
  user: {
    select: { id: true, username: true, fullName: true, role: true },
  },
  orderDetails: {
    include: {
      product: {
        select: { id: true, sku: true, name: true, unit: true, imageUrl: true, status: true, stockQuantity: true },
      },
    },
    orderBy: { id: 'asc' },
  },
};

function parseDateBoundary(dateStr, isEnd = false) {
  if (!dateStr) return null;
  const parts = String(dateStr).split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return null;
  }
  const [year, month, day] = parts;
  if (isEnd) {
    return new Date(year, month - 1, day, 23, 59, 59, 999);
  }
  return new Date(year, month - 1, day, 0, 0, 0, 0);
}

async function listOrders(query, currentUser) {
  const { page, limit, skip } = parsePagination(query, 10);
  const where = {};

  // RBAC: STAFF can only see their own orders
  if (currentUser.role === 'STAFF') {
    where.userId = currentUser.id;
  }

  if (query.status && ['PENDING', 'CONFIRMED', 'CANCELLED'].includes(query.status)) {
    where.status = query.status;
  }

  if (query.search && query.search.trim()) {
    const keyword = query.search.trim();
    where.OR = [
      { orderCode: { contains: keyword } },
      { customer: { fullName: { contains: keyword } } },
      { customer: { phone: { contains: keyword } } },
    ];
  }

  if (query.fromDate || query.toDate) {
    const from = parseDateBoundary(query.fromDate, false);
    const to = parseDateBoundary(query.toDate, true);
    if ((query.fromDate && !from) || (query.toDate && !to)) {
      throw new AppError(400, 'Định dạng ngày lọc không hợp lệ (YYYY-MM-DD)');
    }
    if (from && to && from > to) {
      throw new AppError(400, 'Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc');
    }
    where.orderDate = {
      ...(from ? { gte: from } : {}),
      ...(to ? { lte: to } : {}),
    };
  }

  const [items, total] = await Promise.all([
    prisma.order.findMany({
      where,
      include: {
        customer: { select: { id: true, fullName: true, phone: true } },
        user: { select: { id: true, username: true, fullName: true } },
        _count: { select: { orderDetails: true } },
      },
      orderBy: [{ orderDate: 'desc' }, { id: 'desc' }],
      skip,
      take: limit,
    }),
    prisma.order.count({ where }),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, page, limit),
  };
}

async function getOrderById(id, currentUser) {
  const order = await prisma.order.findUnique({
    where: { id },
    include: ORDER_DETAIL_INCLUDE,
  });

  if (!order) {
    throw new AppError(404, 'Không tìm thấy đơn hàng');
  }

  if (currentUser.role === 'STAFF' && order.userId !== currentUser.id) {
    throw new AppError(403, 'Bạn chỉ có quyền xem đơn hàng do chính mình lập');
  }

  return attachVietQr(order);
}

async function createOrder(data, currentUser) {
  const {
    customerId = null,
    note = null,
    items,
    promotionCode = null,
    manualDiscountPercent = 0,
    paymentMethod = 'CASH',
  } = data;

  const validPaymentMethod = ['CASH', 'COD', 'VIETQR'].includes(paymentMethod)
    ? paymentMethod
    : 'CASH';

  const hasPromoCode = Boolean(promotionCode && String(promotionCode).trim());
  const manualPercent = Number(manualDiscountPercent || 0);

  if (hasPromoCode && manualPercent > 0) {
    throw new AppError(
      400,
      'Chỉ được áp dụng mã khuyến mại HOẶC chiết khấu trực tiếp, không áp dụng đồng thời cả hai'
    );
  }

  if (
    manualPercent > 0 &&
    currentUser.role === 'STAFF' &&
    manualPercent > STAFF_MAX_MANUAL_DISCOUNT_PERCENT
  ) {
    throw new AppError(
      403,
      `Nhân viên chỉ được chiết khấu trực tiếp tối đa ${STAFF_MAX_MANUAL_DISCOUNT_PERCENT}%. Giảm cao hơn cần Quản trị viên thực hiện hoặc dùng mã khuyến mại`
    );
  }

  const seenProductIds = new Set();
  for (const item of items) {
    const pid = Number(item.productId);
    if (seenProductIds.has(pid)) {
      throw new AppError(400, 'Mỗi sản phẩm chỉ được xuất hiện một lần trong đơn hàng');
    }
    seenProductIds.add(pid);
  }

  const productIds = Array.from(seenProductIds);

  return prisma.$transaction(async (tx) => {
    if (customerId !== null && customerId !== undefined && customerId !== '') {
      const customer = await tx.customer.findUnique({
        where: { id: Number(customerId) },
      });
      if (!customer) {
        throw new AppError(400, 'Khách hàng không tồn tại');
      }
    }

    const products = await tx.product.findMany({
      where: { id: { in: productIds } },
    });

    const productMap = new Map(products.map((p) => [p.id, p]));
    const detailRows = [];
    let subtotalAmount = 0;

    for (const item of items) {
      const pid = Number(item.productId);
      const qty = Number(item.quantity);
      const product = productMap.get(pid);

      if (!product) {
        throw new AppError(400, `Sản phẩm có mã ID ${pid} không tồn tại`);
      }

      if (product.status !== 'ACTIVE') {
        throw new AppError(
          400,
          `Sản phẩm "${product.name}" (${product.sku}) đã ngừng kinh doanh, không thể tạo đơn`
        );
      }

      if (qty > product.stockQuantity) {
        throw new AppError(
          400,
          `Sản phẩm "${product.name}" không đủ tồn kho (đặt ${qty}, hiện còn ${product.stockQuantity})`
        );
      }

      const costPrice = roundMoney(toNumber(product.costPrice));
      const unitPrice = roundMoney(toNumber(product.salePrice));
      const lineTotal = roundMoney(unitPrice * qty);
      subtotalAmount = roundMoney(subtotalAmount + lineTotal);

      detailRows.push({
        productId: pid,
        quantity: qty,
        costPrice,
        unitPrice,
        lineTotal,
      });
    }

    let discountAmount = 0;
    let appliedPromotionId = null;
    let appliedPromotionCode = null;

    if (hasPromoCode) {
      const normalizedCode = String(promotionCode).trim().toUpperCase();
      const promo = await tx.promotion.findUnique({ where: { code: normalizedCode } });
      assertPromotionApplicable(promo, subtotalAmount);

      // Atomic conditional increment protects limited promotions under concurrent orders
      if (promo.usageLimit !== null) {
        const promoUpdate = await tx.promotion.updateMany({
          where: {
            id: promo.id,
            isActive: true,
            usedCount: { lt: promo.usageLimit },
          },
          data: { usedCount: { increment: 1 } },
        });
        if (promoUpdate.count === 0) {
          throw new AppError(409, `Mã khuyến mại "${promo.code}" đã hết lượt sử dụng`);
        }
      } else {
        await tx.promotion.update({
          where: { id: promo.id },
          data: { usedCount: { increment: 1 } },
        });
      }

      discountAmount = computePromotionDiscount(promo, subtotalAmount);
      appliedPromotionId = promo.id;
      appliedPromotionCode = promo.code;
    } else if (manualPercent > 0) {
      discountAmount = roundMoney((subtotalAmount * manualPercent) / 100);
    }

    const totalAmount = Math.max(0, roundMoney(subtotalAmount - discountAmount));
    const orderCode = generateDocumentCode('DH');

    const createdOrder = await tx.order.create({
      data: {
        orderCode,
        customerId: customerId ? Number(customerId) : null,
        userId: currentUser.id,
        status: 'PENDING',
        paymentMethod: validPaymentMethod,
        subtotalAmount,
        discountAmount,
        totalAmount,
        promotionId: appliedPromotionId,
        promotionCode: appliedPromotionCode,
        note: note && String(note).trim() ? String(note).trim() : null,
        orderDetails: {
          create: detailRows,
        },
      },
      include: ORDER_DETAIL_INCLUDE,
    });

    return attachVietQr(createdOrder);
  });
}

async function confirmOrder(id, currentUser) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id },
      include: {
        orderDetails: {
          include: {
            product: {
              select: { id: true, sku: true, name: true, status: true, stockQuantity: true },
            },
          },
          orderBy: { productId: 'asc' },
        },
      },
    });

    if (!order) {
      throw new AppError(404, 'Không tìm thấy đơn hàng');
    }

    if (currentUser.role === 'STAFF' && order.userId !== currentUser.id) {
      throw new AppError(403, 'Bạn chỉ có quyền xác nhận đơn hàng do chính mình lập');
    }

    if (order.status === 'CONFIRMED') {
      throw new AppError(409, 'Đơn hàng đã được xác nhận trước đó');
    }

    if (order.status === 'CANCELLED') {
      throw new AppError(409, 'Không thể xác nhận đơn hàng đã bị hủy');
    }

    // Lock and transition order atomically from PENDING -> CONFIRMED
    const orderUpdate = await tx.order.updateMany({
      where: { id: order.id, status: 'PENDING' },
      data: {
        status: 'CONFIRMED',
        confirmedAt: new Date(),
      },
    });

    if (orderUpdate.count === 0) {
      throw new AppError(409, 'Trạng thái đơn hàng đã thay đổi. Vui lòng tải lại trang');
    }

    // Deduct stock conditionally in deterministic productId order to prevent deadlocks & negative stock
    for (const detail of order.orderDetails) {
      const stockUpdate = await tx.product.updateMany({
        where: {
          id: detail.productId,
          status: 'ACTIVE',
          stockQuantity: { gte: detail.quantity },
        },
        data: {
          stockQuantity: { decrement: detail.quantity },
        },
      });

      if (stockUpdate.count === 0) {
        const freshProduct = await tx.product.findUnique({
          where: { id: detail.productId },
          select: { name: true, sku: true, status: true, stockQuantity: true },
        });

        if (!freshProduct || freshProduct.status !== 'ACTIVE') {
          throw new AppError(
            400,
            `Sản phẩm "${freshProduct?.name || detail.productId}" đã ngừng kinh doanh, không thể xác nhận đơn`
          );
        }

        throw new AppError(
          409,
          `Sản phẩm "${freshProduct.name}" không đủ tồn kho (cần ${detail.quantity}, hiện còn ${freshProduct.stockQuantity})`
        );
      }

      const afterProduct = await tx.product.findUnique({
        where: { id: detail.productId },
        select: { stockQuantity: true },
      });

      await tx.stockTransaction.create({
        data: {
          productId: detail.productId,
          transactionType: 'SALE',
          quantityChange: -detail.quantity,
          quantityAfter: afterProduct.stockQuantity,
          reason: `Xuất bán theo đơn ${order.orderCode}`,
          orderId: order.id,
          userId: currentUser.id,
        },
      });
    }

    const confirmed = await tx.order.findUnique({
      where: { id: order.id },
      include: ORDER_DETAIL_INCLUDE,
    });
    return attachVietQr(confirmed);
  });
}

async function cancelOrder(id, currentUser) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id },
      include: {
        orderDetails: {
          orderBy: { productId: 'asc' },
        },
      },
    });

    if (!order) {
      throw new AppError(404, 'Không tìm thấy đơn hàng');
    }

    if (currentUser.role === 'STAFF' && order.userId !== currentUser.id) {
      throw new AppError(403, 'Bạn chỉ có quyền hủy đơn hàng do chính mình lập');
    }

    if (order.status === 'CANCELLED') {
      throw new AppError(409, 'Đơn hàng đã bị hủy trước đó');
    }

    const previousStatus = order.status;

    // Atomic state guard prevents double-cancel and double-return under race conditions
    const stateGuard = await tx.order.updateMany({
      where: { id: order.id, status: previousStatus },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
      },
    });

    if (stateGuard.count === 0) {
      throw new AppError(409, 'Đơn hàng đã thay đổi trạng thái hoặc đã bị hủy trước đó');
    }

    // Return promotion usage slot when an order using a promo code is cancelled
    if (order.promotionId) {
      await tx.promotion.updateMany({
        where: { id: order.promotionId, usedCount: { gt: 0 } },
        data: { usedCount: { decrement: 1 } },
      });
    }

    if (previousStatus === 'CONFIRMED') {
      for (const detail of order.orderDetails) {
        const updatedProduct = await tx.product.update({
          where: { id: detail.productId },
          data: {
            stockQuantity: { increment: detail.quantity },
          },
          select: { stockQuantity: true },
        });

        await tx.stockTransaction.create({
          data: {
            productId: detail.productId,
            transactionType: 'CANCEL_RETURN',
            quantityChange: detail.quantity,
            quantityAfter: updatedProduct.stockQuantity,
            reason: `Hoàn kho do hủy đơn ${order.orderCode}`,
            orderId: order.id,
            userId: currentUser.id,
          },
        });
      }
    }

    const updatedOrder = await tx.order.findUnique({
      where: { id: order.id },
      include: ORDER_DETAIL_INCLUDE,
    });

    return attachVietQr({
      ...updatedOrder,
      restoredStock: previousStatus === 'CONFIRMED',
    });
  });
}

module.exports = {
  listOrders,
  getOrderById,
  createOrder,
  confirmOrder,
  cancelOrder,
};
