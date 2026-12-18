import { config } from '../../config/env.js';
import { DatabaseState, dbStore } from '../../db/localStore.js';
import { createAndPushNotification, emitToRoom } from '../../realtime/eventBus.js';
import { AppError, generateId, nowIso } from '../../shared/utils.js';
import { ChatMessage, Conversation, DonationOffer, Order, User } from '../../types/domain.js';

export function sanitizeText(input: string): string {
  return input
    .replace(/[<>]/g, (c) => (c === '<' ? '&lt;' : '&gt;'))
    .trim();
}

export function ensureConversationInTransaction(
  draft: DatabaseState,
  order: Order,
  deliveryId: string,
  partnerId: string,
  partnerName: string
): Conversation {
  const existing = Object.values(draft.conversations).find((c) => c.orderId === order.id);
  const now = nowIso();
  if (existing) {
    if (existing.deliveryPartnerId !== partnerId) {
      existing.deliveryPartnerId = partnerId;
      existing.deliveryPartnerName = partnerName;
    }
    existing.status = 'ACTIVE';
    existing.deliveryId = deliveryId;
    return existing;
  }

  const convId = generateId('conv');
  const conv: Conversation = {
    id: convId,
    orderId: order.id,
    deliveryId,
    customerId: order.customerId,
    customerName: order.customerName,
    deliveryPartnerId: partnerId,
    deliveryPartnerName: partnerName,
    conversationType: 'CUSTOMER_DELIVERY',
    status: 'ACTIVE',
    createdAt: now,
  };
  draft.conversations[convId] = conv;
  draft.messages[convId] = [];
  return conv;
}

export function ensureConversationForOfferInTransaction(
  draft: DatabaseState,
  offer: DonationOffer,
  deliveryId: string,
  partnerId: string,
  partnerName: string
): Conversation {
  const existing = Object.values(draft.conversations).find((c) => c.orderId === offer.id);
  const now = nowIso();
  if (existing) {
    existing.deliveryPartnerId = partnerId;
    existing.deliveryPartnerName = partnerName;
    existing.status = 'ACTIVE';
    existing.deliveryId = deliveryId;
    return existing;
  }

  const convId = generateId('conv');
  const conv: Conversation = {
    id: convId,
    orderId: offer.id,
    offerId: offer.id,
    deliveryId,
    customerId: offer.ngoOwnerId,
    customerName: offer.ngoName,
    deliveryPartnerId: partnerId,
    deliveryPartnerName: partnerName,
    conversationType: 'NGO_DELIVERY',
    status: 'ACTIVE',
    createdAt: now,
  };
  draft.conversations[convId] = conv;
  draft.messages[convId] = [];
  return conv;
}

export function assertConversationAccess(conv: Conversation, user: User): void {
  const isCustomer = conv.customerId === user.id;
  const isAssignedPartner = conv.deliveryPartnerId === user.id && conv.status !== 'REVOKED';
  const isAdmin = user.role === 'ADMIN';
  if (!isCustomer && !isAssignedPartner && !isAdmin) {
    throw new AppError(403, 'CONVERSATION_FORBIDDEN', 'You are not a member of this conversation');
  }
}

export function listConversationsForUser(user: User) {
  const state = dbStore.getState();
  return Object.values(state.conversations)
    .filter((c) => {
      if (user.role === 'ADMIN') return true;
      if (c.customerId === user.id) return true;
      if (c.deliveryPartnerId === user.id && c.status !== 'REVOKED') return true;
      return false;
    })
    .map((c) => {
      const msgs = state.messages[c.id] || [];
      const unreadCount = msgs.filter((m) => m.senderId !== user.id && !m.readAt).length;
      const lastMessage = msgs[msgs.length - 1] || null;
      return { ...c, unreadCount, lastMessage };
    })
    .sort((a, b) => (b.lastMessageAt || b.createdAt).localeCompare(a.lastMessageAt || a.createdAt));
}

export function getConversationDetails(conversationId: string, user: User) {
  const state = dbStore.getState();
  const conv = state.conversations[conversationId];
  if (!conv) throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found');
  assertConversationAccess(conv, user);
  const msgs = state.messages[conversationId] || [];
  const order = state.orders[conv.orderId];
  return { conversation: conv, orderStatus: order?.status, messageCount: msgs.length };
}

export function getConversationMessages(
  conversationId: string,
  user: User,
  limit = 50,
  beforeTimestamp?: string
) {
  const state = dbStore.getState();
  const conv = state.conversations[conversationId];
  if (!conv) throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found');
  assertConversationAccess(conv, user);

  let msgs = state.messages[conversationId] || [];
  if (beforeTimestamp) {
    msgs = msgs.filter((m) => m.createdAt < beforeTimestamp);
  }
  const sliced = msgs.slice(-Math.min(100, Math.max(1, limit)));
  return { conversation: conv, messages: sliced };
}

