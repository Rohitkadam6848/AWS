import { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { config } from '../config/env.js';
import { dbStore } from '../db/localStore.js';
import { verifyJwt } from '../modules/auth/crypto.js';
import {
  assertConversationAccess,
  markConversationRead,
  sendChatMessage,
} from '../modules/chat/chat.service.js';
import { recordDeliveryLocation } from '../modules/delivery/tracking.service.js';
import { generateId, nowIso } from '../shared/utils.js';
import { User } from '../types/domain.js';
import { setSocketServer } from './eventBus.js';

interface AuthedSocket extends Socket {
  user?: User;
  connectionId?: string;
}

export function attachSocketServer(httpServer: HttpServer) {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(','),
      credentials: true,
    },
  });

  setSocketServer(io);

  io.use((socket: AuthedSocket, next) => {
    const rawToken =
      (socket.handshake.auth?.token as string | undefined) ||
      (socket.handshake.headers.authorization as string | undefined)?.replace(/^Bearer\s+/i, '');
    if (!rawToken) {
      return next(new Error('UNAUTHORIZED'));
    }
    const payload = verifyJwt(rawToken);
    if (!payload) return next(new Error('INVALID_TOKEN'));
    const user = dbStore.getState().users[payload.sub];
    if (!user || !user.isActive) return next(new Error('USER_INACTIVE'));
    socket.user = user;
    next();
  });

  io.on('connection', (socket: AuthedSocket) => {
    const user = socket.user!;
    const connId = generateId('ws');
    socket.connectionId = connId;

    dbStore.runTransaction((draft) => {
      draft.wsConnections[connId] = {
        connectionId: connId,
        userId: user.id,
        role: user.role,
        connectedAt: nowIso(),
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
      };
    });

    socket.join(`user:${user.id}`);
    socket.emit('connection:authenticated', {
      connectionId: connId,
      userId: user.id,
      role: user.role,
    });

    socket.on('order:subscribe', (payload: { orderId?: string }, ack?: (res: unknown) => void) => {
      try {
        const orderId = String(payload?.orderId || '');
        const state = dbStore.getState();
        const order = state.orders[orderId];
        const offer = !order ? state.donationOffers[orderId] : undefined;
        const deliveryId = order ? order.deliveryId : offer?.deliveryId;
        const job = deliveryId ? state.deliveries[deliveryId] : undefined;
        const ownerCustomerId = order ? order.customerId : offer?.ngoOwnerId;
        const ownerSellerId = order ? order.sellerOwnerId : offer?.sellerOwnerId;
        if (
          (!order && !offer) ||
          (user.role !== 'ADMIN' &&
            ownerCustomerId !== user.id &&
            ownerSellerId !== user.id &&
            job?.partnerId !== user.id)
        ) {
          ack?.({ ok: false, error: 'FORBIDDEN' });
          return;
        }
        socket.join(`order:${orderId}`);
        ack?.({ ok: true, orderId });
      } catch (err) {
        ack?.({ ok: false, error: err instanceof Error ? err.message : 'ERROR' });
      }
    });

    socket.on('conversation:join', (payload: { conversationId?: string }, ack?: (res: unknown) => void) => {
      try {
        const convId = String(payload?.conversationId || '');
        const conv = dbStore.getState().conversations[convId];
        if (!conv) {
          ack?.({ ok: false, error: 'CONVERSATION_NOT_FOUND' });
          return;
        }
        assertConversationAccess(conv, user);
        socket.join(`conv:${convId}`);
        ack?.({ ok: true, conversationId: convId });
      } catch (err) {
        ack?.({ ok: false, error: err instanceof Error ? err.message : 'FORBIDDEN' });
      }
    });

    socket.on('conversation:leave', (payload: { conversationId?: string }) => {
      if (payload?.conversationId) socket.leave(`conv:${payload.conversationId}`);
    });

    socket.on(
      'message:send',
      (
        payload: {
          conversationId: string;
          content: string;
          messageType?: 'TEXT' | 'IMAGE' | 'QUICK_REPLY';
          attachmentUrl?: string;
          clientMessageId?: string;
        },
        ack?: (res: unknown) => void
      ) => {
        try {
          const result = sendChatMessage(payload.conversationId, user, payload);
          ack?.({ ok: true, ...result });
        } catch (err) {
          ack?.({ ok: false, error: err instanceof Error ? err.message : 'SEND_FAILED' });
        }
      }
    );

    socket.on('message:read', (payload: { conversationId: string }, ack?: (res: unknown) => void) => {
      try {
        const res = markConversationRead(payload.conversationId, user);
        ack?.({ ok: true, ...res });
      } catch (err) {
        ack?.({ ok: false, error: err instanceof Error ? err.message : 'READ_FAILED' });
      }
    });

    socket.on('typing:start', (payload: { conversationId: string }) => {
      const conv = dbStore.getState().conversations[String(payload?.conversationId || '')];
      if (!conv) return;
      try {
        assertConversationAccess(conv, user);
        socket.to(`conv:${conv.id}`).emit('typing:start', {
          conversationId: conv.id,
          userId: user.id,
          userName: user.name,
        });
      } catch {
        // ignore unauthorized typing emit
      }
    });

    socket.on('typing:stop', (payload: { conversationId: string }) => {
      const conv = dbStore.getState().conversations[String(payload?.conversationId || '')];
      if (!conv) return;
      try {
        assertConversationAccess(conv, user);
        socket.to(`conv:${conv.id}`).emit('typing:stop', {
          conversationId: conv.id,
          userId: user.id,
        });
      } catch {
        // ignore
      }
    });

    socket.on(
      'delivery:location:update',
      (
        payload: {
          deliveryId: string;
          latitude: number;
          longitude: number;
          accuracy: number;
          heading?: number;
          speed?: number;
          timestamp?: string;
        },
        ack?: (res: unknown) => void
      ) => {
        try {
          const result = recordDeliveryLocation(payload.deliveryId, user, payload);
          ack?.({ ok: true, deliveryId: payload.deliveryId, estimatedMinutes: result.job.estimatedMinutes });
        } catch (err) {
          ack?.({ ok: false, error: err instanceof Error ? err.message : 'LOCATION_REJECTED' });
        }
      }
    );

    socket.on('disconnect', () => {
      if (socket.connectionId) {
        dbStore.runTransaction((draft) => {
          delete draft.wsConnections[socket.connectionId!];
        });
      }
    });
  });

  return io;
}
