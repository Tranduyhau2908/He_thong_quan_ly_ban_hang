const express = require('express');
const supplierController = require('../controllers/supplier.controller');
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

const validateSupplierPayload = validateBody((body) => {
  const errors = [];
  if (!isNonEmptyString(body.name) || body.name.trim().length > 150) {
    errors.push('Tên nhà cung cấp không được để trống và tối đa 150 ký tự');
  }
  if (body.phone !== undefined && body.phone !== null && String(body.phone).trim().length > 20) {
    errors.push('Số điện thoại tối đa 20 ký tự');
  }
  if (!isValidEmail(body.email)) {
    errors.push('Email nhà cung cấp không đúng định dạng');
  }
  if (body.address !== undefined && body.address !== null && String(body.address).length > 255) {
    errors.push('Địa chỉ tối đa 255 ký tự');
  }
  return errors;
});

router.get('/', supplierController.listSuppliers);
router.get('/:id', validateIdParam(), supplierController.getSupplierById);
router.post('/', authorize('ADMIN'), validateSupplierPayload, supplierController.createSupplier);
router.put('/:id', authorize('ADMIN'), validateIdParam(), validateSupplierPayload, supplierController.updateSupplier);

module.exports = router;
