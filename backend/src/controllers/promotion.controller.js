const promotionService = require('../services/promotion.service');

async function listPromotions(req, res, next) {
  try {
    const result = await promotionService.listPromotions(req.query);
    res.json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

async function validatePromotionCode(req, res, next) {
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

async function createPromotion(req, res, next) {
  try {
    const promo = await promotionService.createPromotion(req.body);
    res.status(201).json({
      success: true,
      message: 'Tạo chương trình khuyến mại thành công',
      data: promo,
    });
  } catch (error) {
    next(error);
  }
}

async function updatePromotion(req, res, next) {
  try {
    const promo = await promotionService.updatePromotion(req.params.id, req.body);
    res.json({
      success: true,
      message: 'Cập nhật chương trình khuyến mại thành công',
      data: promo,
    });
  } catch (error) {
    next(error);
  }
}

async function updatePromotionStatus(req, res, next) {
  try {
    const promo = await promotionService.updatePromotionStatus(
      req.params.id,
      req.body.isActive
    );
    res.json({
      success: true,
      message: promo.isActive
        ? 'Đã bật lại chương trình khuyến mại'
        : 'Đã tạm ngưng chương trình khuyến mại',
      data: promo,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listPromotions,
  validatePromotionCode,
  createPromotion,
  updatePromotion,
  updatePromotionStatus,
};
