/**
 * Strip all non-digits from a phone number and return the last 10 digits.
 * Returns '' when no digits are present.
 */
function normalizePhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

module.exports = {
  normalizePhone,
};
