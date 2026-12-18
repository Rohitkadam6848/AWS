import { Server as SocketIOServer } from 'socket.io';
import { DatabaseState } from '../db/localStore.js';
import { generateId, nowIso } from '../shared/utils.js';
import { NotificationItem } from '../types/domain.js';

let ioInstance: SocketIOServer | null = null;

export function setSocketServer(io: SocketIOServer | null) {
  ioInstance = io;
}

export function getSocketServer(): SocketIOServer | null {
  return ioInstance;
}

export function emitToRoom(room: string, event: string, payload: unknown) {
  if (ioInstance) {
    ioInstance.to(room).emit(event, payload);
  }
}

export function emitToUser(userId: string, event: string, payload: unknown) {
  emitToRoom(`user:${userId}`, event, payload);
}

export function createAndPushNotification(
  draft: DatabaseState,
  input: Omit<NotificationItem, 'id' | 'read' | 'createdAt'>
): NotificationItem {
  const notif: NotificationItem = {
    id: generateId('notif'),
    userId: input.userId,
    type: input.type,
    title: input.title,
    message: input.message,
    read: false,
    metadata: input.metadata,
    createdAt: nowIso(),
  };
  draft.notifications[notif.id] = notif;
  emitToUser(notif.userId, 'notification:new', { notification: notif });
  return notif;
}
