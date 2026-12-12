const { execFile } = require('child_process');
const { promisify } = require('util');
const mongoose = require('mongoose');

const execFileAsync = promisify(execFile);
let memoryServer = null;

function isConfiguredUri(value) {
  const v = String(value || '').trim();
  return Boolean(v && !v.startsWith('[PASTE_') && !v.includes('placeholder'));
}

async function resolveSrvToStandardUri(srvUri) {
  if (process.platform !== 'win32' || !srvUri.startsWith('mongodb+srv://')) {
    return null;
  }

  const parsed = new URL(srvUri);
  const host = parsed.hostname;
  if (!/^[a-zA-Z0-9.-]+$/.test(host)) {
    return null;
  }

  const psScript = `
    $srv = Resolve-DnsName -Name "_mongodb._tcp.${host}" -Type SRV -ErrorAction Stop | Select-Object NameTarget, Port;
    $txt = Resolve-DnsName -Name "${host}" -Type TXT -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Strings;
    @{ srv = @($srv); txt = @($txt) } | ConvertTo-Json -Compress
  `;

  const { stdout } = await execFileAsync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-Command', psScript],
    { timeout: 6000 }
  );

  const info = JSON.parse(stdout.trim());
  const srvRecords = Array.isArray(info?.srv) ? info.srv : info?.srv ? [info.srv] : [];
  if (srvRecords.length === 0) return null;

  const hosts = srvRecords.map((r) => `${r.NameTarget}:${r.Port || 27017}`).join(',');
  const params = new URLSearchParams(parsed.search);

  if (Array.isArray(info.txt)) {
    info.txt.join('').split('&').forEach((kv) => {
      const [k, v] = kv.split('=');
      if (k && v !== undefined && !params.has(k)) {
        params.set(k, v);
      }
    });
  }

  if (!params.has('ssl') && !params.has('tls')) {
    params.set('ssl', 'true');
  }
  if (!params.has('authSource')) {
    params.set('authSource', 'admin');
  }

  const auth =
    parsed.username || parsed.password
      ? `${encodeURIComponent(decodeURIComponent(parsed.username))}:${encodeURIComponent(
          decodeURIComponent(parsed.password)
        )}@`
      : '';
  const dbPath = parsed.pathname || '/';
  return `mongodb://${auth}${hosts}${dbPath}?${params.toString()}`;
}

async function connectDB() {
  const rawUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  const mongoUri = isConfiguredUri(rawUri)
    ? rawUri.trim()
    : 'mongodb://127.0.0.1:27017/pop_and_pick';

  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 10000,
    });
    console.log('[DB] Connected to MongoDB');
    return mongoose.connection;
  } catch (err) {
    if (
      String(err.message || '').includes('querySrv') &&
      mongoUri.startsWith('mongodb+srv://')
    ) {
      try {
        const directUri = await resolveSrvToStandardUri(mongoUri);
        if (directUri) {
          await mongoose.connect(directUri, {
            serverSelectionTimeoutMS: 10000,
          });
          console.log('[DB] Connected to MongoDB Atlas (via Windows SRV resolution)');
          return mongoose.connection;
        }
      } catch (fallbackErr) {
        console.warn(`[DB] SRV fallback failed (${fallbackErr.message})`);
      }
    }

    if (process.env.NODE_ENV === 'production') {
      throw err;
    }

    console.warn(`[DB] MongoDB unavailable (${err.message}). Starting embedded MongoMemoryServer...`);
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create({
      instance: {
        dbName: 'pop_and_pick',
      },
    });
    const memUri = memoryServer.getUri();
    await mongoose.connect(memUri);
    console.log(`[DB] Connected to embedded MongoDB at ${memUri}`);
    return mongoose.connection;
  }
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
