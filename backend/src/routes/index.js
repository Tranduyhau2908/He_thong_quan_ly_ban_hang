const express = require('express');
const authRoutes = require('./auth.routes');
const userRoutes = require('./user.routes');
const categoryRoutes = require('./category.routes');
const productRoutes = require('./product.routes');
const customerRoutes = require('./customer.routes');
const orderRoutes = require('./order.routes');
const supplierRoutes = require('./supplier.routes');
const purchaseReceiptRoutes = require('./purchaseReceipt.routes');
const stockTransactionRoutes = require('./stockTransaction.routes');
const reportRoutes = require('./report.routes');
const promotionRoutes = require('./promotion.routes');
const storeRoutes = require('./store.routes');
const chatRoutes = require('./chat.routes');

const router = express.Router();

router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Mini Sales API is running',
    timestamp: new Date().toISOString(),
  });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/categories', categoryRoutes);
router.use('/products', productRoutes);
router.use('/customers', customerRoutes);
router.use('/orders', orderRoutes);
router.use('/suppliers', supplierRoutes);
router.use('/purchase-receipts', purchaseReceiptRoutes);
router.use('/stock-transactions', stockTransactionRoutes);
router.use('/reports', reportRoutes);
router.use('/promotions', promotionRoutes);
router.use('/store', storeRoutes);
router.use('/chat', chatRoutes);

module.exports = router;
