import { DatabaseState, dbStore } from '../../db/localStore.js';
import { emitToUser } from '../../realtime/eventBus.js';
import { AppError, generateId, nowIso } from '../../shared/utils.js';
import {
  NotificationItem,
  NotificationPriority,
  User,
  UserRole,
} from '../../types/domain.js';

export interface CreateNotificationInput {
  recipientUserId: string;
  recipientRole?: UserRole;
  senderUserId?: string;
  type: string;
  title: string;
  message: string;
  resourceType?: string;
  resourceId?: string;
  actionUrl?: string;
  priority?: NotificationPriority;
  expiresAt?: string;
  deduplicationKey?: string;
  metadata?: Record<string, unknown>;
}

const MANDATORY_TYPES = new Set([
  'SAFETY_RECALL',
  'FOOD_RECALL_ALERT',
  'FOOD_RECALL_TRIGGERED',
  'SAFETY_DEADLINE_WARNING',
  'FOOD_SAFETY_COMPLAINT',
  'DELIVERY_DELAYED',
]);

function isAllowedByPreferences(user: User | undefined, type: string, priority: NotificationPriority): boolean {
  if (!user) return true;
  if (priority === 'CRITICAL' || MANDATORY_TYPES.has(type) || type.includes('RECALL') || type.includes('SAFETY')) {
    return true; // Food safety and recall alerts are always mandatory
  }
  const prefs = user.notificationPreferences;
  if (!prefs.inApp) return false;
  if (type === 'PRICE_DROP' && !prefs.priceDrops) return false;
  if (type === 'NEW_ELIGIBLE_DONATION' && prefs.donationAlerts === false) return false;
  if ((type === 'CHAT' || type === 'CHAT_MESSAGE_RECEIVED' || type === 'CUSTOMER_MESSAGE_RECEIVED') && prefs.chatMessages === false) {
    return false;
  }
  if ((type.includes('SUPPORT') || type.includes('REFUND')) && prefs.supportUpdates === false) {
    return false;
  }
  return true;
}

/**
 * Centralized Notification Service:
 * - Requires explicit recipientUserId (never broadcasts private alerts globally).
 * - Deduplicates via deduplicationKey per recipient.
 * - Respects notification preferences while keeping food safety/recall alerts mandatory.
 * - Emits exclusively to socket room `user:<recipientUserId>`.
 */
export function createNotificationInTransaction(
  draft: DatabaseState,
  input: CreateNotificationInput
): NotificationItem | null {
  if (!input.recipientUserId) {
    throw new AppError(400, 'RECIPIENT_REQUIRED', 'Notification recipientUserId is mandatory');
  }

  const recipient = draft.users[input.recipientUserId];
  const resolvedRole: UserRole = input.recipientRole || recipient?.role || 'CUSTOMER';
  const priority: NotificationPriority = input.priority || 'MEDIUM';

  if (!isAllowedByPreferences(recipient, input.type, priority)) {
    return null;
  }

  if (input.deduplicationKey) {
    const existing = Object.values(draft.notifications).find(
      (n) => n.recipientUserId === input.recipientUserId && n.deduplicationKey === input.deduplicationKey
    );
    if (existing) {
      return existing;
    }
  }

  const now = nowIso();
  const notif: NotificationItem = {
    id: generateId('notif'),
    recipientUserId: input.recipientUserId,
    userId: input.recipientUserId,
    recipientRole: resolvedRole,
    senderUserId: input.senderUserId,
    type: input.type,
    title: input.title,
    message: input.message,
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    actionUrl: input.actionUrl,
    priority,
    isRead: false,
    read: false,
    createdAt: now,
    expiresAt: input.expiresAt,
    deduplicationKey: input.deduplicationKey,
    metadata: input.metadata,
  };

  draft.notifications[notif.id] = notif;

  const unreadCount = Object.values(draft.notifications).filter(
    (n) => n.recipientUserId === input.recipientUserId && !n.isRead
  ).length;

  emitToUser(notif.recipientUserId, 'notification:new', {
    notification: notif,
    unreadCount,
  });

  return notif;
}

export function notifyAdminsInTransaction(
  draft: DatabaseState,
  input: Omit<CreateNotificationInput, 'recipientUserId' | 'recipientRole'>
) {
  const created: NotificationItem[] = [];
  for (const admin of Object.values(draft.users)) {
    if (admin.role === 'ADMIN' && admin.isActive) {
      const n = createNotificationInTransaction(draft, {
        ...input,
        recipientUserId: admin.id,
        recipientRole: 'ADMIN',
        deduplicationKey: input.deduplicationKey
          ? `${input.deduplicationKey}:${admin.id}`
          : undefined,
      });
      if (n) created.push(n);
    }
  }
  return created;
}

