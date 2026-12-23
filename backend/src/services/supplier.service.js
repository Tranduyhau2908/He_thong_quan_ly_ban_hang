const prisma = require('../config/prisma');
const AppError = require('../utils/appError');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

async function listSuppliers(query) {
  const where = {};

  if (query.search && query.search.trim()) {
    const keyword = query.search.trim();
    where.OR = [
      { name: { contains: keyword } },
      { phone: { contains: keyword } },
      { email: { contains: keyword } },
    ];
  }

  if (query.all === 'true') {
    const items = await prisma.supplier.findMany({
      where,
      include: {
        _count: { select: { purchaseReceipts: true } },
      },
      orderBy: { name: 'asc' },
    });
    return {
      items,
      pagination: buildPaginationMeta(items.length, 1, Math.max(items.length, 1)),
    };
  }

  const { page, limit, skip } = parsePagination(query, 10);

  const [items, total] = await Promise.all([
    prisma.supplier.findMany({
      where,
      include: {
        _count: { select: { purchaseReceipts: true } },
      },
      orderBy: { id: 'desc' },
      skip,
      take: limit,
    }),
    prisma.supplier.count({ where }),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, page, limit),
  };
}

async function getSupplierById(id) {
  const supplier = await prisma.supplier.findUnique({
    where: { id },
    include: {
      _count: { select: { purchaseReceipts: true } },
    },
  });

  if (!supplier) {
    throw new AppError(404, 'Không tìm thấy nhà cung cấp');
  }

  return supplier;
}

async function createSupplier(data) {
  return prisma.supplier.create({
    data: {
      name: data.name.trim(),
      phone: data.phone && data.phone.trim() ? data.phone.trim() : null,
      email: data.email && data.email.trim() ? data.email.trim() : null,
      address: data.address && data.address.trim() ? data.address.trim() : null,
    },
    include: {
      _count: { select: { purchaseReceipts: true } },
    },
  });
}

async function updateSupplier(id, data) {
  const existing = await prisma.supplier.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy nhà cung cấp');
  }

  return prisma.supplier.update({
    where: { id },
    data: {
      name: data.name !== undefined ? data.name.trim() : existing.name,
      phone:
        data.phone !== undefined
          ? data.phone && data.phone.trim()
            ? data.phone.trim()
            : null
          : existing.phone,
      email:
        data.email !== undefined
          ? data.email && data.email.trim()
            ? data.email.trim()
            : null
          : existing.email,
      address:
        data.address !== undefined
          ? data.address && data.address.trim()
            ? data.address.trim()
            : null
          : existing.address,
    },
    include: {
      _count: { select: { purchaseReceipts: true } },
    },
  });
}

module.exports = {
  listSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
};