export function sendChatMessage(
  conversationId: string,
  user: User,
  input: {
    content: string;
    messageType?: 'TEXT' | 'IMAGE' | 'QUICK_REPLY';
    attachmentUrl?: string;
    clientMessageId?: string;
  }
) {
  const cleanContent = sanitizeText(input.content || '');
  if (!cleanContent && !input.attachmentUrl) {
    throw new AppError(400, 'EMPTY_MESSAGE', 'Message content or attachment is required');
  }
  if (cleanContent.length > config.chat.maxMessageLength) {
    throw new AppError(400, 'MESSAGE_TOO_LONG', `Message cannot exceed ${config.chat.maxMessageLength} characters`);
  }
  if (input.attachmentUrl && !input.attachmentUrl.startsWith('data:image/') && !input.attachmentUrl.startsWith('https://')) {
    throw new AppError(400, 'INVALID_ATTACHMENT', 'Only valid image URLs or data URLs are permitted');
  }

  return dbStore.runTransaction((draft) => {
    const conv = draft.conversations[conversationId];
    if (!conv) throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found');
    assertConversationAccess(conv, user);

    if (conv.status === 'REVOKED') {
      throw new AppError(403, 'CHAT_REVOKED', 'Delivery partner access was revoked upon reassignment');
    }

    const order = draft.orders[conv.orderId];
    const offer = conv.offerId ? draft.donationOffers[conv.offerId] : undefined;
    if (order) {
      if (order.status === 'CANCELLED' || order.status === 'REFUNDED') {
        throw new AppError(409, 'CHAT_CLOSED', 'Chat is closed for cancelled orders');
      }
      if (order.status === 'DELIVERED' || order.status === 'COLLECTED') {
        const completedAtMs = new Date(order.updatedAt).getTime();
        const windowMs = config.chat.postCompletionWindowMinutes * 60000;
        if (Date.now() - completedAtMs > windowMs) {
          conv.status = 'CLOSED';
          conv.closedAt = nowIso();
          throw new AppError(
            409,
            'CHAT_WINDOW_EXPIRED',
            'Post-delivery chat window has closed. Please use FeastSave Assist for further support.'
          );
        }
      }
    } else if (offer && ['CANCELLED', 'REJECTED', 'EXPIRED'].includes(offer.status)) {
      throw new AppError(409, 'CHAT_CLOSED', 'Chat is closed for cancelled or expired donations');
    }

    if (conv.status === 'CLOSED') {
      throw new AppError(409, 'CHAT_CLOSED', 'Conversation is closed');
    }

    const thread = draft.messages[conversationId] || (draft.messages[conversationId] = []);
    if (input.clientMessageId) {
      const duplicate = thread.find(
        (m) => m.clientMessageId === input.clientMessageId && m.senderId === user.id
      );
      if (duplicate) {
        return { message: duplicate, deduplicated: true };
      }
    }

    const now = nowIso();
    const message: ChatMessage = {
      id: generateId('msg'),
      conversationId,
      orderId: conv.orderId,
      senderId: user.id,
      senderRole: user.role,
      senderName: user.name,
      messageType: input.messageType || (input.attachmentUrl ? 'IMAGE' : 'TEXT'),
      content: cleanContent,
      attachmentUrl: input.attachmentUrl,
      clientMessageId: input.clientMessageId,
      createdAt: now,
      deliveredAt: now,
    };

    thread.push(message);
    conv.lastMessageAt = now;

    const recipientId = user.id === conv.customerId ? conv.deliveryPartnerId : conv.customerId;
    createAndPushNotification(draft, {
      userId: recipientId,
      type: 'CHAT',
      title: `New message from ${user.name}`,
      message: cleanContent || 'Sent an image attachment',
      metadata: { conversationId, orderId: conv.orderId },
    });

    emitToRoom(`conv:${conversationId}`, 'message:received', { message });
    emitToRoom(`conv:${conversationId}`, 'message:delivered', {
      conversationId,
      messageId: message.id,
      deliveredAt: now,
    });

    return { message, deduplicated: false };
  });
}

export function markConversationRead(conversationId: string, user: User) {
  return dbStore.runTransaction((draft) => {
    const conv = draft.conversations[conversationId];
    if (!conv) throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found');
    assertConversationAccess(conv, user);

    const now = nowIso();
    const msgs = draft.messages[conversationId] || [];
    const readIds: string[] = [];
    for (const m of msgs) {
      if (m.senderId !== user.id && !m.readAt) {
        m.readAt = now;
        readIds.push(m.id);
      }
    }

    if (readIds.length > 0) {
      emitToRoom(`conv:${conversationId}`, 'message:read', {
        conversationId,
        readerId: user.id,
        readIds,
        readAt: now,
      });
    }

    return { conversationId, markedCount: readIds.length, readAt: now };
  });
}
