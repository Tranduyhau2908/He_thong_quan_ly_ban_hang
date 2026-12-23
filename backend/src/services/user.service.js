const bcrypt = require('bcrypt');
const prisma = require('../config/prisma');
const AppError = require('../utils/appError');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

const USER_SELECT = {
  id: true,
  username: true,
  fullName: true,
  role: true,
  isActive: true,
  monthlyKpiTarget: true,
  createdAt: true,
  updatedAt: true,
};

async function listUsers(query) {
  const { page, limit, skip } = parsePagination(query, 10);
  const where = {};

  if (query.search && query.search.trim()) {
    const keyword = query.search.trim();
    where.OR = [
      { username: { contains: keyword } },
      { fullName: { contains: keyword } },
    ];
  }

  if (query.role && ['ADMIN', 'STAFF'].includes(query.role)) {
    where.role = query.role;
  }

  if (query.isActive !== undefined && query.isActive !== '') {
    where.isActive = query.isActive === 'true' || query.isActive === true;
  }

  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: USER_SELECT,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take: limit,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, page, limit),
  };
}

async function getUserById(id) {
  const user = await prisma.user.findUnique({
    where: { id },
    select: USER_SELECT,
  });

  if (!user) {
    throw new AppError(404, 'Không tìm thấy tài khoản');
  }

  return user;
}

async function createUser({
  username,
  password,
  fullName,
  role = 'STAFF',
  isActive = true,
  monthlyKpiTarget = 0,
}) {
  const normalizedUsername = username.trim();
  const existing = await prisma.user.findUnique({
    where: { username: normalizedUsername },
  });

  if (existing) {
    throw new AppError(409, `Tên đăng nhập "${normalizedUsername}" đã tồn tại`);
  }

  const passwordHash = await bcrypt.hash(password, 10);

  return prisma.user.create({
    data: {
      username: normalizedUsername,
      passwordHash,
      fullName: fullName.trim(),
      role,
      isActive: Boolean(isActive),
      monthlyKpiTarget: Math.max(0, Number(monthlyKpiTarget || 0)),
    },
    select: USER_SELECT,
  });
}

async function updateUser(id, data, currentUser) {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy tài khoản');
  }

  if (existing.id === currentUser.id) {
    if (data.isActive === false) {
      throw new AppError(400, 'Không thể tự vô hiệu hóa tài khoản của chính mình');
    }
    if (data.role && data.role !== 'ADMIN') {
      throw new AppError(400, 'Không thể tự hạ quyền quản trị của chính mình');
    }
  }

  const updatePayload = {};
  if (data.fullName !== undefined) updatePayload.fullName = data.fullName.trim();
  if (data.role !== undefined) updatePayload.role = data.role;
  if (data.isActive !== undefined) updatePayload.isActive = Boolean(data.isActive);
  if (data.monthlyKpiTarget !== undefined) {
    updatePayload.monthlyKpiTarget = Math.max(0, Number(data.monthlyKpiTarget || 0));
  }

  return prisma.user.update({
    where: { id },
    data: updatePayload,
    select: USER_SELECT,
  });
}

async function resetPassword(id, newPassword) {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy tài khoản');
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);

  return prisma.user.update({
    where: { id },
    data: { passwordHash },
    select: USER_SELECT,
  });
}

async function updateUserStatus(id, isActive, currentUser) {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy tài khoản');
  }

  if (existing.id === currentUser.id && !isActive) {
    throw new AppError(400, 'Không thể tự vô hiệu hóa tài khoản của chính mình');
  }

  return prisma.user.update({
    where: { id },
    data: { isActive: Boolean(isActive) },
    select: USER_SELECT,
  });
}

module.exports = {
  listUsers,
  getUserById,
  createUser,
  updateUser,
  resetPassword,
  updateUserStatus,
};
