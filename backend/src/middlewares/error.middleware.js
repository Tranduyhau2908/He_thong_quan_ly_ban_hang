const AppError = require('../utils/appError');

function notFoundHandler(req, res, next) {
  next(new AppError(404, `Không tìm thấy đường dẫn ${req.method} ${req.originalUrl}`));
}

function errorHandler(err, req, res, next) {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'Dữ liệu JSON gửi lên không hợp lệ',
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.details ? { errors: err.details } : {}),
    });
  }

  // Prisma known request errors
  if (err && err.code) {
    if (err.code === 'P2002') {
      const target = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : err.meta?.target;
      return res.status(409).json({
        success: false,
        message: target
          ? `Dữ liệu đã tồn tại (${target})`
          : 'Dữ liệu bị trùng lặp với bản ghi đã tồn tại',
      });
    }
    if (err.code === 'P2003') {
      return res.status(400).json({
        success: false,
        message: 'Dữ liệu liên kết không hợp lệ hoặc đang được sử dụng bởi bản ghi khác',
      });
    }
    if (err.code === 'P2025') {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy bản ghi yêu cầu',
      });
    }
  }

  console.error('[Server Error]', err);
  return res.status(500).json({
    success: false,
    message: 'Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau',
  });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
