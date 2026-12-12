const express = require('express');
const ImageKit = require('imagekit');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');
const { isConfiguredValue } = require('../utils/otpService');

const router = express.Router();

function isImageKitConfigured() {
  return (
    isConfiguredValue(process.env.IMAGEKIT_PUBLIC_KEY) &&
    isConfiguredValue(process.env.IMAGEKIT_PRIVATE_KEY) &&
    isConfiguredValue(process.env.IMAGEKIT_URL_ENDPOINT)
  );
}

router.get(
  '/auth',
  verifyToken,
  requireRole('attendee', 'organizer', 'vendor', 'admin'),
  (_req, res) => {
    if (!isImageKitConfigured()) {
      return res.status(503).json({
        message:
          'ImageKit credentials (IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY, IMAGEKIT_URL_ENDPOINT) are not configured in server/.env.',
      });
    }

    const publicKey = process.env.IMAGEKIT_PUBLIC_KEY.trim();
    const privateKey = process.env.IMAGEKIT_PRIVATE_KEY.trim();
    const urlEndpoint = process.env.IMAGEKIT_URL_ENDPOINT.trim();

    const imagekit = new ImageKit({
      publicKey,
      privateKey,
      urlEndpoint,
    });

    const authParams = imagekit.getAuthenticationParameters();
    return res.json({
      token: authParams.token,
      expire: authParams.expire,
      signature: authParams.signature,
      publicKey,
      urlEndpoint,
    });
  }
);

module.exports = router;
