const reportService = require('../services/report.service');

async function getRevenueReport(req, res, next) {
  try {
    const data = await reportService.getRevenueReport(req.query);
    res.json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getRevenueReport,
};
