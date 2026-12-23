const prisma = require('../config/prisma');
const AppError = require('../utils/appError');
const { generateDocumentCode } = require('../utils/codeGenerator');
const { toNumber, roundMoney } = require('../utils/decimal');
const { attachVietQr, getVietQrConfig } = require('../utils/vietqr');
const {
  computePromotionDiscount,
  assertPromotionApplicable,
} = require('./promotion.service');

const PUBLIC_PRODUCT_SELECT = {
  id: true,
  sku: true,
  name: true,
  categoryId: true,
  unit: true,
  salePrice: true,
  stockQuantity: true,
  imageUrl: true,
  status: true,
  createdAt: true,
  category: {
    select: { id: true, name: true },
  },
};

async function listStoreCategories() {
  const categories = await prisma.category.findMany({
    include: {
      _count: {
        select: {
          products: {
            where: { status: 'ACTIVE' },
          },
        },
      },
    },
    orderBy: { name: 'asc' },
  });

  return categories.filter((c) => c._count.products > 0);
}

async function listStoreProducts(query) {
  const where = { status: 'ACTIVE' };

  if (query.search && query.search.trim()) {
    const keyword = query.search.trim();
    where.OR = [
      { name: { contains: keyword } },
      { sku: { contains: keyword } },
    ];
  }

  if (query.categoryId) {
    const cid = Number(query.categoryId);
    if (Number.isInteger(cid) && cid > 0) {
      where.categoryId = cid;
    }
  }

  let orderBy = [{ stockQuantity: 'desc' }, { createdAt: 'desc' }];
  if (query.sortBy === 'priceAsc') {
    orderBy = [{ salePrice: 'asc' }, { id: 'desc' }];
  } else if (query.sortBy === 'priceDesc') {
    orderBy = [{ salePrice: 'desc' }, { id: 'desc' }];
  } else if (query.sortBy === 'newest') {
    orderBy = [{ createdAt: 'desc' }, { id: 'desc' }];
  }

  return prisma.product.findMany({
    where,
    select: PUBLIC_PRODUCT_SELECT,
    orderBy,
    take: 100,
  });
}

async function getStoreProductById(id) {
  const product = await prisma.product.findFirst({
    where: { id, status: 'ACTIVE' },
    select: PUBLIC_PRODUCT_SELECT,
  });

  if (!product) {
    throw new AppError(404, 'Sản phẩm không tồn tại hoặc đã ngừng kinh doanh');
  }

  const related = await prisma.product.findMany({
    where: {
      status: 'ACTIVE',
      stockQuantity: { gt: 0 },
      id: { not: product.id },
    },
    select: PUBLIC_PRODUCT_SELECT,
    orderBy: [{ categoryId: product.categoryId ? 'asc' : 'desc' }, { stockQuantity: 'desc' }],
    take: 4,
  });

  // Prioritize same category first
  related.sort((a, b) => {
    const aSame = a.categoryId === product.categoryId ? 0 : 1;
    const bSame = b.categoryId === product.categoryId ? 0 : 1;
    return aSame - bSame;
  });

  return {
    product,
    relatedProducts: related.slice(0, 3),
  };
}

async function listActivePromotions() {
  const now = new Date();
  const items = await prisma.promotion.findMany({
    where: {
      isActive: true,
      startDate: { lte: now },
      endDate: { gte: now },
    },
    orderBy: [{ discountType: 'asc' }, { discountValue: 'desc' }],
  });

  return items.filter((p) => p.usageLimit === null || p.usedCount < p.usageLimit);
}

