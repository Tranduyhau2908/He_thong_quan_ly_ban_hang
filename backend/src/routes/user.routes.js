const express = require('express');
const userController = require('../controllers/user.controller');
const authenticate = require('../middlewares/auth.middleware');
const authorize = require('../middlewares/rbac.middleware');
const {
  validateIdParam,
  validateBody,
  isNonEmptyString,
  isNonNegativeNumber,
} = require('../middlewares/validate.middleware');

const router = express.Router();

router.use(authenticate, authorize('ADMIN'));

router.get('/', userController.listUsers);
router.get('/:id', validateIdParam(), userController.getUserById);

router.post(
  '/',
  validateBody((body) => {
    const errors = [];
    if (!isNonEmptyString(body.username) || body.username.trim().length < 3 || body.username.trim().length > 50) {
      errors.push('Tên đăng nhập phải từ 3 đến 50 ký tự');
    }
    if (!/^[a-zA-Z0-9_.-]+$/.test(String(body.username || '').trim())) {
      errors.push('Tên đăng nhập chỉ được chứa chữ cái, chữ số và ký tự _, ., -');
    }
    if (!isNonEmptyString(body.password) || body.password.length < 6) {
      errors.push('Mật khẩu phải có ít nhất 6 ký tự');
    }
    if (!isNonEmptyString(body.fullName) || body.fullName.trim().length > 100) {
      errors.push('Họ tên không được để trống và tối đa 100 ký tự');
    }
    if (body.role !== undefined && !['ADMIN', 'STAFF'].includes(body.role)) {
      errors.push('Vai trò phải là ADMIN hoặc STAFF');
    }
    if (
      body.monthlyKpiTarget !== undefined &&
      body.monthlyKpiTarget !== '' &&
      !isNonNegativeNumber(body.monthlyKpiTarget)
    ) {
      errors.push('Chỉ tiêu KPI tháng phải là số không âm');
    }
    return errors;
  }),
  userController.createUser
);

router.put(
  '/:id',
  validateIdParam(),
  validateBody((body) => {
    const errors = [];
    if (body.fullName !== undefined && (!isNonEmptyString(body.fullName) || body.fullName.trim().length > 100)) {
      errors.push('Họ tên không được để trống và tối đa 100 ký tự');
    }
    if (body.role !== undefined && !['ADMIN', 'STAFF'].includes(body.role)) {
      errors.push('Vai trò phải là ADMIN hoặc STAFF');
    }
    if (body.isActive !== undefined && typeof body.isActive !== 'boolean') {
      errors.push('Trạng thái hoạt động phải là kiểu boolean');
    }
    if (
      body.monthlyKpiTarget !== undefined &&
      body.monthlyKpiTarget !== '' &&
      !isNonNegativeNumber(body.monthlyKpiTarget)
    ) {
      errors.push('Chỉ tiêu KPI tháng phải là số không âm');
    }
    return errors;
  }),
  userController.updateUser
);

router.patch(
  '/:id/reset-password',
  validateIdParam(),
  validateBody((body) => {
    const errors = [];
    if (!isNonEmptyString(body.newPassword) || body.newPassword.length < 6) {
      errors.push('Mật khẩu mới phải có ít nhất 6 ký tự');
    }
    return errors;
  }),
  userController.resetPassword
);

router.patch(
  '/:id/status',
  validateIdParam(),
  validateBody((body) => {
    const errors = [];
    if (typeof body.isActive !== 'boolean') {
      errors.push('Trường isActive phải là true hoặc false');
    }
    return errors;
  }),
  userController.updateUserStatus
);

module.exports = router;
