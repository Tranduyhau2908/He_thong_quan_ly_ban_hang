const express = require('express');
const reportController = require('../controllers/report.controller');
const authenticate = require('../middlewares/auth.middleware');
const authorize = require('../middlewares/rbac.middleware');

const router = express.Router();

router.use(authenticate, authorize('ADMIN'));

router.get('/revenue', reportController.getRevenueReport);

module.exports = router;
