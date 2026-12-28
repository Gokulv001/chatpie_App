import { io } from 'socket.io-client';
import { getToken } from '../api/axiosInstance';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5001/api';
const SOCKET_URL = API_URL.replace(/\/api\/?$/, '');

let socket = null;

export const connectSocket = async () => {
  const token = await getToken();
  if (!token) return null;

  if (socket && socket.connected) {
    return socket;
  }

  if (socket) {
    socket.auth = { token };
    socket.connect();
    return socket;
  }

  socket = io(SOCKET_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1200,
  });

  socket.on('connect', () => {
    console.log('[Socket.IO] Connected:', socket.id);
  });

  socket.on('connect_error', (err) => {
    console.log('[Socket.IO] Connection error:', err.message);
  });

  return socket;
};

export const getSocket = () => socket;

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
