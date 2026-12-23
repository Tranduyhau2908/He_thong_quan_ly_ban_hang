const express = require('express');
const categoryController = require('../controllers/category.controller');
const authenticate = require('../middlewares/auth.middleware');
const authorize = require('../middlewares/rbac.middleware');
const {
  validateIdParam,
  validateBody,
  isNonEmptyString,
} = require('../middlewares/validate.middleware');

const router = express.Router();

router.use(authenticate);

router.get('/', categoryController.listCategories);
router.get('/:id', validateIdParam(), categoryController.getCategoryById);

const validateCategoryPayload = validateBody((body) => {
  const errors = [];
  if (!isNonEmptyString(body.name) || body.name.trim().length > 100) {
    errors.push('Tên danh mục không được để trống và tối đa 100 ký tự');
  }
  if (body.description !== undefined && body.description !== null && String(body.description).length > 255) {
    errors.push('Mô tả danh mục tối đa 255 ký tự');
  }
  return errors;
});

router.post('/', authorize('ADMIN'), validateCategoryPayload, categoryController.createCategory);
router.put('/:id', authorize('ADMIN'), validateIdParam(), validateCategoryPayload, categoryController.updateCategory);
router.delete('/:id', authorize('ADMIN'), validateIdParam(), categoryController.deleteCategory);

module.exports = router;
