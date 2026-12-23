const crypto = require('crypto');

function formatDateSegment(date = new Date()) {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}${mm}${dd}`;
}

function generateDocumentCode(prefix, date = new Date()) {
  const datePart = formatDateSegment(date);
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}${datePart}-${randomPart}`;
}

module.exports = {
  generateDocumentCode,
};
