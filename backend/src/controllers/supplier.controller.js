const supplierService = require('../services/supplier.service');

async function listSuppliers(req, res, next) {
  try {
    const result = await supplierService.listSuppliers(req.query);
    res.json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

async function getSupplierById(req, res, next) {
  try {
    const supplier = await supplierService.getSupplierById(req.params.id);
    res.json({ success: true, data: supplier });
  } catch (error) {
    next(error);
  }
}

async function createSupplier(req, res, next) {
  try {
    const supplier = await supplierService.createSupplier(req.body);
    res.status(201).json({
      success: true,
      message: 'Thêm nhà cung cấp thành công',
      data: supplier,
    });
  } catch (error) {
    next(error);
  }
}

async function updateSupplier(req, res, next) {
  try {
    const supplier = await supplierService.updateSupplier(req.params.id, req.body);
    res.json({
      success: true,
      message: 'Cập nhật nhà cung cấp thành công',
      data: supplier,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
};
