const prisma = require('../config/prisma');
const env = require('../config/env');
const AppError = require('../utils/appError');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { roundMoney } = require('../utils/decimal');

async function listProducts(query) {
  const { page, limit, skip } = parsePagination(query, 10, 1000);
  const where = {};

  if (query.search && query.search.trim()) {
    const keyword = query.search.trim();
    where.OR = [
      { sku: { contains: keyword } },
      { name: { contains: keyword } },
    ];
  }

  if (query.categoryId) {
    const categoryId = Number(query.categoryId);
    if (Number.isInteger(categoryId) && categoryId > 0) {
      where.categoryId = categoryId;
    }
  }

  if (query.status && ['ACTIVE', 'INACTIVE'].includes(query.status)) {
    where.status = query.status;
  }

  if (query.inStockOnly === 'true') {
    where.stockQuantity = { gt: 0 };
  }

  if (query.lowStock === 'true') {
    const threshold = Number(query.threshold) || env.lowStockThreshold;
    where.status = 'ACTIVE';
    where.stockQuantity = { lte: threshold };
  }

  const orderBy =
    query.sortBy === 'stockAsc'
      ? [{ stockQuantity: 'asc' }, { name: 'asc' }]
      : query.sortBy === 'nameAsc'
      ? [{ name: 'asc' }]
      : [{ createdAt: 'desc' }, { id: 'desc' }];

  const [items, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
      orderBy,
      skip,
      take: limit,
    }),
    prisma.product.count({ where }),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, page, limit),
  };
}

async function getProductById(id) {
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      category: {
        select: { id: true, name: true },
      },
    },
  });

  if (!product) {
    throw new AppError(404, 'Không tìm thấy sản phẩm');
  }

  return product;
}

async function createProduct(data) {
  if (data.stockQuantity !== undefined && data.stockQuantity !== null && Number(data.stockQuantity) !== 0) {
    throw new AppError(
      400,
      'Không được phép thiết lập tồn kho ban đầu khác 0. Vui lòng tạo phiếu nhập kho sau khi thêm sản phẩm'
    );
  }

  const sku = data.sku.trim().toUpperCase();
  const [existingSku, category] = await Promise.all([
    prisma.product.findUnique({ where: { sku } }),
    prisma.category.findUnique({ where: { id: Number(data.categoryId) } }),
  ]);

  if (existingSku) {
    throw new AppError(409, `Mã SKU "${sku}" đã tồn tại`);
  }

  if (!category) {
    throw new AppError(400, 'Danh mục sản phẩm không tồn tại');
  }

  return prisma.product.create({
    data: {
      sku,
      name: data.name.trim(),
      categoryId: Number(data.categoryId),
      unit: data.unit.trim(),
      costPrice: roundMoney(data.costPrice),
      salePrice: roundMoney(data.salePrice),
      stockQuantity: 0,
      imageUrl: data.imageUrl && String(data.imageUrl).trim() ? String(data.imageUrl).trim() : null,
      status: data.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
    },
    include: {
      category: {
        select: { id: true, name: true },
      },
    },
  });
}

async function updateProduct(id, data) {
  if (Object.prototype.hasOwnProperty.call(data, 'stockQuantity')) {
    throw new AppError(
      400,
      'Không được phép sửa trực tiếp tồn kho sản phẩm. Tồn kho chỉ thay đổi qua phiếu nhập kho hoặc đơn hàng'
    );
  }

  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy sản phẩm');
  }

  const updatePayload = {};

  if (data.sku !== undefined) {
    const sku = data.sku.trim().toUpperCase();
    const duplicate = await prisma.product.findFirst({
      where: { sku, NOT: { id } },
    });
    if (duplicate) {
      throw new AppError(409, `Mã SKU "${sku}" đã tồn tại`);
    }
    updatePayload.sku = sku;
  }

  if (data.categoryId !== undefined) {
    const category = await prisma.category.findUnique({
      where: { id: Number(data.categoryId) },
    });
    if (!category) {
      throw new AppError(400, 'Danh mục sản phẩm không tồn tại');
    }
    updatePayload.categoryId = Number(data.categoryId);
  }

  if (data.name !== undefined) updatePayload.name = data.name.trim();
  if (data.unit !== undefined) updatePayload.unit = data.unit.trim();
  if (data.costPrice !== undefined) updatePayload.costPrice = roundMoney(data.costPrice);
  if (data.salePrice !== undefined) updatePayload.salePrice = roundMoney(data.salePrice);
  if (data.imageUrl !== undefined) {
    updatePayload.imageUrl =
      data.imageUrl && String(data.imageUrl).trim() ? String(data.imageUrl).trim() : null;
  }
  if (data.status !== undefined && ['ACTIVE', 'INACTIVE'].includes(data.status)) {
    updatePayload.status = data.status;
  }

  return prisma.product.update({
    where: { id },
    data: updatePayload,
    include: {
      category: {
        select: { id: true, name: true },
      },
    },
  });
}

async function updateProductStatus(id, status) {
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy sản phẩm');
  }

  return prisma.product.update({
    where: { id },
    data: { status },
    include: {
      category: {
        select: { id: true, name: true },
      },
    },
  });
}

async function deleteProduct(id) {
  const existing = await prisma.product.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          orderDetails: true,
          purchaseReceiptDetails: true,
          stockTransactions: true,
        },
      },
    },
  });

  if (!existing) {
    throw new AppError(404, 'Không tìm thấy sản phẩm');
  }

  const totalRefs =
    existing._count.orderDetails +
    existing._count.purchaseReceiptDetails +
    existing._count.stockTransactions;

  if (totalRefs > 0) {
    throw new AppError(
      409,
      'Sản phẩm đã phát sinh giao dịch (đơn hàng, phiếu nhập hoặc lịch sử kho) nên không thể xóa. Vui lòng chuyển sang trạng thái ngừng kinh doanh (INACTIVE)'
    );
  }

  await prisma.product.delete({ where: { id } });
  return { deletedId: id };
}

module.exports = {
  listProducts,
  getProductById,
  createProduct,
  updateProduct,
  updateProductStatus,
  deleteProduct,
};
