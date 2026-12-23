const express = require('express');
const orderController = require('../controllers/order.controller');
const authenticate = require('../middlewares/auth.middleware');
const {
  validateIdParam,
  validateBody,
  isPositiveInteger,
} = require('../middlewares/validate.middleware');

const router = express.Router();

router.use(authenticate);

router.get('/', orderController.listOrders);
router.get('/:id', validateIdParam(), orderController.getOrderById);

router.post(
  '/',
  validateBody((body) => {
    const errors = [];
    if (body.customerId !== undefined && body.customerId !== null && body.customerId !== '') {
      if (!isPositiveInteger(body.customerId)) {
        errors.push('Mã khách hàng không hợp lệ');
      }
    }
    if (!Array.isArray(body.items) || body.items.length === 0) {
      errors.push('Đơn hàng phải có ít nhất 1 sản phẩm');
      return errors;
    }
    body.items.forEach((item, index) => {
      if (!isPositiveInteger(item?.productId)) {
        errors.push(`Dòng sản phẩm #${index + 1}: mã sản phẩm không hợp lệ`);
      }
      if (!isPositiveInteger(item?.quantity)) {
        errors.push(`Dòng sản phẩm #${index + 1}: số lượng phải là số nguyên dương`);
      }
    });
    if (body.note !== undefined && body.note !== null && String(body.note).length > 255) {
      errors.push('Ghi chú đơn hàng tối đa 255 ký tự');
    }
    if (
      body.manualDiscountPercent !== undefined &&
      body.manualDiscountPercent !== null &&
      body.manualDiscountPercent !== ''
    ) {
      const pct = Number(body.manualDiscountPercent);
      if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
        errors.push('Phần trăm chiết khấu phải nằm trong khoảng từ 0 đến 100');
      }
    }
    if (body.paymentMethod !== undefined && !['CASH', 'COD', 'VIETQR'].includes(body.paymentMethod)) {
      errors.push('Phương thức thanh toán phải là CASH, COD hoặc VIETQR');
    }
    return errors;
  }),
  orderController.createOrder
);

router.patch('/:id/confirm', validateIdParam(), orderController.confirmOrder);
router.patch('/:id/cancel', validateIdParam(), orderController.cancelOrder);

module.exports = router;
