const jwt = require('jsonwebtoken');
const env = require('../config/env');
const prisma = require('../config/prisma');
const AppError = require('../utils/appError');

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'Vui lòng đăng nhập để tiếp tục');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError(401, 'Token xác thực không hợp lệ');
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        throw new AppError(401, 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại');
      }
      throw new AppError(401, 'Token xác thực không hợp lệ');
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        username: true,
        fullName: true,
        role: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      throw new AppError(401, 'Tài khoản không tồn tại hoặc đã bị vô hiệu hóa');
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

module.exports = authenticate;
