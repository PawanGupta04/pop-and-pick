function parseAllowedOrigins() {
  const raw = process.env.CLIENT_URL || 'http://localhost:5173';
  return raw
    .split(',')
    .map((entry) => entry.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

function matchesOriginPattern(origin, pattern) {
  if (origin === pattern) return true;
  if (!pattern.includes('*')) return false;
  const escaped = pattern
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '[^.]+(?:\\.[^.]+)*');
  return new RegExp(`^${escaped}$`, 'i').test(origin);
}

function isOriginAllowed(origin) {
  if (!origin) return true;
  const cleanOrigin = origin.replace(/\/$/, '');
  const allowed = parseAllowedOrigins();
  return allowed.some((pattern) => matchesOriginPattern(cleanOrigin, pattern));
}

function corsOriginHandler(origin, callback) {
  if (isOriginAllowed(origin)) {
    return callback(null, true);
  }
  return callback(new Error(`CORS blocked for origin: ${origin}`));
}

module.exports = {
  parseAllowedOrigins,
  isOriginAllowed,
  corsOriginHandler,
};
