function toNumber(val) {
  if (val === null || val === undefined) return 0;
  return Number(val);
}

function roundMoney(val) {
  return Math.round((Number(val) + Number.EPSILON) * 100) / 100;
}

module.exports = {
  toNumber,
  roundMoney,
};
