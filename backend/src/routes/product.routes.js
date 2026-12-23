const express = require('express');
const productController = require('../controllers/product.controller');
const authenticate = require('../middlewares/auth.middleware');
const authorize = require('../middlewares/rbac.middleware');
const { uploadProductImageMiddleware } = require('../middlewares/upload.middleware');
const {
  validateIdParam,
  validateBody,
  isNonEmptyString,
  isNonNegativeNumber,
  isPositiveInteger,
} = require('../middlewares/validate.middleware');

const router = express.Router();

router.use(authenticate);

router.get('/', productController.listProducts);
router.post(
  '/upload-image',
  authorize('ADMIN'),
  uploadProductImageMiddleware,
  productController.uploadProductImage
);
router.get('/:id', validateIdParam(), productController.getProductById);

router.post(
  '/',
  authorize('ADMIN'),
  validateBody((body) => {
    const errors = [];
    if (!isNonEmptyString(body.sku) || body.sku.trim().length > 50) {
      errors.push('Mã SKU không được để trống và tối đa 50 ký tự');
    }
    if (!isNonEmptyString(body.name) || body.name.trim().length > 150) {
      errors.push('Tên sản phẩm không được để trống và tối đa 150 ký tự');
    }
    if (!isPositiveInteger(body.categoryId)) {
      errors.push('Vui lòng chọn danh mục sản phẩm hợp lệ');
    }
    if (!isNonEmptyString(body.unit) || body.unit.trim().length > 30) {
      errors.push('Đơn vị tính không được để trống và tối đa 30 ký tự');
    }
    if (!isNonNegativeNumber(body.costPrice)) {
      errors.push('Giá nhập phải là số không âm');
    }
    if (!isNonNegativeNumber(body.salePrice)) {
      errors.push('Giá bán phải là số không âm');
    }
    if (body.status !== undefined && !['ACTIVE', 'INACTIVE'].includes(body.status)) {
      errors.push('Trạng thái sản phẩm phải là ACTIVE hoặc INACTIVE');
    }
    if (body.imageUrl !== undefined && body.imageUrl !== null && String(body.imageUrl).length > 500) {
      errors.push('Đường dẫn ảnh tối đa 500 ký tự');
    }
    return errors;
  }),
  productController.createProduct
);

router.put(
  '/:id',
  authorize('ADMIN'),
  validateIdParam(),
  validateBody((body) => {
    const errors = [];
    if (Object.prototype.hasOwnProperty.call(body, 'stockQuantity')) {
      errors.push('Không được phép sửa trực tiếp tồn kho sản phẩm');
    }
    if (body.sku !== undefined && (!isNonEmptyString(body.sku) || body.sku.trim().length > 50)) {
      errors.push('Mã SKU không được để trống và tối đa 50 ký tự');
    }
    if (body.name !== undefined && (!isNonEmptyString(body.name) || body.name.trim().length > 150)) {
      errors.push('Tên sản phẩm không được để trống và tối đa 150 ký tự');
    }
    if (body.categoryId !== undefined && !isPositiveInteger(body.categoryId)) {
      errors.push('Danh mục sản phẩm không hợp lệ');
    }
    if (body.unit !== undefined && (!isNonEmptyString(body.unit) || body.unit.trim().length > 30)) {
      errors.push('Đơn vị tính không được để trống và tối đa 30 ký tự');
    }
    if (body.costPrice !== undefined && !isNonNegativeNumber(body.costPrice)) {
      errors.push('Giá nhập phải là số không âm');
    }
    if (body.salePrice !== undefined && !isNonNegativeNumber(body.salePrice)) {
      errors.push('Giá bán phải là số không âm');
    }
    if (body.status !== undefined && !['ACTIVE', 'INACTIVE'].includes(body.status)) {
      errors.push('Trạng thái sản phẩm phải là ACTIVE hoặc INACTIVE');
    }
    if (body.imageUrl !== undefined && body.imageUrl !== null && String(body.imageUrl).length > 500) {
      errors.push('Đường dẫn ảnh tối đa 500 ký tự');
    }
    return errors;
  }),
  productController.updateProduct
);

router.patch(
  '/:id/status',
  authorize('ADMIN'),
  validateIdParam(),
  validateBody((body) => {
    const errors = [];
    if (!['ACTIVE', 'INACTIVE'].includes(body.status)) {
      errors.push('Trạng thái sản phẩm phải là ACTIVE hoặc INACTIVE');
    }
    return errors;
  }),
  productController.updateProductStatus
);

router.delete('/:id', authorize('ADMIN'), validateIdParam(), productController.deleteProduct);

module.exports = router;
