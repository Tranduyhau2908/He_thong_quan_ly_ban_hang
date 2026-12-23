const express = require('express');
const promotionController = require('../controllers/promotion.controller');
const authenticate = require('../middlewares/auth.middleware');
const authorize = require('../middlewares/rbac.middleware');
const {
  validateIdParam,
  validateBody,
  isNonEmptyString,
  isNonNegativeNumber,
  isPositiveInteger,
  isValidDateString,
} = require('../middlewares/validate.middleware');

const router = express.Router();

router.use(authenticate);

router.get('/', promotionController.listPromotions);

router.post(
  '/validate',
  validateBody((body) => {
    const errors = [];
    if (!isNonEmptyString(body.code)) errors.push('Vui lòng nhập mã khuyến mại');
    if (!isNonNegativeNumber(body.subtotalAmount)) {
      errors.push('Tổng tiền hàng tạm tính không hợp lệ');
    }
    return errors;
  }),
  promotionController.validatePromotionCode
);

const validatePromotionPayload = validateBody((body) => {
  const errors = [];
  if (!isNonEmptyString(body.code) || body.code.trim().length > 30) {
    errors.push('Mã khuyến mại không được để trống và tối đa 30 ký tự');
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(String(body.code || '').trim())) {
    errors.push('Mã khuyến mại chỉ chứa chữ cái, chữ số và ký tự _, -');
  }
  if (!isNonEmptyString(body.name) || body.name.trim().length > 150) {
    errors.push('Tên chương trình không được để trống và tối đa 150 ký tự');
  }
  if (!['PERCENT', 'FIXED'].includes(body.discountType)) {
    errors.push('Loại giảm giá phải là PERCENT hoặc FIXED');
  }
  const val = Number(body.discountValue);
  if (!Number.isFinite(val) || val <= 0) {
    errors.push('Giá trị giảm phải lớn hơn 0');
  } else if (body.discountType === 'PERCENT' && val > 100) {
    errors.push('Phần trăm giảm giá tối đa là 100%');
  }
  if (body.minOrderAmount !== undefined && body.minOrderAmount !== '' && !isNonNegativeNumber(body.minOrderAmount)) {
    errors.push('Giá trị đơn tối thiểu phải là số không âm');
  }
  if (
    body.maxDiscountAmount !== undefined &&
    body.maxDiscountAmount !== null &&
    body.maxDiscountAmount !== '' &&
    !isNonNegativeNumber(body.maxDiscountAmount)
  ) {
    errors.push('Mức giảm tối đa phải là số không âm');
  }
  if (
    body.usageLimit !== undefined &&
    body.usageLimit !== null &&
    body.usageLimit !== '' &&
    !isPositiveInteger(body.usageLimit)
  ) {
    errors.push('Giới hạn lượt sử dụng phải là số nguyên dương');
  }
  if (!isValidDateString(body.startDate) || !isValidDateString(body.endDate)) {
    errors.push('Vui lòng chọn ngày bắt đầu và ngày kết thúc hợp lệ');
  }
  return errors;
});

router.post('/', authorize('ADMIN'), validatePromotionPayload, promotionController.createPromotion);
router.put('/:id', authorize('ADMIN'), validateIdParam(), validatePromotionPayload, promotionController.updatePromotion);
router.patch(
  '/:id/status',
  authorize('ADMIN'),
  validateIdParam(),
  validateBody((body) => {
    const errors = [];
    if (typeof body.isActive !== 'boolean') errors.push('Trường isActive phải là boolean');
    return errors;
  }),
  promotionController.updatePromotionStatus
);

module.exports = router;
