require('dotenv').config();

const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const { connectDB } = require('./config/db');
const { initSocket } = require('./sockets');
const { startLifecycleWorker } = require('./jobs/lifecycleWorker');
const { seedDatabaseIfEmpty } = require('./seed/seedDatabase');
const { reconcileStartupDatabase } = require('./utils/adminPromotion');
const { corsOriginHandler } = require('./utils/cors');

const authRoutes = require('./routes/auth');
const eventsRoutes = require('./routes/events');
const applicationsRoutes = require('./routes/applications');
const boothsRoutes = require('./routes/booths');
const ordersRoutes = require('./routes/orders');
const vendorRoutes = require('./routes/vendor');
const organizerRoutes = require('./routes/organizer');
const adminRoutes = require('./routes/admin');
const mediaRoutes = require('./routes/media');
const usersRoutes = require('./routes/users');

const app = express();
const httpServer = http.createServer(app);

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(
  cors({
    origin: corsOriginHandler,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'pop-and-pick-server', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/events', eventsRoutes);
app.use('/api/applications', applicationsRoutes);
app.use('/api/booths', boothsRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/vendor', vendorRoutes);
app.use('/api/organizer', organizerRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/users', usersRoutes);

app.use((err, _req, res, _next) => {
  console.error('[API Error]', err);
  const status = err.status || 500;
  res.status(status).json({
    message: err.message || 'Internal server error',
  });
});

async function startServer() {
  await connectDB();
  await seedDatabaseIfEmpty();
  await reconcileStartupDatabase();

  initSocket(httpServer);
  startLifecycleWorker();

  const port = Number(process.env.PORT) || 5000;
  httpServer.listen(port, () => {
    console.log(`[Server] POP & PICK API & Socket.io listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('[Startup Failed]', err);
  process.exit(1);
});

module.exports = { app, httpServer };
