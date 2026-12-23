const prisma = require('../config/prisma');
const AppError = require('../utils/appError');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

async function listCategories(query) {
  const where = {};

  if (query.search && query.search.trim()) {
    const keyword = query.search.trim();
    where.OR = [
      { name: { contains: keyword } },
      { description: { contains: keyword } },
    ];
  }

  if (query.all === 'true') {
    const items = await prisma.category.findMany({
      where,
      include: {
        _count: { select: { products: true } },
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
    prisma.category.findMany({
      where,
      include: {
        _count: { select: { products: true } },
      },
      orderBy: { id: 'desc' },
      skip,
      take: limit,
    }),
    prisma.category.count({ where }),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, page, limit),
  };
}

async function getCategoryById(id) {
  const category = await prisma.category.findUnique({
    where: { id },
    include: {
      _count: { select: { products: true } },
    },
  });

  if (!category) {
    throw new AppError(404, 'Không tìm thấy danh mục');
  }

  return category;
}

async function createCategory({ name, description }) {
  const trimmedName = name.trim();
  const existing = await prisma.category.findUnique({
    where: { name: trimmedName },
  });

  if (existing) {
    throw new AppError(409, `Danh mục "${trimmedName}" đã tồn tại`);
  }

  return prisma.category.create({
    data: {
      name: trimmedName,
      description: description ? description.trim() : null,
    },
    include: {
      _count: { select: { products: true } },
    },
  });
}

async function updateCategory(id, { name, description }) {
  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy danh mục');
  }

  const trimmedName = name.trim();
  const duplicate = await prisma.category.findFirst({
    where: {
      name: trimmedName,
      NOT: { id },
    },
  });

  if (duplicate) {
    throw new AppError(409, `Danh mục "${trimmedName}" đã tồn tại`);
  }

  return prisma.category.update({
    where: { id },
    data: {
      name: trimmedName,
      description: description !== undefined ? (description ? description.trim() : null) : existing.description,
    },
    include: {
      _count: { select: { products: true } },
    },
  });
}

async function deleteCategory(id) {
  const existing = await prisma.category.findUnique({
    where: { id },
    include: {
      _count: { select: { products: true } },
    },
  });

  if (!existing) {
    throw new AppError(404, 'Không tìm thấy danh mục');
  }

  if (existing._count.products > 0) {
    throw new AppError(
      409,
      `Không thể xóa danh mục "${existing.name}" vì đang có ${existing._count.products} sản phẩm thuộc danh mục này`
    );
  }

  await prisma.category.delete({ where: { id } });
  return { deletedId: id };
}

module.exports = {
  listCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};
