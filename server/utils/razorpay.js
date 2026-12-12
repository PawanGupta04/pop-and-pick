const crypto = require('crypto');
const Razorpay = require('razorpay');

function isConfiguredValue(val) {
  const v = String(val || '').trim();
  return Boolean(v && !v.startsWith('[PASTE_') && !v.includes('placeholder'));
}

function isRazorpayConfigured() {
  return (
    isConfiguredValue(process.env.RAZORPAY_KEY_ID) &&
    isConfiguredValue(process.env.RAZORPAY_KEY_SECRET)
  );
}

function getRazorpayClient() {
  if (!isRazorpayConfigured()) {
    const err = new Error('Razorpay API keys are not configured in server/.env');
    err.status = 503;
    throw err;
  }

  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID.trim(),
    key_secret: process.env.RAZORPAY_KEY_SECRET.trim(),
  });
}

async function createRazorpayOrder({ amountInr, receipt }) {
  const client = getRazorpayClient();
  const amountPaise = Math.round(Number(amountInr) * 100);

  return client.orders.create({
    amount: amountPaise,
    currency: 'INR',
    receipt,
    payment_capture: 1,
  });
}

function verifyRazorpaySignature({ razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
  if (!isRazorpayConfigured()) {
    const err = new Error('Razorpay API keys are not configured in server/.env');
    err.status = 503;
    throw err;
  }

  const secret = process.env.RAZORPAY_KEY_SECRET.trim();
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');

  const sig = String(razorpaySignature || '');
  if (expectedSignature.length !== sig.length) {
    return false;
  }

  return crypto.timingSafeEqual(
    Buffer.from(expectedSignature, 'utf8'),
    Buffer.from(sig, 'utf8')
  );
}

module.exports = {
  isRazorpayConfigured,
  createRazorpayOrder,
  verifyRazorpaySignature,
};
