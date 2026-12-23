const env = require('../config/env');

function getVietQrConfig() {
  return {
    bankId: env.vietqr.bankId,
    bankName: env.vietqr.bankName,
    accountNo: env.vietqr.accountNo,
    accountName: env.vietqr.accountName,
    template: env.vietqr.template,
  };
}

function buildVietQrPayload({ orderCode, totalAmount }) {
  const cfg = getVietQrConfig();
  const amount = Math.max(0, Math.round(Number(totalAmount || 0)));
  const transferContent = `THANH TOAN ${orderCode}`;

  const params = new URLSearchParams({
    amount: String(amount),
    addInfo: transferContent,
    accountName: cfg.accountName,
  });

  const qrImageUrl = `https://img.vietqr.io/image/${encodeURIComponent(cfg.bankId)}-${encodeURIComponent(
    cfg.accountNo
  )}-${encodeURIComponent(cfg.template)}.png?${params.toString()}`;

  return {
    bankId: cfg.bankId,
    bankName: cfg.bankName,
    accountNo: cfg.accountNo,
    accountName: cfg.accountName,
    amount,
    transferContent,
    qrImageUrl,
  };
}

function attachVietQr(order) {
  if (!order) return order;
  if (order.paymentMethod !== 'VIETQR') {
    return { ...order, vietQr: null };
  }
  return {
    ...order,
    vietQr: buildVietQrPayload({
      orderCode: order.orderCode,
      totalAmount: order.totalAmount,
    }),
  };
}

module.exports = {
  getVietQrConfig,
  buildVietQrPayload,
  attachVietQr,
};