async function createOnlineOrder(data) {
  const {
    fullName,
    phone,
    address,
    note = null,
    items,
    promotionCode = null,
    paymentMethod = 'COD',
  } = data;
  const validPaymentMethod = paymentMethod === 'VIETQR' ? 'VIETQR' : 'COD';
  const cleanPhone = String(phone).trim();
  const cleanName = String(fullName).trim();
  const cleanAddress = String(address).trim();

  const seenIds = new Set();
  for (const item of items) {
    const pid = Number(item.productId);
    if (seenIds.has(pid)) {
      throw new AppError(400, 'Sản phẩm bị trùng lặp trong giỏ hàng');
    }
    seenIds.add(pid);
  }
  const productIds = Array.from(seenIds);

  return prisma.$transaction(async (tx) => {
    // Assign online orders to the primary active ADMIN so staff/admin can confirm them in /orders
    const storeOwner = await tx.user.findFirst({
      where: { role: 'ADMIN', isActive: true },
      orderBy: { id: 'asc' },
      select: { id: true },
    });

    if (!storeOwner) {
      throw new AppError(500, 'Hệ thống cửa hàng chưa có tài khoản quản trị hoạt động');
    }

    // Upsert customer by phone so customer history stays unified across online & counter orders
    const customer = await tx.customer.upsert({
      where: { phone: cleanPhone },
      update: {
        fullName: cleanName,
        address: cleanAddress,
      },
      create: {
        fullName: cleanName,
        phone: cleanPhone,
        address: cleanAddress,
        note: 'Khách đặt hàng trực tuyến',
      },
    });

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

      if (!product || product.status !== 'ACTIVE') {
        throw new AppError(
          400,
          `Sản phẩm "${product?.name || pid}" hiện không còn kinh doanh`
        );
      }

      if (qty > product.stockQuantity) {
        throw new AppError(
          400,
          `Sản phẩm "${product.name}" chỉ còn ${product.stockQuantity} ${product.unit} trong kho`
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

    if (promotionCode && String(promotionCode).trim()) {
      const normalized = String(promotionCode).trim().toUpperCase();
      const promo = await tx.promotion.findUnique({ where: { code: normalized } });
      assertPromotionApplicable(promo, subtotalAmount);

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
    }

    const totalAmount = Math.max(0, roundMoney(subtotalAmount - discountAmount));
    const orderCode = generateDocumentCode('DH');
    const cleanNote = note && String(note).trim() ? String(note).trim() : '';
    const methodLabel = validPaymentMethod === 'VIETQR' ? 'VietQR' : 'COD';
    const fullNote = `[Đặt Online - ${methodLabel}] Giao tới: ${cleanAddress}${cleanNote ? ` | Ghi chú: ${cleanNote}` : ''}`.slice(
      0,
      255
    );

    const createdOrder = await tx.order.create({
      data: {
        orderCode,
        customerId: customer.id,
        userId: storeOwner.id,
        status: 'PENDING',
        paymentMethod: validPaymentMethod,
        subtotalAmount,
        discountAmount,
        totalAmount,
        promotionId: appliedPromotionId,
        promotionCode: appliedPromotionCode,
        note: fullNote,
        orderDetails: {
          create: detailRows,
        },
      },
      include: {
        customer: { select: { id: true, fullName: true, phone: true, address: true } },
        orderDetails: {
          include: {
            product: { select: { id: true, sku: true, name: true, unit: true, imageUrl: true } },
          },
        },
      },
    });

    return attachVietQr(createdOrder);
  });
}

async function listCustomerOrdersByPhone(phone, status) {
  const cleanPhone = String(phone || '').trim();
  if (!cleanPhone) {
    throw new AppError(400, 'Vui lòng nhập số điện thoại để tra cứu đơn hàng');
  }

  const customer = await prisma.customer.findUnique({
    where: { phone: cleanPhone },
    select: { id: true, fullName: true, phone: true, email: true, address: true },
  });

  if (!customer) {
    return { customer: null, orders: [] };
  }

  const where = { customerId: customer.id };
  if (status && ['PENDING', 'CONFIRMED', 'CANCELLED'].includes(status)) {
    where.status = status;
  }

  const orders = await prisma.order.findMany({
    where,
    include: {
      orderDetails: {
        include: {
          product: {
            select: { id: true, sku: true, name: true, unit: true, imageUrl: true, category: { select: { name: true } } },
          },
        },
      },
    },
    orderBy: [{ orderDate: 'desc' }, { id: 'desc' }],
    take: 50,
  });

  return { customer, orders: orders.map(attachVietQr) };
}

async function cancelPendingOnlineOrder(orderId, phone) {
  const cleanPhone = String(phone || '').trim();
  if (!cleanPhone) {
    throw new AppError(400, 'Vui lòng cung cấp số điện thoại đặt hàng để xác nhận hủy');
  }

  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { customer: { select: { phone: true } } },
    });

    if (!order || order.customer?.phone !== cleanPhone) {
      throw new AppError(404, 'Không tìm thấy đơn hàng tương ứng với số điện thoại này');
    }

    if (order.status !== 'PENDING') {
      throw new AppError(
        409,
        order.status === 'CONFIRMED'
          ? 'Đơn hàng đã được cửa hàng xác nhận. Vui lòng liên hệ cửa hàng để được hỗ trợ hủy'
          : 'Đơn hàng đã bị hủy trước đó'
      );
    }

    const updated = await tx.order.updateMany({
      where: { id: order.id, status: 'PENDING' },
      data: { status: 'CANCELLED', cancelledAt: new Date() },
    });

    if (updated.count === 0) {
      throw new AppError(409, 'Trạng thái đơn hàng đã thay đổi, vui lòng tải lại');
    }

    if (order.promotionId) {
      await tx.promotion.updateMany({
        where: { id: order.promotionId, usedCount: { gt: 0 } },
        data: { usedCount: { decrement: 1 } },
      });
    }

    return tx.order.findUnique({
      where: { id: order.id },
      include: {
        orderDetails: {
          include: { product: { select: { id: true, sku: true, name: true, unit: true } } },
        },
      },
    });
  });
}

module.exports = {
  getVietQrConfig,
  listStoreCategories,
  listStoreProducts,
  getStoreProductById,
  listActivePromotions,
  createOnlineOrder,
  listCustomerOrdersByPhone,
  cancelPendingOnlineOrder,
};
