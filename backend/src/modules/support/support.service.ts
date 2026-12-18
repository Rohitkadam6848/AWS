import { config } from '../../config/env.js';
import { dbStore } from '../../db/localStore.js';
import { createAndPushNotification } from '../../realtime/eventBus.js';
import { AppError, generateId, nowIso } from '../../shared/utils.js';
import {
  ComplaintCategory,
  ComplaintEvidence,
  RefundRequest,
  ResolutionType,
  SupportTicket,
  SupportTicketStatus,
  User,
} from '../../types/domain.js';
import { sanitizeText } from '../chat/chat.service.js';

export function getAuthorizedOrdersForSupport(user: User) {
  const state = dbStore.getState();
  return Object.values(state.orders)
    .filter((o) => user.role === 'ADMIN' || o.customerId === user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function assertTicketAccess(ticket: SupportTicket, user: User) {
  if (user.role === 'ADMIN') return;
  if (ticket.customerId === user.id) return;
  const order = ticket.orderId ? dbStore.getState().orders[ticket.orderId] : undefined;
  if (order && order.sellerOwnerId === user.id) return;
  throw new AppError(403, 'TICKET_FORBIDDEN', 'You are not authorized to access this support ticket');
}

export function listSupportTicketsForUser(user: User) {
  const state = dbStore.getState();
  const tickets = Object.values(state.supportTickets).filter((t) => {
    if (user.role === 'ADMIN') return true;
    if (t.customerId === user.id) return true;
    const order = t.orderId ? state.orders[t.orderId] : undefined;
    if (order && order.sellerOwnerId === user.id) return true;
    return false;
  });

  return tickets.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getSupportTicketDetail(ticketId: string, user: User) {
  const state = dbStore.getState();
  const ticket = state.supportTickets[ticketId];
  if (!ticket) throw new AppError(404, 'TICKET_NOT_FOUND', 'Support ticket not found');
  assertTicketAccess(ticket, user);

  const messages = state.supportMessages[ticketId] || [];
  const evidence = ticket.evidenceIds
    .map((eid) => state.complaintEvidence[eid])
    .filter(Boolean);
  const refund = ticket.refundId ? state.refundRequests[ticket.refundId] : undefined;
  const order = ticket.orderId ? state.orders[ticket.orderId] : undefined;

  return { ticket, messages, evidence, refund, order };
}

export function createSupportTicket(
  customer: User,
  input: {
    orderId?: string;
    complaintCategory: ComplaintCategory;
    description: string;
    affectedItems?: string[];
    priority?: SupportTicket['priority'];
    aiSummary?: string;
  }
) {
  return dbStore.runTransaction((draft) => {
    const order = input.orderId ? draft.orders[input.orderId] : undefined;
    if (input.orderId && !order) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Referenced order not found');
    }
    if (order && order.customerId !== customer.id && customer.role !== 'ADMIN') {
      throw new AppError(403, 'FORBIDDEN', 'You can only file tickets for your own orders');
    }

    const now = nowIso();
    const ticketId = generateId('tkt');
    const isSafetyCritical =
      input.complaintCategory === 'SPOILED_OR_UNSAFE' ||
      input.complaintCategory === 'ALLERGEN_CONCERN' ||
      input.complaintCategory === 'INCORRECT_DIETARY';

    const priority: SupportTicket['priority'] =
      input.priority || (isSafetyCritical ? 'CRITICAL' : 'MEDIUM');
    const initialStatus: SupportTicketStatus = isSafetyCritical ? 'ESCALATED' : 'OPEN';

    const ticket: SupportTicket = {
      id: ticketId,
      orderId: order?.id,
      customerId: customer.id,
      customerName: customer.name,
      sellerId: order?.sellerId,
      restaurantId: order?.sellerId,
      sellerName: order?.sellerName,
      complaintCategory: input.complaintCategory,
      priority,
      description: sanitizeText(input.description),
      affectedItems: input.affectedItems?.length
        ? input.affectedItems
        : order
          ? order.items.map((i) => i.title)
          : [],
      evidenceIds: [],
      aiSummary: input.aiSummary,
      status: initialStatus,
      history: [
        {
          status: initialStatus,
          timestamp: now,
          actorId: customer.id,
          note: isSafetyCritical
            ? 'Safety/dietary complaint auto-escalated for immediate review'
            : 'Support ticket opened',
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    draft.supportTickets[ticketId] = ticket;
    draft.supportMessages[ticketId] = [
      {
        id: generateId('smsg'),
        ticketId,
        senderId: customer.id,
        senderType: 'CUSTOMER',
        content: ticket.description,
        createdAt: now,
      },
    ];

    if (order?.sellerOwnerId) {
      createAndPushNotification(draft, {
        userId: order.sellerOwnerId,
        type: 'SUPPORT',
        title: `New Order Complaint #${ticketId}`,
        message: `${input.complaintCategory} reported for order #${order.id}. Please respond promptly.`,
        metadata: { ticketId, orderId: order.id },
      });
    }

    for (const adminUser of Object.values(draft.users)) {
      if (adminUser.role === 'ADMIN') {
        createAndPushNotification(draft, {
          userId: adminUser.id,
          type: 'SUPPORT',
          title: `${priority} Support Ticket #${ticketId}`,
          message: `${input.complaintCategory} on ${order ? `order #${order.id}` : 'general inquiry'}.`,
          metadata: { ticketId, priority },
        });
      }
    }

    draft.auditLogs.push({
      id: generateId('audit'),
      actorId: customer.id,
      actorRole: customer.role,
      action: 'SUPPORT_TICKET_CREATED',
      resourceType: 'SUPPORT_TICKET',
      resourceId: ticketId,
      metadata: { category: input.complaintCategory, priority, orderId: order?.id },
      timestamp: now,
    });

    return ticket;
  });
}

export function addSupportMessage(ticketId: string, actor: User, content: string) {
  const clean = sanitizeText(content);
  if (!clean) throw new AppError(400, 'EMPTY_MESSAGE', 'Message content is required');

  return dbStore.runTransaction((draft) => {
    const ticket = draft.supportTickets[ticketId];
    if (!ticket) throw new AppError(404, 'TICKET_NOT_FOUND', 'Support ticket not found');
    assertTicketAccess(ticket, actor);

    const senderType =
      actor.role === 'ADMIN'
        ? 'ADMIN'
        : actor.role === 'RESTAURANT_PARTNER' || actor.role === 'FESTIVAL_ORGANIZER'
          ? 'RESTAURANT'
          : 'CUSTOMER';

    const msg = {
      id: generateId('smsg'),
      ticketId,
      senderId: actor.id,
      senderType: senderType as 'CUSTOMER' | 'RESTAURANT' | 'ADMIN',
      content: clean,
      createdAt: nowIso(),
    };

    const list = draft.supportMessages[ticketId] || (draft.supportMessages[ticketId] = []);
    list.push(msg);
    ticket.updatedAt = msg.createdAt;
    return msg;
  });
}

export function attachComplaintEvidence(
  ticketId: string,
  actor: User,
  input: { fileName: string; fileType: string; sizeBytes: number; dataUrl?: string }
) {
  if (!config.support.allowedEvidenceMimeTypes.includes(input.fileType)) {
    throw new AppError(
      400,
      'INVALID_FILE_TYPE',
      'Only JPEG, PNG, or WebP complaint images are allowed'
    );
  }
  if (input.sizeBytes <= 0 || input.sizeBytes > config.support.maxEvidenceBytes) {
    throw new AppError(400, 'FILE_TOO_LARGE', 'Complaint evidence must be under 5 MB');
  }

  return dbStore.runTransaction((draft) => {
    const ticket = draft.supportTickets[ticketId];
    if (!ticket) throw new AppError(404, 'TICKET_NOT_FOUND', 'Support ticket not found');
    if (ticket.customerId !== actor.id && actor.role !== 'ADMIN') {
      throw new AppError(403, 'FORBIDDEN', 'Only the ticket owner can upload complaint evidence');
    }

    const evidenceId = generateId('evid');
    const now = nowIso();
    const safeName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storageKey = `private/complaints/${ticketId}/${evidenceId}_${safeName}`;

    const evidence: ComplaintEvidence = {
      id: evidenceId,
      ticketId,
      customerId: actor.id,
      storageKey,
      fileName: safeName,
      fileType: input.fileType,
      sizeBytes: input.sizeBytes,
      dataUrl: input.dataUrl,
      aiObservation:
        'Image stored privately for human/admin review. Note: Visual inspection alone cannot certify food safety or allergen absence.',
      createdAt: now,
    };

    draft.complaintEvidence[evidenceId] = evidence;
    ticket.evidenceIds.push(evidenceId);
    if (ticket.status === 'EVIDENCE_REQUESTED' || ticket.status === 'OPEN') {
      ticket.status = 'UNDER_REVIEW';
      ticket.history.push({
        status: 'UNDER_REVIEW',
        timestamp: now,
        actorId: actor.id,
        note: `Evidence attached (${safeName})`,
      });
    }
    ticket.updatedAt = now;

    draft.auditLogs.push({
      id: generateId('audit'),
      actorId: actor.id,
      actorRole: actor.role,
      action: 'COMPLAINT_EVIDENCE_UPLOADED',
      resourceType: 'COMPLAINT_EVIDENCE',
      resourceId: evidenceId,
      metadata: { ticketId, storageKey },
      timestamp: now,
    });

    return evidence;
  });
}

export function evaluateRefundPolicy(orderId: string, category: ComplaintCategory) {
  const state = dbStore.getState();
  const order = state.orders[orderId];
  if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');

  const priorRefunded = Object.values(state.refundRequests)
    .filter((r) => r.orderId === order.id && r.status !== 'REJECTED')
    .reduce((sum, r) => sum + r.amount, 0);

  const remainingRefundable = Math.max(0, order.totalAmount - priorRefunded);

  if (order.paymentStatus !== 'PAID') {
    return {
      eligible: false,
      recommendedType: 'ORDER_CANCELLATION' as ResolutionType,
      maxEligibleAmount: 0,
      reason: `Order payment status is ${order.paymentStatus}; no paid balance to refund.`,
    };
  }

  if (remainingRefundable <= 0) {
    return {
      eligible: false,
      recommendedType: 'NO_ACTION_WITH_EXPLANATION' as ResolutionType,
      maxEligibleAmount: 0,
      reason: 'Full paid order amount has already been requested or refunded.',
    };
  }

  const fullRefundCategories: ComplaintCategory[] = [
    'WRONG_FOOD',
    'INCORRECT_DIETARY',
    'SPOILED_OR_UNSAFE',
    'ALLERGEN_CONCERN',
    'ORDER_NOT_RECEIVED',
    'SPILLED_FOOD',
  ];

  const isFull = fullRefundCategories.includes(category);
  const suggestedAmount = isFull
    ? remainingRefundable
    : Math.min(remainingRefundable, Math.max(25, Math.round(order.totalAmount * 0.5)));

  return {
    eligible: true,
    recommendedType: (isFull ? 'FULL_REFUND' : 'PARTIAL_REFUND') as ResolutionType,
    maxEligibleAmount: remainingRefundable,
    suggestedAmount,
    reason: isFull
      ? `Eligible for full refund up to ₹${remainingRefundable} under FeastSave safety & quality guarantee.`
      : `Eligible for partial/item refund up to ₹${remainingRefundable} pending policy/admin review.`,
  };
}

export function evaluateReplacementPolicy(orderId: string) {
  const state = dbStore.getState();
  const order = state.orders[orderId];
  if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');

  if (order.orderType === 'REGULAR') {
    return {
      eligible: true,
      reason: 'Regular restaurant order is eligible for fresh replacement preparation.',
    };
  }

  const hasStock = order.items.every((it) => {
    const l = state.listings[it.itemId];
    return (
      l &&
      l.status === 'ACTIVE' &&
      l.availableQuantity >= it.quantity &&
      new Date(l.safeConsumptionDeadline).getTime() > Date.now()
    );
  });

  if (!hasStock) {
    return {
      eligible: false,
      reason:
        'Surplus food stock is limited or past safe fulfillment window; replacement is unavailable. Partial/Full refund or credit is recommended.',
    };
  }

  return {
    eligible: true,
    reason: 'Sufficient safe surplus inventory remains for replacement.',
  };
}

export function requestRefundForTicket(
  ticketId: string,
  actor: User,
  input: { amount?: number; reason: string; idempotencyKey?: string }
) {
  return dbStore.runTransaction((draft) => {
    const ticket = draft.supportTickets[ticketId];
    if (!ticket) throw new AppError(404, 'TICKET_NOT_FOUND', 'Support ticket not found');
    if (ticket.customerId !== actor.id && actor.role !== 'ADMIN') {
      throw new AppError(403, 'FORBIDDEN', 'Only ticket owner or Admin can request a refund');
    }
    if (!ticket.orderId) {
      throw new AppError(400, 'NO_ORDER_LINKED', 'Ticket has no linked order for refund');
    }

    const order = draft.orders[ticket.orderId];
    if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');

    const idemKey = input.idempotencyKey || `refund_${ticket.id}_${order.id}`;
    const existingRefund = Object.values(draft.refundRequests).find(
      (r) => r.idempotencyKey === idemKey || (r.ticketId === ticket.id && r.status !== 'REJECTED')
    );
    if (existingRefund) {
      return { refund: existingRefund, deduplicated: true };
    }

    const policy = evaluateRefundPolicy(order.id, ticket.complaintCategory);
    if (!policy.eligible) {
      throw new AppError(409, 'REFUND_INELIGIBLE', policy.reason);
    }

    const requestedAmount = input.amount ?? policy.suggestedAmount ?? policy.maxEligibleAmount;
    if (requestedAmount <= 0 || requestedAmount > policy.maxEligibleAmount) {
      throw new AppError(
        400,
        'INVALID_REFUND_AMOUNT',
        `Refund amount must be between ₹1 and ₹${policy.maxEligibleAmount}`
      );
    }

    const now = nowIso();
    const refundId = generateId('ref');
    const refund: RefundRequest = {
      id: refundId,
      ticketId: ticket.id,
      orderId: order.id,
      paymentId: order.paymentId,
      customerId: ticket.customerId,
      amount: requestedAmount,
      reason: sanitizeText(input.reason),
      status: 'REQUESTED',
      idempotencyKey: idemKey,
      createdAt: now,
    };

    draft.refundRequests[refundId] = refund;
    ticket.refundId = refundId;
    ticket.requestedRefundAmount = requestedAmount;
    ticket.status = 'REFUND_PENDING';
    ticket.history.push({
      status: 'REFUND_PENDING',
      timestamp: now,
      actorId: actor.id,
      note: `Refund of ₹${requestedAmount} requested (pending admin approval)`,
    });
    ticket.updatedAt = now;

    createAndPushNotification(draft, {
      userId: ticket.customerId,
      type: 'REFUND',
      title: `Refund Requested — Ticket #${ticket.id}`,
      message: `Your refund request for ₹${requestedAmount} is pending Admin policy review.`,
      metadata: { ticketId: ticket.id, refundId },
    });

    return { refund, deduplicated: false };
  });
}

export function requestReplacementForTicket(ticketId: string, actor: User, reason: string) {
  return dbStore.runTransaction((draft) => {
    const ticket = draft.supportTickets[ticketId];
    if (!ticket) throw new AppError(404, 'TICKET_NOT_FOUND', 'Support ticket not found');
    if (ticket.customerId !== actor.id && actor.role !== 'ADMIN') {
      throw new AppError(403, 'FORBIDDEN', 'Only ticket owner can request replacement');
    }
    if (!ticket.orderId) throw new AppError(400, 'NO_ORDER_LINKED', 'No order linked');

    const policy = evaluateReplacementPolicy(ticket.orderId);
    if (!policy.eligible) {
      throw new AppError(409, 'REPLACEMENT_INELIGIBLE', policy.reason);
    }

    const now = nowIso();
    ticket.status = 'REPLACEMENT_PENDING';
    ticket.resolutionType = 'REPLACEMENT';
    ticket.history.push({
      status: 'REPLACEMENT_PENDING',
      timestamp: now,
      actorId: actor.id,
      note: sanitizeText(reason),
    });
    ticket.updatedAt = now;
    return ticket;
  });
}

export function escalateSupportTicket(ticketId: string, actor: User, reason: string) {
  return dbStore.runTransaction((draft) => {
    const ticket = draft.supportTickets[ticketId];
    if (!ticket) throw new AppError(404, 'TICKET_NOT_FOUND', 'Support ticket not found');
    assertTicketAccess(ticket, actor);

    const now = nowIso();
    ticket.status = 'ESCALATED';
    ticket.priority = ticket.priority === 'CRITICAL' ? 'CRITICAL' : 'HIGH';
    ticket.history.push({
      status: 'ESCALATED',
      timestamp: now,
      actorId: actor.id,
      note: sanitizeText(reason),
    });
    ticket.updatedAt = now;

    for (const adminUser of Object.values(draft.users)) {
      if (adminUser.role === 'ADMIN') {
        createAndPushNotification(draft, {
          userId: adminUser.id,
          type: 'SUPPORT',
          title: `Ticket Escalated #${ticket.id}`,
          message: `${actor.name} escalated ticket #${ticket.id} to human support: ${sanitizeText(reason)}`,
          metadata: { ticketId: ticket.id },
        });
      }
    }

    return ticket;
  });
}

export function respondToTicketAsRestaurant(
  ticketId: string,
  actor: User,
  input: { response: string; proposeReplacement?: boolean; requestAdminReview?: boolean }
) {
  return dbStore.runTransaction((draft) => {
    const ticket = draft.supportTickets[ticketId];
    if (!ticket) throw new AppError(404, 'TICKET_NOT_FOUND', 'Support ticket not found');
    const order = ticket.orderId ? draft.orders[ticket.orderId] : undefined;
    if (actor.role !== 'ADMIN' && order?.sellerOwnerId !== actor.id) {
      throw new AppError(403, 'FORBIDDEN', 'You can only respond to complaints for your own orders');
    }

    const now = nowIso();
    ticket.restaurantResponse = sanitizeText(input.response);
    ticket.restaurantRespondedAt = now;
    const nextStatus: SupportTicketStatus = input.requestAdminReview
      ? 'ADMIN_REVIEW'
      : input.proposeReplacement
        ? 'RESOLUTION_PROPOSED'
        : 'UNDER_REVIEW';
    ticket.status = nextStatus;
    ticket.history.push({
      status: nextStatus,
      timestamp: now,
      actorId: actor.id,
      note: `Seller responded: ${ticket.restaurantResponse}`,
    });
    ticket.updatedAt = now;

    const list = draft.supportMessages[ticketId] || (draft.supportMessages[ticketId] = []);
    list.push({
      id: generateId('smsg'),
      ticketId,
      senderId: actor.id,
      senderType: 'RESTAURANT',
      content: ticket.restaurantResponse,
      createdAt: now,
    });

    createAndPushNotification(draft, {
      userId: ticket.customerId,
      type: 'SUPPORT',
      title: `Restaurant Update on #${ticket.id}`,
      message: ticket.restaurantResponse,
      metadata: { ticketId: ticket.id },
    });

    return ticket;
  });
}

export function adminResolveSupportTicket(
  ticketId: string,
  adminActor: User,
  input: {
    resolutionType: ResolutionType;
    approvedRefundAmount?: number;
    note: string;
  }
) {
  if (adminActor.role !== 'ADMIN') {
    throw new AppError(403, 'FORBIDDEN', 'Only Admin can approve final financial or ticket resolutions');
  }

  return dbStore.runTransaction((draft) => {
    const ticket = draft.supportTickets[ticketId];
    if (!ticket) throw new AppError(404, 'TICKET_NOT_FOUND', 'Support ticket not found');

    const now = nowIso();
    const isRefund =
      input.resolutionType === 'FULL_REFUND' ||
      input.resolutionType === 'PARTIAL_REFUND' ||
      input.resolutionType === 'ITEM_REFUND';

    let refund: RefundRequest | undefined;

    if (isRefund) {
      if (!ticket.orderId) throw new AppError(400, 'NO_ORDER_LINKED', 'No linked order for refund');
      const order = draft.orders[ticket.orderId];
      if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');

      const priorProcessed = Object.values(draft.refundRequests)
        .filter((r) => r.orderId === order.id && r.status === 'PROCESSED')
        .reduce((s, r) => s + r.amount, 0);
      const maxRemaining = Math.max(0, order.totalAmount - priorProcessed);

      const amount =
        input.resolutionType === 'FULL_REFUND'
          ? maxRemaining
          : input.approvedRefundAmount ?? ticket.requestedRefundAmount ?? Math.round(maxRemaining * 0.5);

      if (amount <= 0 || amount > maxRemaining) {
        throw new AppError(
          400,
          'REFUND_EXCEEDS_PAID',
          `Approved refund ₹${amount} exceeds refundable balance ₹${maxRemaining}`
        );
      }

      if (ticket.refundId && draft.refundRequests[ticket.refundId]) {
        refund = draft.refundRequests[ticket.refundId];
      } else {
        const refId = generateId('ref');
        refund = {
          id: refId,
          ticketId: ticket.id,
          orderId: order.id,
          paymentId: order.paymentId,
          customerId: ticket.customerId,
          amount,
          reason: sanitizeText(input.note),
          status: 'REQUESTED',
          idempotencyKey: `admin_ref_${ticket.id}`,
          createdAt: now,
        };
        draft.refundRequests[refId] = refund;
        ticket.refundId = refId;
      }

      refund.amount = amount;
      refund.status = 'PROCESSED';
      refund.approvedBy = adminActor.id;
      refund.providerReference = `rfnd_sim_${generateId('rzp')}`;
      refund.processedAt = now;

      ticket.approvedRefundAmount = amount;
      if (input.resolutionType === 'FULL_REFUND') {
        order.paymentStatus = 'REFUNDED';
        order.status = 'REFUNDED';
        order.statusHistory.push({
          status: 'REFUNDED',
          timestamp: now,
          note: `Simulated refund ₹${amount} processed via Support Ticket #${ticket.id}`,
        });
        order.updatedAt = now;
      }
    }

    ticket.resolutionType = input.resolutionType;
    ticket.resolutionNote = sanitizeText(input.note);
    ticket.status = 'RESOLVED';
    ticket.resolvedAt = now;
    ticket.updatedAt = now;
    ticket.history.push({
      status: 'RESOLVED',
      timestamp: now,
      actorId: adminActor.id,
      note: `${input.resolutionType}: ${ticket.resolutionNote}`,
    });

    createAndPushNotification(draft, {
      userId: ticket.customerId,
      type: 'REFUND',
      title: `Support Ticket #${ticket.id} Resolved`,
      message: isRefund
        ? `${input.resolutionType} of ₹${ticket.approvedRefundAmount} processed (simulated test mode).`
        : `Resolution: ${input.resolutionType} — ${ticket.resolutionNote}`,
      metadata: { ticketId: ticket.id, refundId: refund?.id },
    });

    draft.auditLogs.push({
      id: generateId('audit'),
      actorId: adminActor.id,
      actorRole: adminActor.role,
      action: 'SUPPORT_TICKET_RESOLVED',
      resourceType: 'SUPPORT_TICKET',
      resourceId: ticket.id,
      metadata: { resolutionType: input.resolutionType, approvedRefundAmount: ticket.approvedRefundAmount },
      timestamp: now,
    });

    return { ticket, refund };
  });
}
