const prisma = require('../config/prisma');
const AppError = require('../utils/appError');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

async function listCustomers(query) {
  const { page, limit, skip } = parsePagination(query, 10);
  const where = {};

  if (query.search && query.search.trim()) {
    const keyword = query.search.trim();
    where.OR = [
      { fullName: { contains: keyword } },
      { phone: { contains: keyword } },
      { email: { contains: keyword } },
    ];
  }

  if (query.all === 'true') {
    const items = await prisma.customer.findMany({
      where,
      orderBy: { fullName: 'asc' },
      take: 200,
    });
    return {
      items,
      pagination: buildPaginationMeta(items.length, 1, Math.max(items.length, 1)),
    };
  }

  const [items, total] = await Promise.all([
    prisma.customer.findMany({
      where,
      include: {
        _count: { select: { orders: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take: limit,
    }),
    prisma.customer.count({ where }),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, page, limit),
  };
}

async function getCustomerById(id) {
  const customer = await prisma.customer.findUnique({
    where: { id },
    include: {
      _count: { select: { orders: true } },
    },
  });

  if (!customer) {
    throw new AppError(404, 'Không tìm thấy khách hàng');
  }

  return customer;
}

async function getCustomerOrders(customerId, query, currentUser) {
  const customer = await prisma.customer.findUnique({ where: { id: customerId } });
  if (!customer) {
    throw new AppError(404, 'Không tìm thấy khách hàng');
  }

  const { page, limit, skip } = parsePagination(query, 10);
  const where = { customerId };

  // STAFF only sees orders created by themselves
  if (currentUser.role === 'STAFF') {
    where.userId = currentUser.id;
  }

  const [items, total] = await Promise.all([
    prisma.order.findMany({
      where,
      include: {
        user: { select: { id: true, fullName: true, username: true } },
        _count: { select: { orderDetails: true } },
      },
      orderBy: [{ orderDate: 'desc' }, { id: 'desc' }],
      skip,
      take: limit,
    }),
    prisma.order.count({ where }),
  ]);

  return {
    customer,
    items,
    pagination: buildPaginationMeta(total, page, limit),
  };
}

async function createCustomer(data) {
  const normalizedPhone = data.phone && data.phone.trim() ? data.phone.trim() : null;

  if (normalizedPhone) {
    const existing = await prisma.customer.findUnique({
      where: { phone: normalizedPhone },
    });
    if (existing) {
      throw new AppError(409, `Số điện thoại "${normalizedPhone}" đã thuộc về khách hàng khác`);
    }
  }

  return prisma.customer.create({
    data: {
      fullName: data.fullName.trim(),
      phone: normalizedPhone,
      email: data.email && data.email.trim() ? data.email.trim() : null,
      address: data.address && data.address.trim() ? data.address.trim() : null,
      note: data.note && data.note.trim() ? data.note.trim() : null,
    },
    include: {
      _count: { select: { orders: true } },
    },
  });
}

async function updateCustomer(id, data) {
  const existing = await prisma.customer.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy khách hàng');
  }

  const normalizedPhone =
    data.phone !== undefined
      ? data.phone && data.phone.trim()
        ? data.phone.trim()
        : null
      : existing.phone;

  if (normalizedPhone) {
    const duplicate = await prisma.customer.findFirst({
      where: { phone: normalizedPhone, NOT: { id } },
    });
    if (duplicate) {
      throw new AppError(409, `Số điện thoại "${normalizedPhone}" đã thuộc về khách hàng khác`);
    }
  }

  return prisma.customer.update({
    where: { id },
    data: {
      fullName: data.fullName !== undefined ? data.fullName.trim() : existing.fullName,
      phone: normalizedPhone,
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
      note:
        data.note !== undefined
          ? data.note && data.note.trim()
            ? data.note.trim()
            : null
          : existing.note,
    },
    include: {
      _count: { select: { orders: true } },
    },
  });
}

async function deleteCustomer(id) {
  const existing = await prisma.customer.findUnique({
    where: { id },
    include: {
      _count: { select: { orders: true } },
    },
  });

  if (!existing) {
    throw new AppError(404, 'Không tìm thấy khách hàng');
  }

  if (existing._count.orders > 0) {
    throw new AppError(
      409,
      `Không thể xóa khách hàng "${existing.fullName}" vì đã có ${existing._count.orders} đơn hàng trong hệ thống`
    );
  }

  await prisma.customer.delete({ where: { id } });
  return { deletedId: id };
}

module.exports = {
  listCustomers,
  getCustomerById,
  getCustomerOrders,
  createCustomer,
  updateCustomer,
  deleteCustomer,
};
