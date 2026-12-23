const stockTransactionService = require('../services/stockTransaction.service');

async function listStockTransactions(req, res, next) {
  try {
    const result = await stockTransactionService.listStockTransactions(req.query);
    res.json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

async function adjustStock(req, res, next) {
  try {
    const transaction = await stockTransactionService.adjustStock(req.body, req.user);
    res.status(201).json({
      success: true,
      message: `Đã kiểm kê điều chỉnh tồn kho (${transaction.quantityChange > 0 ? `+${transaction.quantityChange}` : transaction.quantityChange}) thành công`,
      data: transaction,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listStockTransactions,
  adjustStock,
};
