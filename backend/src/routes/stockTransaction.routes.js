const express = require('express');
const stockTransactionController = require('../controllers/stockTransaction.controller');
const authenticate = require('../middlewares/auth.middleware');
const authorize = require('../middlewares/rbac.middleware');
const {
  validateBody,
  isPositiveInteger,
  isNonEmptyString,
} = require('../middlewares/validate.middleware');

const router = express.Router();

router.use(authenticate);

router.get('/', stockTransactionController.listStockTransactions);

router.post(
  '/adjust',
  authorize('ADMIN'),
  validateBody((body) => {
    const errors = [];
    if (!isPositiveInteger(body.productId)) {
      errors.push('Vui lòng chọn sản phẩm cần kiểm kê hợp lệ');
    }
    const qty = Number(body.actualQuantity);
    if (body.actualQuantity === '' || body.actualQuantity === null || body.actualQuantity === undefined || !Number.isInteger(qty) || qty < 0) {
      errors.push('Số lượng tồn thực tế phải là số nguyên không âm (>= 0)');
    }
    if (!isNonEmptyString(body.reason) || body.reason.trim().length < 3 || body.reason.trim().length > 255) {
      errors.push('Vui lòng nhập lý do điều chỉnh tồn kho (từ 3 đến 255 ký tự)');
    }
    return errors;
  }),
  stockTransactionController.adjustStock
);

module.exports = router;
