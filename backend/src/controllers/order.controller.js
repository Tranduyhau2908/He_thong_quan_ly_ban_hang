const orderService = require('../services/order.service');

async function listOrders(req, res, next) {
  try {
    const result = await orderService.listOrders(req.query, req.user);
    res.json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

async function getOrderById(req, res, next) {
  try {
    const order = await orderService.getOrderById(req.params.id, req.user);
    res.json({ success: true, data: order });
  } catch (error) {
    next(error);
  }
}

async function createOrder(req, res, next) {
  try {
    const order = await orderService.createOrder(req.body, req.user);
    res.status(201).json({
      success: true,
      message: 'Tạo đơn hàng thành công (trạng thái chờ xác nhận)',
      data: order,
    });
  } catch (error) {
    next(error);
  }
}

async function confirmOrder(req, res, next) {
  try {
    const order = await orderService.confirmOrder(req.params.id, req.user);
    res.json({
      success: true,
      message: 'Xác nhận đơn hàng thành công và đã trừ tồn kho',
      data: order,
    });
  } catch (error) {
    next(error);
  }
}

async function cancelOrder(req, res, next) {
  try {
    const order = await orderService.cancelOrder(req.params.id, req.user);
    res.json({
      success: true,
      message: order.restoredStock
        ? 'Hủy đơn hàng thành công và đã hoàn tồn kho'
        : 'Hủy đơn hàng thành công',
      data: order,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listOrders,
  getOrderById,
  createOrder,
  confirmOrder,
  cancelOrder,
};
