const customerService = require('../services/customer.service');

async function listCustomers(req, res, next) {
  try {
    const result = await customerService.listCustomers(req.query);
    res.json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

async function getCustomerById(req, res, next) {
  try {
    const customer = await customerService.getCustomerById(req.params.id);
    res.json({ success: true, data: customer });
  } catch (error) {
    next(error);
  }
}

async function getCustomerOrders(req, res, next) {
  try {
    const result = await customerService.getCustomerOrders(
      req.params.id,
      req.query,
      req.user
    );
    res.json({
      success: true,
      data: result.items,
      customer: result.customer,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

async function createCustomer(req, res, next) {
  try {
    const customer = await customerService.createCustomer(req.body);
    res.status(201).json({
      success: true,
      message: 'Thêm khách hàng thành công',
      data: customer,
    });
  } catch (error) {
    next(error);
  }
}

async function updateCustomer(req, res, next) {
  try {
    const customer = await customerService.updateCustomer(req.params.id, req.body);
    res.json({
      success: true,
      message: 'Cập nhật khách hàng thành công',
      data: customer,
    });
  } catch (error) {
    next(error);
  }
}

async function deleteCustomer(req, res, next) {
  try {
    const result = await customerService.deleteCustomer(req.params.id);
    res.json({
      success: true,
      message: 'Xóa khách hàng thành công',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listCustomers,
  getCustomerById,
  getCustomerOrders,
  createCustomer,
  updateCustomer,
  deleteCustomer,
};
