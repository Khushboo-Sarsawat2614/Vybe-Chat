import { Server } from 'socket.io';

let ioInstance: Server | null = null;

export function setSocketServer(io: Server): void {
  ioInstance = io;
}

export function getSocketServer(): Server | null {
  return ioInstance;
}

export function emitNotificationToUser(
  recipientId: string,
  notification: {
    id?: string;
    type: string;
    title: string;
    body: string;
    link?: string | null;
    createdAt?: string | Date;
  },
): void {
  ioInstance?.to(`user:${recipientId}`).emit('notification:new', {
    ...notification,
    isRead: false,
    createdAt: notification.createdAt ?? new Date().toISOString(),
  });
}
