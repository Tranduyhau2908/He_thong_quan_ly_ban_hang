const AppError = require('../utils/appError');

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Vui lòng đăng nhập để tiếp tục'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError(403, 'Bạn không có quyền thực hiện chức năng này'));
    }

    return next();
  };
}

module.exports = authorize;