export function getUserNotifications(
  user: User,
  options: { unreadOnly?: boolean; category?: string; page?: number; limit?: number } = {}
) {
  const nowMs = Date.now();
  const allMine = Object.values(dbStore.getState().notifications)
    .filter((n) => {
      const ownerId = n.recipientUserId || n.userId;
      if (ownerId !== user.id) return false;
      if (n.expiresAt && new Date(n.expiresAt).getTime() <= nowMs) return false;
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const unreadCount = allMine.filter((n) => !(n.isRead ?? n.read)).length;

  let filtered = allMine;
  if (options.unreadOnly) {
    filtered = filtered.filter((n) => !(n.isRead ?? n.read));
  }
  if (options.category && options.category !== 'ALL') {
    const cat = options.category.toUpperCase();
    filtered = filtered.filter((n) => n.type.toUpperCase().includes(cat));
  }

  const page = Math.max(1, options.page || 1);
  const limit = Math.min(100, Math.max(1, options.limit || 25));
  const start = (page - 1) * limit;
  const items = filtered.slice(start, start + limit);

  return {
    notifications: items,
    unreadCount,
    pagination: {
      page,
      limit,
      total: filtered.length,
      totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
    },
  };
}

export function getUnreadNotificationCount(user: User): number {
  const nowMs = Date.now();
  return Object.values(dbStore.getState().notifications).filter((n) => {
    const ownerId = n.recipientUserId || n.userId;
    if (ownerId !== user.id) return false;
    if (n.expiresAt && new Date(n.expiresAt).getTime() <= nowMs) return false;
    return !(n.isRead ?? n.read);
  }).length;
}

export function markNotificationAsRead(notificationId: string, user: User): NotificationItem {
  return dbStore.runTransaction((draft) => {
    const n = draft.notifications[notificationId];
    if (!n) {
      throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found');
    }
    const ownerId = n.recipientUserId || n.userId;
    if (ownerId !== user.id) {
      throw new AppError(403, 'FORBIDDEN', 'You cannot modify another user’s notification');
    }

    if (!n.isRead) {
      n.isRead = true;
      n.read = true;
      n.readAt = nowIso();
    }

    const unreadCount = Object.values(draft.notifications).filter(
      (item) => (item.recipientUserId || item.userId) === user.id && !(item.isRead ?? item.read)
    ).length;

    emitToUser(user.id, 'notification:sync', { unreadCount });
    return n;
  });
}

export function markAllUserNotificationsRead(user: User) {
  return dbStore.runTransaction((draft) => {
    const now = nowIso();
    let markedCount = 0;
    for (const n of Object.values(draft.notifications)) {
      const ownerId = n.recipientUserId || n.userId;
      if (ownerId === user.id && !(n.isRead ?? n.read)) {
        n.isRead = true;
        n.read = true;
        n.readAt = now;
        markedCount += 1;
      }
    }
    emitToUser(user.id, 'notification:sync', { unreadCount: 0 });
    return { markedCount, unreadCount: 0 };
  });
}

export function deleteUserNotification(notificationId: string, user: User) {
  return dbStore.runTransaction((draft) => {
    const n = draft.notifications[notificationId];
    if (!n) {
      throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found');
    }
    const ownerId = n.recipientUserId || n.userId;
    if (ownerId !== user.id) {
      throw new AppError(403, 'FORBIDDEN', 'You cannot delete another user’s notification');
    }
    delete draft.notifications[notificationId];

    const unreadCount = Object.values(draft.notifications).filter(
      (item) => (item.recipientUserId || item.userId) === user.id && !(item.isRead ?? item.read)
    ).length;

    emitToUser(user.id, 'notification:sync', { unreadCount });
    return { deletedId: notificationId, unreadCount };
  });
}

export function getUserNotificationPreferences(user: User) {
  return {
    inApp: user.notificationPreferences.inApp,
    email: user.notificationPreferences.email,
    priceDrops: user.notificationPreferences.priceDrops,
    nearbySurplus: user.notificationPreferences.nearbySurplus,
    orderUpdates: user.notificationPreferences.orderUpdates ?? true,
    donationAlerts: user.notificationPreferences.donationAlerts ?? true,
    chatMessages: user.notificationPreferences.chatMessages ?? true,
    supportUpdates: user.notificationPreferences.supportUpdates ?? true,
    safetyAlertsMandatory: true,
  };
}

export function updateUserNotificationPreferences(
  user: User,
  prefs: Partial<User['notificationPreferences']>
) {
  return dbStore.runTransaction((draft) => {
    const target = draft.users[user.id];
    target.notificationPreferences = {
      ...target.notificationPreferences,
      ...prefs,
    };
    target.updatedAt = nowIso();
    return getUserNotificationPreferences(target);
  });
}
