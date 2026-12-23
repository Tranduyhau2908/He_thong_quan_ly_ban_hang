const AppError = require('../utils/appError');

function validateIdParam(paramName = 'id') {
  return (req, res, next) => {
    const raw = req.params[paramName];
    const id = Number(raw);
    if (!Number.isInteger(id) || id <= 0) {
      return next(new AppError(400, `Tham số ${paramName} không hợp lệ`));
    }
    req.params[paramName] = id;
    return next();
  };
}

function validateBody(validatorFn) {
  return (req, res, next) => {
    try {
      const errors = validatorFn(req.body || {});
      if (errors && errors.length > 0) {
        return next(new AppError(400, errors[0], errors));
      }
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

function isNonEmptyString(val) {
  return typeof val === 'string' && val.trim().length > 0;
}

function isNonNegativeNumber(val) {
  if (val === '' || val === null || val === undefined) return false;
  const num = Number(val);
  return Number.isFinite(num) && num >= 0;
}

function isPositiveInteger(val) {
  const num = Number(val);
  return Number.isInteger(num) && num > 0;
}

function isValidEmail(val) {
  if (val === null || val === undefined || val === '') return true;
  return typeof val === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
}

function isValidDateString(val) {
  if (!val) return false;
  const date = new Date(val);
  return !Number.isNaN(date.getTime());
}

module.exports = {
  validateIdParam,
  validateBody,
  isNonEmptyString,
  isNonNegativeNumber,
  isPositiveInteger,
  isValidEmail,
  isValidDateString,
};
