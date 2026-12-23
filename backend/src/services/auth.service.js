const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');
const env = require('../config/env');
const AppError = require('../utils/appError');

const GENERIC_AUTH_ERROR = 'Tên đăng nhập hoặc mật khẩu không đúng';

async function login(username, password) {
  const normalizedUsername = String(username || '').trim();
  const rawPassword = String(password || '');

  const user = await prisma.user.findUnique({
    where: { username: normalizedUsername },
  });

  if (!user || !user.isActive) {
    throw new AppError(401, GENERIC_AUTH_ERROR);
  }

  const isPasswordValid = await bcrypt.compare(rawPassword, user.passwordHash);
  if (!isPasswordValid) {
    throw new AppError(401, GENERIC_AUTH_ERROR);
  }

  const token = jwt.sign(
    {
      userId: user.id,
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );

  return {
    token,
    user: {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      isActive: user.isActive,
    },
  };
}

async function changePassword(userId, currentPassword, newPassword) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user || !user.isActive) {
    throw new AppError(401, 'Tài khoản không tồn tại hoặc đã bị vô hiệu hóa');
  }

  const isCurrentValid = await bcrypt.compare(String(currentPassword || ''), user.passwordHash);
  if (!isCurrentValid) {
    throw new AppError(400, 'Mật khẩu hiện tại không đúng');
  }

  if (String(currentPassword) === String(newPassword)) {
    throw new AppError(400, 'Mật khẩu mới phải khác mật khẩu hiện tại');
  }

  const newHash = await bcrypt.hash(String(newPassword), 10);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: newHash },
  });

  return { changed: true };
}

module.exports = {
  login,
  changePassword,
};
