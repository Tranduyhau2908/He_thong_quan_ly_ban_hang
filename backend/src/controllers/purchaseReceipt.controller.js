const purchaseReceiptService = require('../services/purchaseReceipt.service');

async function listPurchaseReceipts(req, res, next) {
  try {
    const result = await purchaseReceiptService.listPurchaseReceipts(req.query);
    res.json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

async function getPurchaseReceiptById(req, res, next) {
  try {
    const receipt = await purchaseReceiptService.getPurchaseReceiptById(req.params.id);
    res.json({ success: true, data: receipt });
  } catch (error) {
    next(error);
  }
}

async function createPurchaseReceipt(req, res, next) {
  try {
    const receipt = await purchaseReceiptService.createPurchaseReceipt(req.body, req.user);
    res.status(201).json({
      success: true,
      message: 'Lập phiếu nhập kho thành công và đã cộng tồn kho',
      data: receipt,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listPurchaseReceipts,
  getPurchaseReceiptById,
  createPurchaseReceipt,
};
