const storeService = require('../services/store.service');
const promotionService = require('../services/promotion.service');

async function getPaymentConfig(req, res) {
  res.json({
    success: true,
    data: storeService.getVietQrConfig(),
  });
}

async function listCategories(req, res, next) {
  try {
    const data = await storeService.listStoreCategories();
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

async function listProducts(req, res, next) {
  try {
    const data = await storeService.listStoreProducts(req.query);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

async function getProductById(req, res, next) {
  try {
    const data = await storeService.getStoreProductById(req.params.id);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

async function listPromotions(req, res, next) {
  try {
    const data = await storeService.listActivePromotions();
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

async function validatePromotion(req, res, next) {
  try {
    const data = await promotionService.validatePromotionCode(req.body);
    res.json({
      success: true,
      message: `Áp dụng mã "${data.promotion.code}" hợp lệ`,
      data,
    });
  } catch (error) {
    next(error);
  }
}

async function createOrder(req, res, next) {
  try {
    const order = await storeService.createOnlineOrder(req.body);
    res.status(201).json({
      success: true,
      message: `Đặt hàng thành công! Mã đơn của bạn là ${order.orderCode}`,
      data: order,
    });
  } catch (error) {
    next(error);
  }
}

async function listCustomerOrders(req, res, next) {
  try {
    const data = await storeService.listCustomerOrdersByPhone(req.query.phone, req.query.status);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

async function cancelOrder(req, res, next) {
  try {
    const order = await storeService.cancelPendingOnlineOrder(req.params.id, req.body.phone);
    res.json({
      success: true,
      message: 'Đã hủy đơn hàng thành công',
      data: order,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getPaymentConfig,
  listCategories,
  listProducts,
  getProductById,
  listPromotions,
  validatePromotion,
  createOrder,
  listCustomerOrders,
  cancelOrder,
};
