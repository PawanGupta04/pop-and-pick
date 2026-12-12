import { io } from 'socket.io-client';
import { getAuthToken } from './api';

const SOCKET_URL = (
  import.meta.env.VITE_SOCKET_URL ||
  (import.meta.env.VITE_API_URL
    ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '')
    : 'http://localhost:5000')
).replace(/\/$/, '');

let socketInstance = null;

export function getSocket() {
  if (!socketInstance) {
    socketInstance = io(SOCKET_URL, {
      autoConnect: false,
      transports: ['websocket', 'polling'],
      auth: (cb) => {
        cb({ token: getAuthToken() });
      },
    });
  }
  return socketInstance;
}

export function connectSocket() {
  const socket = getSocket();
  if (!socket.connected) {
    socket.connect();
  }
  return socket;
}

export function disconnectSocket() {
  if (socketInstance && socketInstance.connected) {
    socketInstance.disconnect();
  }
}

export function joinBoothRoom(boothId) {
  if (!boothId) return;
  const socket = connectSocket();
  socket.emit('booth:join', { boothId });
}

export function joinOrderRoom(orderId) {
  if (!orderId) return;
  const socket = connectSocket();
  socket.emit('order:join', { orderId });
}

export function onOrderNew(handler) {
  const socket = connectSocket();
  socket.on('order:new', handler);
  return () => socket.off('order:new', handler);
}

export function onOrderStatusUpdated(handler) {
  const socket = connectSocket();
  socket.on('order:statusUpdated', handler);
  return () => socket.off('order:statusUpdated', handler);
}

export function onStockUpdated(handler) {
  const socket = connectSocket();
  socket.on('stock:updated', handler);
  return () => socket.off('stock:updated', handler);
}
