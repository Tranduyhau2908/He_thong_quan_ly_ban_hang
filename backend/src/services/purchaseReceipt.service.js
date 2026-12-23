const prisma = require('../config/prisma');
const AppError = require('../utils/appError');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { generateDocumentCode } = require('../utils/codeGenerator');
const { roundMoney } = require('../utils/decimal');

const RECEIPT_DETAIL_INCLUDE = {
  supplier: {
    select: { id: true, name: true, phone: true, email: true, address: true },
  },
  user: {
    select: { id: true, username: true, fullName: true, role: true },
  },
  details: {
    include: {
      product: {
        select: { id: true, sku: true, name: true, unit: true, status: true, stockQuantity: true },
      },
    },
    orderBy: { id: 'asc' },
  },
};

function parseDateBoundary(dateStr, isEnd = false) {
  if (!dateStr) return null;
  const parts = String(dateStr).split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const [year, month, day] = parts;
  return isEnd
    ? new Date(year, month - 1, day, 23, 59, 59, 999)
    : new Date(year, month - 1, day, 0, 0, 0, 0);
}

async function listPurchaseReceipts(query) {
  const { page, limit, skip } = parsePagination(query, 10);
  const where = {};

  if (query.search && query.search.trim()) {
    const keyword = query.search.trim();
    where.OR = [
      { receiptCode: { contains: keyword } },
      { supplier: { name: { contains: keyword } } },
    ];
  }

  if (query.supplierId) {
    const sid = Number(query.supplierId);
    if (Number.isInteger(sid) && sid > 0) {
      where.supplierId = sid;
    }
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
    where.receiptDate = {
      ...(from ? { gte: from } : {}),
      ...(to ? { lte: to } : {}),
    };
  }

  const [items, total] = await Promise.all([
    prisma.purchaseReceipt.findMany({
      where,
      include: {
        supplier: { select: { id: true, name: true, phone: true } },
        user: { select: { id: true, username: true, fullName: true } },
        _count: { select: { details: true } },
      },
      orderBy: [{ receiptDate: 'desc' }, { id: 'desc' }],
      skip,
      take: limit,
    }),
    prisma.purchaseReceipt.count({ where }),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, page, limit),
  };
}

async function getPurchaseReceiptById(id) {
  const receipt = await prisma.purchaseReceipt.findUnique({
    where: { id },
    include: RECEIPT_DETAIL_INCLUDE,
  });

  if (!receipt) {
    throw new AppError(404, 'Không tìm thấy phiếu nhập kho');
  }

  return receipt;
}

async function createPurchaseReceipt(data, currentUser) {
  const { supplierId, note = null, items } = data;
  const uniqueProductIds = [...new Set(items.map((item) => Number(item.productId)))];

  return prisma.$transaction(async (tx) => {
    const supplier = await tx.supplier.findUnique({
      where: { id: Number(supplierId) },
    });

    if (!supplier) {
      throw new AppError(400, 'Nhà cung cấp không tồn tại');
    }

    const products = await tx.product.findMany({
      where: { id: { in: uniqueProductIds } },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    const detailRows = [];
    let totalAmount = 0;

    for (const item of items) {
      const pid = Number(item.productId);
      const qty = Number(item.quantity);
      const importPrice = roundMoney(Number(item.importPrice));
      const product = productMap.get(pid);

      if (!product) {
        throw new AppError(400, `Sản phẩm có mã ID ${pid} không tồn tại`);
      }

      if (product.status !== 'ACTIVE') {
        throw new AppError(
          400,
          `Sản phẩm "${product.name}" (${product.sku}) đang ngừng kinh doanh. Vui lòng yêu cầu Quản trị viên mở lại kinh doanh trước khi nhập kho`
        );
      }

      const lineTotal = roundMoney(qty * importPrice);
      totalAmount = roundMoney(totalAmount + lineTotal);

      detailRows.push({
        productId: pid,
        quantity: qty,
        importPrice,
        lineTotal,
      });
    }

    const receiptCode = generateDocumentCode('PN');

    const receipt = await tx.purchaseReceipt.create({
      data: {
        receiptCode,
        supplierId: Number(supplierId),
        userId: currentUser.id,
        totalAmount,
        note: note && String(note).trim() ? String(note).trim() : null,
        details: {
          create: detailRows,
        },
      },
    });

    // Sort by productId to avoid lock contention across concurrent imports
    const sortedRows = [...detailRows].sort((a, b) => a.productId - b.productId);

    for (const row of sortedRows) {
      const updatedProduct = await tx.product.update({
        where: { id: row.productId },
        data: {
          stockQuantity: { increment: row.quantity },
        },
        select: { stockQuantity: true },
      });

      await tx.stockTransaction.create({
        data: {
          productId: row.productId,
          transactionType: 'IMPORT',
          quantityChange: row.quantity,
          quantityAfter: updatedProduct.stockQuantity,
          reason: `Nhập kho theo phiếu ${receipt.receiptCode}`,
          receiptId: receipt.id,
          userId: currentUser.id,
        },
      });
    }

    return tx.purchaseReceipt.findUnique({
      where: { id: receipt.id },
      include: RECEIPT_DETAIL_INCLUDE,
    });
  });
}

module.exports = {
  listPurchaseReceipts,
  getPurchaseReceiptById,
  createPurchaseReceipt,
};
