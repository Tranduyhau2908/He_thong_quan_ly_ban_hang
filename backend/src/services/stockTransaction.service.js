const prisma = require('../config/prisma');
const AppError = require('../utils/appError');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

function parseDateBoundary(dateStr, isEnd = false) {
  if (!dateStr) return null;
  const parts = String(dateStr).split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const [year, month, day] = parts;
  return isEnd
    ? new Date(year, month - 1, day, 23, 59, 59, 999)
    : new Date(year, month - 1, day, 0, 0, 0, 0);
}

async function listStockTransactions(query) {
  const { page, limit, skip } = parsePagination(query, 15, 1000);
  const where = {};

  if (query.productId) {
    const pid = Number(query.productId);
    if (Number.isInteger(pid) && pid > 0) {
      where.productId = pid;
    }
  }

  if (
    query.transactionType &&
    ['IMPORT', 'SALE', 'CANCEL_RETURN', 'ADJUSTMENT'].includes(query.transactionType)
  ) {
    where.transactionType = query.transactionType;
  }

  if (query.search && query.search.trim()) {
    const keyword = query.search.trim();
    where.OR = [
      { product: { name: { contains: keyword } } },
      { product: { sku: { contains: keyword } } },
      { reason: { contains: keyword } },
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
    where.createdAt = {
      ...(from ? { gte: from } : {}),
      ...(to ? { lte: to } : {}),
    };
  }

  const [items, total] = await Promise.all([
    prisma.stockTransaction.findMany({
      where,
      include: {
        product: {
          select: { id: true, sku: true, name: true, unit: true, stockQuantity: true },
        },
        user: {
          select: { id: true, username: true, fullName: true },
        },
        order: {
          select: { id: true, orderCode: true, status: true },
        },
        receipt: {
          select: { id: true, receiptCode: true },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take: limit,
    }),
    prisma.stockTransaction.count({ where }),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, page, limit),
  };
}

async function adjustStock({ productId, actualQuantity, reason }, currentUser) {
  const pid = Number(productId);
  const nextQty = Number(actualQuantity);
  const trimmedReason = String(reason || '').trim();

  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({
      where: { id: pid },
      select: { id: true, sku: true, name: true, unit: true, stockQuantity: true, status: true },
    });

    if (!product) {
      throw new AppError(404, 'Không tìm thấy sản phẩm cần kiểm kê');
    }

    const diff = nextQty - product.stockQuantity;
    if (diff === 0) {
      throw new AppError(
        400,
        `Tồn kho thực tế (${nextQty}) trùng khớp với tồn kho hệ thống hiện tại, không cần điều chỉnh`
      );
    }

    // Optimistic conditional update ensures no lost update if a sale/import happened concurrently
    const updated = await tx.product.updateMany({
      where: {
        id: pid,
        stockQuantity: product.stockQuantity,
      },
      data: {
        stockQuantity: nextQty,
      },
    });

    if (updated.count === 0) {
      throw new AppError(
        409,
        'Tồn kho sản phẩm vừa thay đổi bởi giao dịch khác. Vui lòng tải lại trước khi kiểm kê'
      );
    }

    const transaction = await tx.stockTransaction.create({
      data: {
        productId: pid,
        transactionType: 'ADJUSTMENT',
        quantityChange: diff,
        quantityAfter: nextQty,
        reason: trimmedReason,
        userId: currentUser.id,
      },
      include: {
        product: {
          select: { id: true, sku: true, name: true, unit: true, stockQuantity: true },
        },
        user: {
          select: { id: true, username: true, fullName: true },
        },
      },
    });

    return transaction;
  });
}

module.exports = {
  listStockTransactions,
  adjustStock,
};
