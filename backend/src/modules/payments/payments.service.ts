import crypto from 'node:crypto';
import { config } from '../../config/env.js';
import { dbStore } from '../../db/localStore.js';
import { AppError, generateId, nowIso } from '../../shared/utils.js';

export function signSimulatedWebhookPayload(rawBody: string): string {
  return crypto
    .createHmac('sha256', config.razorpayWebhookSecret)
    .update(rawBody)
    .digest('hex');
}

export function verifyWebhookSignature(rawBody: string, signature: string): boolean {
  const expected = signSimulatedWebhookPayload(rawBody);
  const sigBuf = Buffer.from(signature || '');
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

/**
 * Idempotent Simulated Razorpay Payment Confirmation & Webhook Processor.
 * Guarantees duplicate webhooks never create duplicate orders or double-confirm payments.
 */
export function processPaymentWebhook(input: {
  eventId: string;
  orderId: string;
  providerPaymentId: string;
  status: 'captured' | 'failed';
  rawBody: string;
  signature: string;
}) {
  if (!verifyWebhookSignature(input.rawBody, input.signature)) {
    throw new AppError(401, 'INVALID_WEBHOOK_SIGNATURE', 'Payment webhook signature verification failed');
  }

  return dbStore.runTransaction((draft) => {
    if (draft.processedWebhooks[input.eventId]) {
      return { deduplicated: true, order: draft.orders[input.orderId] };
    }

    const order = draft.orders[input.orderId];
    if (!order) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found for payment webhook');
    }

    const now = nowIso();
    draft.processedWebhooks[input.eventId] = true;

    const payment = order.paymentId ? draft.payments[order.paymentId] : undefined;
    if (input.status === 'captured') {
      if (order.paymentStatus !== 'PAID') {
        order.paymentStatus = 'PAID';
        if (order.status === 'PENDING_PAYMENT') {
          order.status = 'CONFIRMED';
          order.statusHistory.push({
            status: 'CONFIRMED',
            timestamp: now,
            note: `Simulated Razorpay payment captured (${input.providerPaymentId})`,
          });
        }
        order.updatedAt = now;
      }
      if (payment) {
        payment.status = 'CAPTURED';
        payment.providerPaymentId = input.providerPaymentId;
        payment.webhookEventIds.push(input.eventId);
        payment.updatedAt = now;
      }
    } else {
      order.paymentStatus = 'FAILED';
      order.updatedAt = now;
      if (payment) {
        payment.status = 'FAILED';
        payment.webhookEventIds.push(input.eventId);
        payment.updatedAt = now;
      }
    }

    draft.auditLogs.push({
      id: generateId('audit'),
      actorId: 'WEBHOOK_RAZORPAY_SIM',
      actorRole: 'SYSTEM',
      action: 'PAYMENT_WEBHOOK_PROCESSED',
      resourceType: 'ORDER',
      resourceId: order.id,
      metadata: { eventId: input.eventId, status: input.status },
      timestamp: now,
    });

    return { deduplicated: false, order };
  });
}

export function confirmSimulatedClientPayment(orderId: string, customerId: string) {
  const payload = JSON.stringify({
    eventId: `evt_sim_${orderId}`,
    orderId,
    providerPaymentId: `pay_sim_${generateId('rzp')}`,
    status: 'captured',
  });
  const signature = signSimulatedWebhookPayload(payload);
  const parsed = JSON.parse(payload);
  const order = dbStore.getState().orders[orderId];
  if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');
  if (order.customerId !== customerId) {
    throw new AppError(403, 'FORBIDDEN', 'You cannot pay for another user order');
  }
  return processPaymentWebhook({ ...parsed, rawBody: payload, signature });
}
