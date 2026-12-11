import { io, Socket } from 'socket.io-client';
import { getAccessTokenMemory } from './api';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:4000';

let socket: Socket | null = null;

export function connectSocket(): Socket | null {
  const token = getAccessTokenMemory();
  if (!token) return null;

  if (socket) {
    if (socket.auth && typeof socket.auth === 'object') {
      (socket.auth as { token?: string }).token = token;
    }
    if (!socket.connected) {
      socket.connect();
    }
    return socket;
  }

  socket = io(SOCKET_URL, {
    auth: { token },
    withCredentials: true,
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 800,
    reconnectionDelayMax: 6000,
  });

  return socket;
}

export function getSocket(): Socket | null {
  return socket;
}

export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function emitSocketWithAck<T = unknown>(
  event: string,
  payload: unknown,
  timeoutMs = 6000,
): Promise<{ ok: boolean; data?: T; error?: string }> {
  return new Promise((resolve) => {
    if (!socket || !socket.connected) {
      resolve({ ok: false, error: 'Socket not connected' });
      return;
    }

    const timer = setTimeout(() => {
      resolve({ ok: false, error: 'Socket acknowledgement timeout' });
    }, timeoutMs);

    socket.emit(event, payload, (response: { ok: boolean; data?: T; error?: string }) => {
      clearTimeout(timer);
      resolve(response || { ok: false, error: 'Empty response' });
    });
  });
}
