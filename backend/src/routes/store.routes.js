const express = require('express');
const storeController = require('../controllers/store.controller');
const chatController = require('../controllers/chat.controller');
const {
  validateIdParam,
  validateBody,
  isNonEmptyString,
  isPositiveInteger,
  isNonNegativeNumber,
} = require('../middlewares/validate.middleware');

const router = express.Router();

// Public storefront endpoints (no JWT required; never expose costPrice or internal user data)
router.get('/payment-config', storeController.getPaymentConfig);
router.get('/categories', storeController.listCategories);
router.get('/products', storeController.listProducts);
router.get('/products/:id', validateIdParam(), storeController.getProductById);
router.get('/promotions', storeController.listPromotions);

router.post(
  '/promotions/validate',
  validateBody((body) => {
    const errors = [];
    if (!isNonEmptyString(body.code)) errors.push('Vui lòng nhập mã khuyến mại');
    if (!isNonNegativeNumber(body.subtotalAmount)) errors.push('Tổng tiền tạm tính không hợp lệ');
    return errors;
  }),
  storeController.validatePromotion
);

router.post(
  '/orders',
  validateBody((body) => {
    const errors = [];
    if (!isNonEmptyString(body.fullName) || body.fullName.trim().length > 100) {
      errors.push('Vui lòng nhập họ và tên người nhận (tối đa 100 ký tự)');
    }
    if (!isNonEmptyString(body.phone) || !/^[0-9+\s-]{8,20}$/.test(String(body.phone).trim())) {
      errors.push('Vui lòng nhập số điện thoại hợp lệ (8–20 chữ số)');
    }
    if (!isNonEmptyString(body.address) || body.address.trim().length > 200) {
      errors.push('Vui lòng nhập địa chỉ nhận hàng');
    }
    if (!Array.isArray(body.items) || body.items.length === 0) {
      errors.push('Giỏ hàng phải có ít nhất 1 sản phẩm');
      return errors;
    }
    body.items.forEach((item, idx) => {
      if (!isPositiveInteger(item?.productId)) {
        errors.push(`Sản phẩm #${idx + 1} không hợp lệ`);
      }
      if (!isPositiveInteger(item?.quantity)) {
        errors.push(`Số lượng sản phẩm #${idx + 1} phải là số nguyên dương`);
      }
    });
    if (body.paymentMethod !== undefined && !['COD', 'VIETQR'].includes(body.paymentMethod)) {
      errors.push('Phương thức thanh toán phải là COD hoặc VIETQR');
    }
    return errors;
  }),
  storeController.createOrder
);

router.get('/orders', storeController.listCustomerOrders);

router.patch(
  '/orders/:id/cancel',
  validateIdParam(),
  validateBody((body) => {
    const errors = [];
    if (!isNonEmptyString(body.phone)) errors.push('Thiếu số điện thoại xác nhận');
    return errors;
  }),
  storeController.cancelOrder
);

// Public Customer Chat endpoints
router.post(
  '/chat/session',
  validateBody((body) => {
    const errors = [];
    if (body.customerName !== undefined && String(body.customerName).trim().length > 100) {
      errors.push('Tên khách hàng không được vượt quá 100 ký tự');
    }
    return errors;
  }),
  chatController.initCustomerSession
);
router.get('/chat/session/:sessionKey', chatController.getCustomerSession);

module.exports = router;
