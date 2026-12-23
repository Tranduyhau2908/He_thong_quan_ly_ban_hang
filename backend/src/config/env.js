require('dotenv').config();

const env = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET || 'mini_sales_dev_secret_change_in_production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  lowStockThreshold: parseInt(process.env.LOW_STOCK_THRESHOLD || '10', 10),
  vietqr: {
    bankId: process.env.VIETQR_BANK_ID || 'MB',
    bankName: process.env.VIETQR_BANK_NAME || 'MB Bank (Ngân hàng Quân Đội)',
    accountNo: process.env.VIETQR_ACCOUNT_NO || '0123456789',
    accountName: process.env.VIETQR_ACCOUNT_NAME || 'TIEM NHO MINI STORE',
    template: process.env.VIETQR_TEMPLATE || 'compact2',
  },
};

module.exports = env;
