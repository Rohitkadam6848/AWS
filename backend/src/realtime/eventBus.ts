import { Server as SocketIOServer } from 'socket.io';
import { DatabaseState } from '../db/localStore.js';
import { createNotificationInTransaction } from '../modules/notifications/notification.service.js';
import { NotificationItem, NotificationPriority, UserRole } from '../types/domain.js';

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

/**
 * Backward-compatible wrapper routing all notification creation through NotificationService.
 */
export function createAndPushNotification(
  draft: DatabaseState,
  input: {
    userId: string;
    recipientRole?: UserRole;
    senderUserId?: string;
    type: string;
    title: string;
    message: string;
    resourceType?: string;
    resourceId?: string;
    actionUrl?: string;
    priority?: NotificationPriority;
    deduplicationKey?: string;
    metadata?: Record<string, unknown>;
  }
): NotificationItem | null {
  return createNotificationInTransaction(draft, {
    recipientUserId: input.userId,
    recipientRole: input.recipientRole,
    senderUserId: input.senderUserId,
    type: input.type,
    title: input.title,
    message: input.message,
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    actionUrl: input.actionUrl,
    priority: input.priority,
    deduplicationKey: input.deduplicationKey,
    metadata: input.metadata,
  });
}
