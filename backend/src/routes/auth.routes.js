const express = require('express');
const authController = require('../controllers/auth.controller');
const authenticate = require('../middlewares/auth.middleware');
const { validateBody, isNonEmptyString } = require('../middlewares/validate.middleware');

const router = express.Router();

router.post(
  '/login',
  validateBody((body) => {
    const errors = [];
    if (!isNonEmptyString(body.username)) errors.push('Vui lòng nhập tên đăng nhập');
    if (!isNonEmptyString(body.password)) errors.push('Vui lòng nhập mật khẩu');
    return errors;
  }),
  authController.login
);

router.get('/me', authenticate, authController.getMe);

router.patch(
  '/change-password',
  authenticate,
  validateBody((body) => {
    const errors = [];
    if (!isNonEmptyString(body.currentPassword)) {
      errors.push('Vui lòng nhập mật khẩu hiện tại');
    }
    if (!isNonEmptyString(body.newPassword) || body.newPassword.length < 6) {
      errors.push('Mật khẩu mới phải có ít nhất 6 ký tự');
    }
    return errors;
  }),
  authController.changePassword
);

module.exports = router;
