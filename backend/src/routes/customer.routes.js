const express = require('express');
const customerController = require('../controllers/customer.controller');
const authenticate = require('../middlewares/auth.middleware');
const authorize = require('../middlewares/rbac.middleware');
const {
  validateIdParam,
  validateBody,
  isNonEmptyString,
  isValidEmail,
} = require('../middlewares/validate.middleware');

const router = express.Router();

router.use(authenticate);

const validateCustomerPayload = validateBody((body) => {
  const errors = [];
  if (!isNonEmptyString(body.fullName) || body.fullName.trim().length > 100) {
    errors.push('Họ tên khách hàng không được để trống và tối đa 100 ký tự');
  }
  if (body.phone !== undefined && body.phone !== null && String(body.phone).trim().length > 20) {
    errors.push('Số điện thoại tối đa 20 ký tự');
  }
  if (!isValidEmail(body.email)) {
    errors.push('Email không đúng định dạng');
  }
  if (body.address !== undefined && body.address !== null && String(body.address).length > 255) {
    errors.push('Địa chỉ tối đa 255 ký tự');
  }
  if (body.note !== undefined && body.note !== null && String(body.note).length > 255) {
    errors.push('Ghi chú tối đa 255 ký tự');
  }
  return errors;
});

router.get('/', customerController.listCustomers);
router.get('/:id', validateIdParam(), customerController.getCustomerById);
router.get('/:id/orders', validateIdParam(), customerController.getCustomerOrders);
router.post('/', validateCustomerPayload, customerController.createCustomer);
router.put('/:id', validateIdParam(), validateCustomerPayload, customerController.updateCustomer);
router.delete('/:id', authorize('ADMIN'), validateIdParam(), customerController.deleteCustomer);

module.exports = router;
