const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { getJwtSecret } = require('../middleware/authMiddleware');
const { corsOriginHandler } = require('../utils/cors');

let io = null;

function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: corsOriginHandler,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (token) {
      try {
        socket.user = jwt.verify(token, getJwtSecret());
      } catch {
        // Allow public booth/event listeners even if token is stale
      }
    }
    next();
  });

  io.on('connection', (socket) => {
    const handleJoinBooth = (payload) => {
      const boothId = typeof payload === 'string' ? payload : payload?.boothId;
      if (!boothId) return;
      socket.join(`booth_${boothId}`);
    };

    const handleJoinOrder = (payload) => {
      const orderId = typeof payload === 'string' ? payload : payload?.orderId;
      if (!orderId) return;
      socket.join(`order_${orderId}`);
    };

    socket.on('join:booth', handleJoinBooth);
    socket.on('booth:join', handleJoinBooth);

    socket.on('join:order', handleJoinOrder);
    socket.on('order:join', handleJoinOrder);
  });

  return io;
}

function getIO() {
  return io;
}

function emitOrderNew(boothId, serializedOrder) {
  if (!io || !boothId) return;
  io.to(`booth_${boothId}`).emit('order:new', serializedOrder);
}

function emitOrderStatusUpdated(order, serializedOrder) {
  if (!io || !order) return;
  const orderId = order._id ? order._id.toString() : order.id;
  const orderCode = order.orderCode;
  const boothId = order.boothId?._id ? order.boothId._id.toString() : String(order.boothId || '');

  const payload = serializedOrder || {
    orderId,
    orderCode,
    status: order.status,
    prepStartedAt: order.prepStartedAt,
    readyAt: order.readyAt,
    collectedAt: order.collectedAt,
  };

  if (orderId) io.to(`order_${orderId}`).emit('order:statusUpdated', payload);
  if (orderCode) io.to(`order_${orderCode}`).emit('order:statusUpdated', payload);
  if (boothId) io.to(`booth_${boothId}`).emit('order:statusUpdated', payload);
}

function emitStockUpdated(boothId, productPayload) {
  if (!io) return;
  const targetBoothId = boothId ? String(boothId) : String(productPayload?.boothId || '');
  if (targetBoothId) {
    io.to(`booth_${targetBoothId}`).emit('stock:updated', productPayload);
  }
  io.emit('stock:updated', productPayload);
}

module.exports = {
  initSocket,
  getIO,
  emitOrderNew,
  emitOrderStatusUpdated,
  emitStockUpdated,
};
