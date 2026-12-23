const express = require('express');
const purchaseReceiptController = require('../controllers/purchaseReceipt.controller');
const authenticate = require('../middlewares/auth.middleware');
const {
  validateIdParam,
  validateBody,
  isPositiveInteger,
  isNonNegativeNumber,
} = require('../middlewares/validate.middleware');

const router = express.Router();

router.use(authenticate);

router.get('/', purchaseReceiptController.listPurchaseReceipts);
router.get('/:id', validateIdParam(), purchaseReceiptController.getPurchaseReceiptById);

router.post(
  '/',
  validateBody((body) => {
    const errors = [];
    if (!isPositiveInteger(body.supplierId)) {
      errors.push('Vui lòng chọn nhà cung cấp hợp lệ');
    }
    if (!Array.isArray(body.items) || body.items.length === 0) {
      errors.push('Phiếu nhập kho phải có ít nhất 1 sản phẩm');
      return errors;
    }
    body.items.forEach((item, index) => {
      if (!isPositiveInteger(item?.productId)) {
        errors.push(`Dòng #${index + 1}: mã sản phẩm không hợp lệ`);
      }
      if (!isPositiveInteger(item?.quantity)) {
        errors.push(`Dòng #${index + 1}: số lượng nhập phải là số nguyên dương`);
      }
      if (!isNonNegativeNumber(item?.importPrice)) {
        errors.push(`Dòng #${index + 1}: giá nhập phải là số không âm`);
      }
    });
    if (body.note !== undefined && body.note !== null && String(body.note).length > 255) {
      errors.push('Ghi chú phiếu nhập tối đa 255 ký tự');
    }
    return errors;
  }),
  purchaseReceiptController.createPurchaseReceipt
);

// Intentionally no PUT / PATCH / DELETE routes (immutable after save)

module.exports = router;
