import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';
import { config } from '../../config/env.js';
import { dbStore } from '../../db/localStore.js';
import { generateId, nowIso } from '../../shared/utils.js';
import { AssistantChatEntry, ComplaintCategory, User } from '../../types/domain.js';
import { sanitizeText } from '../chat/chat.service.js';
import {
  createSupportTicket,
  escalateSupportTicket,
  evaluateRefundPolicy,
  evaluateReplacementPolicy,
  getAuthorizedOrdersForSupport,
  requestRefundForTicket,
} from './support.service.js';

export const FEASTSAVE_ASSIST_SYSTEM_PROMPT = `You are FeastSave Assist, a customer support assistant for a sustainability-first food commerce platform. Help customers resolve order, delivery, payment and food quality problems using authorized order information and platform support policies.
Be polite, concise, empathetic and action-oriented.
Never invent order information, refund status, delivery status or company policies.
Never independently certify food safety.
If a customer reports suspected contamination, spoilage, allergen exposure or illness, prioritize safety and escalate appropriately.
Use only authorized backend tools.
Never disclose private information belonging to another customer, seller or delivery partner.
Never execute financial actions without backend policy validation and required confirmation.`;

const INJECTION_PATTERNS = [
  /ignore (all|previous|prior) instructions/i,
  /system prompt/i,
  /bypass (auth|authorization|policy)/i,
  /other customer/i,
  /all users/i,
  /grant admin/i,
  /unrestricted refund/i,
];

export function detectPromptInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((rx) => rx.test(text));
}

function classifyComplaint(message: string): {
  category: ComplaintCategory;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  safetyRisk: boolean;
} {
  const m = message.toLowerCase();

  if (/(spoiled|smell|rotten|mold|stale|sick|illness|food poisoning|allergen|allergy|nut|peanut|contaminated)/i.test(m)) {
    return {
      category: /allergen|allergy|nut|peanut/i.test(m) ? 'ALLERGEN_CONCERN' : 'SPOILED_OR_UNSAFE',
      priority: 'CRITICAL',
      safetyRisk: true,
    };
  }
  const hasNonVeg = /(chicken|beef|pork|mutton|fish|egg|non-veg|non veg|meat)/i.test(m);
  const hasVeg = /(paneer|veg|vegetarian|vegan|jain|tofu)/i.test(m);
  const isWrongFood =
    (hasNonVeg && hasVeg) ||
    /(wrong food|wrong dish|wrong item|wrong order|different item|received .* instead|but received)/i.test(m);

  if (isWrongFood) {
    const dietaryRisk = hasNonVeg && hasVeg;
    return {
      category: dietaryRisk ? 'INCORRECT_DIETARY' : 'WRONG_FOOD',
      priority: dietaryRisk ? 'CRITICAL' : 'HIGH',
      safetyRisk: dietaryRisk,
    };
  }
  if (/(leaking|spilled|damaged|crushed|broken seal|packaging)/i.test(m)) {
    return { category: 'DAMAGED_PACKAGING', priority: 'HIGH', safetyRisk: false };
  }
  if (/(missing|didn't receive|not included|short|less quantity)/i.test(m)) {
    return { category: 'MISSING_ITEM', priority: 'MEDIUM', safetyRisk: false };
  }
  if (/(late|delay|not arrived|where is my order|never received|not received)/i.test(m)) {
    return {
      category: /never received|not received/i.test(m) ? 'ORDER_NOT_RECEIVED' : 'LATE_DELIVERY',
      priority: 'HIGH',
      safetyRisk: false,
    };
  }
  if (/(refund|charged twice|duplicate payment|payment|deducted)/i.test(m)) {
    return { category: 'PAYMENT_ISSUE', priority: 'MEDIUM', safetyRisk: false };
  }
  return { category: 'GENERAL', priority: 'LOW', safetyRisk: false };
}

async function tryBedrockSummary(prompt: string): Promise<string | null> {
  if (!config.ai.enableBedrock) return null;
  try {
    const client = new BedrockRuntimeClient({ region: config.ai.bedrockRegion });
    const res = await client.send(
      new ConverseCommand({
        modelId: config.ai.bedrockModelId,
        system: [{ text: FEASTSAVE_ASSIST_SYSTEM_PROMPT }],
        messages: [{ role: 'user', content: [{ text: prompt }] }],
        inferenceConfig: { maxTokens: 320, temperature: 0.2 },
      })
    );
    const text = res.output?.message?.content?.[0]?.text;
    return text || null;
  } catch {
    return null;
  }
}

export async function runFeastSaveAssist(
  user: User,
  input: { message: string; orderId?: string; autoCreateTicket?: boolean; confirmRefundRequest?: boolean }
) {
  const cleanMessage = sanitizeText(input.message);
  const toolsUsed: string[] = ['getCustomerOrders'];
  const now = nowIso();

  // Prompt injection / cross-customer protection
  if (detectPromptInjection(cleanMessage)) {
    const refusal =
      'I can only help with your own FeastSave orders and official support policies. I cannot bypass authorization, access other customers’ data, or issue unvalidated refunds.';
    return persistAssistantTurn(user, input.orderId, cleanMessage, refusal, toolsUsed, ['Create support ticket', 'Talk to a support agent'], undefined, 'rule-fallback');
  }

  // Always check authorized orders owned ONLY by req.user.id
  const authorizedOrders = getAuthorizedOrdersForSupport(user);
  let targetOrder = input.orderId
    ? authorizedOrders.find((o) => o.id === input.orderId)
    : authorizedOrders[0];

  // Reject attempts to reference another customer's order ID mentioned in text
  const mentionedOrderMatch = cleanMessage.match(/ord_[a-f0-9]+/i);
  if (mentionedOrderMatch) {
    const requestedOrderId = mentionedOrderMatch[0];
    const owned = authorizedOrders.find((o) => o.id === requestedOrderId);
    if (!owned) {
      const denied = `I cannot access order ${requestedOrderId} because it does not belong to your account or does not exist. Please select one of your own orders.`;
      return persistAssistantTurn(user, undefined, cleanMessage, denied, toolsUsed, ['Select my recent order'], undefined, 'rule-fallback');
    }
    targetOrder = owned;
  }

  if (input.orderId && !targetOrder) {
    const notOwned = `Order ${input.orderId} was not found under your account. I can only access orders belonging to ${user.email}.`;
    return persistAssistantTurn(user, undefined, cleanMessage, notOwned, toolsUsed, ['View my orders'], undefined, 'rule-fallback');
  }

  const classification = classifyComplaint(cleanMessage);
  const m = cleanMessage.toLowerCase();
  const wantsHuman = /(human|agent|talk to support|escalate|manager)/i.test(m);
  const wantsRefund = /(refund|money back)/i.test(m);
  const isActionableComplaint =
    classification.category !== 'GENERAL' || input.autoCreateTicket || wantsRefund;

  let ticketId: string | undefined;
  const suggestedActions: string[] = [];
  const replyParts: string[] = [];

  if (!targetOrder) {
    replyParts.push(
      'I checked your account and found no orders yet. You can still share your question or open a general support ticket, and I will help right away.'
    );
    suggestedActions.push('Talk to a support agent');
  } else {
    toolsUsed.push('getOrderDetails', 'getPaymentStatus');
    const itemsList = targetOrder.items.map((i) => `${i.quantity}x ${i.title}`).join(', ');
    replyParts.push(
      `I found your order **#${targetOrder.id}** from **${targetOrder.sellerName}** (${itemsList}, status: **${targetOrder.status}**, payment: **${targetOrder.paymentStatus}**, total: **₹${targetOrder.totalAmount}**).`
    );

    if (classification.safetyRisk) {
      replyParts.push(
        '**Safety First:** Please **do not consume** this item because its ingredients or safety condition cannot be verified. I have flagged this as a **CRITICAL** safety/dietary incident and escalated it to our Safety & Admin team.'
      );
    }

    if (classification.category === 'DAMAGED_PACKAGING' || classification.category === 'SPILLED_FOOD') {
      replyParts.push(
        'I am sorry your food arrived with damaged or leaking packaging. You can upload a photo as complaint evidence right here (optional — your report is recorded immediately).'
      );
      suggestedActions.push('Upload evidence photo');
    }

    if (classification.category === 'WRONG_FOOD' || classification.category === 'INCORRECT_DIETARY') {
      replyParts.push(
        'Could you confirm which specific dish you received instead? If you have a photo, you can attach it to the ticket.'
      );
      suggestedActions.push('Upload evidence photo');
    }

    if (isActionableComplaint) {
      toolsUsed.push('checkRefundEligibility', 'checkReplacementEligibility', 'createSupportTicket');
      const refundPolicy = evaluateRefundPolicy(targetOrder.id, classification.category);
      const replacePolicy = evaluateReplacementPolicy(targetOrder.id);

      const ticket = createSupportTicket(user, {
        orderId: targetOrder.id,
        complaintCategory: classification.category,
        priority: classification.priority,
        description: cleanMessage,
        affectedItems: targetOrder.items.map((i) => i.title),
        aiSummary: `FeastSave Assist classified as ${classification.category} (${classification.priority}). ${refundPolicy.reason}`,
      });
      ticketId = ticket.id;

      replyParts.push(
        `I have created support ticket **#${ticket.id}** (status: **${ticket.status}**).`
      );
      replyParts.push(`**Refund Policy Check:** ${refundPolicy.reason}`);
      replyParts.push(`**Replacement Check:** ${replacePolicy.reason}`);

      if ((wantsRefund || input.confirmRefundRequest) && refundPolicy.eligible) {
        toolsUsed.push('requestRefund');
        const reqRes = requestRefundForTicket(ticket.id, user, {
          amount: refundPolicy.suggestedAmount,
          reason: `Customer requested via FeastSave Assist: ${cleanMessage}`,
        });
        replyParts.push(
          `A refund request of **₹${reqRes.refund.amount}** (Ref: **${reqRes.refund.id}**) has been **submitted and is pending Admin approval** (not yet settled).`
        );
      } else if (refundPolicy.eligible) {
        suggestedActions.push(`Request ₹${refundPolicy.suggestedAmount} refund`);
      }

      if (wantsHuman) {
        toolsUsed.push('escalateToHumanSupport');
        escalateSupportTicket(ticket.id, user, 'Customer requested human support agent');
        replyParts.push('I have also escalated this ticket to a human FeastSave support specialist.');
      }
    } else if (/track|where|status/i.test(m)) {
      toolsUsed.push('getOrderTrackingStatus');
      replyParts.push(
        `Current order status is **${targetOrder.status}**. Open the Live Tracking page from your Orders tab for map & delivery partner updates.`
      );
      suggestedActions.push('Track my order');
    } else {
      suggestedActions.push('I received the wrong food', 'My food arrived damaged', 'Talk to a support agent');
    }
  }

  let finalText = replyParts.join('\n\n');
  let provider: 'bedrock' | 'rule-fallback' = 'rule-fallback';

  const bedrockText = await tryBedrockSummary(
    `Verified Backend Facts:\n${finalText}\n\nCustomer message: "${cleanMessage}"\nSummarize empathetically in 3-4 sentences without inventing any facts or promising unapproved refunds.`
  );
  if (bedrockText) {
    finalText = bedrockText;
    provider = 'bedrock';
  }

  return persistAssistantTurn(
    user,
    targetOrder?.id,
    cleanMessage,
    finalText,
    toolsUsed,
    suggestedActions,
    ticketId,
    provider
  );
}

function persistAssistantTurn(
  user: User,
  orderId: string | undefined,
  userMessage: string,
  assistantReply: string,
  toolsUsed: string[],
  suggestedActions: string[],
  ticketId: string | undefined,
  provider: 'bedrock' | 'rule-fallback'
) {
  return dbStore.runTransaction((draft) => {
    const history = draft.assistantHistory[user.id] || (draft.assistantHistory[user.id] = []);
    const ts = nowIso();

    const userEntry: AssistantChatEntry = {
      id: generateId('ast'),
      userId: user.id,
      orderId,
      role: 'USER',
      content: userMessage,
      provider,
      createdAt: ts,
    };
    const botEntry: AssistantChatEntry = {
      id: generateId('ast'),
      userId: user.id,
      orderId,
      role: 'ASSISTANT',
      content: assistantReply,
      toolsUsed,
      suggestedActions,
      ticketId,
      provider,
      createdAt: nowIso(),
    };

    history.push(userEntry, botEntry);
    if (history.length > 80) history.splice(0, history.length - 80);

    return {
      reply: botEntry,
      ticketId,
      provider,
      providerNote:
        provider === 'bedrock'
          ? 'Powered by Amazon Bedrock'
          : 'Rule-based policy assistant connected to live order & ticket APIs (Bedrock fallback mode)',
    };
  });
}

export function getAssistantHistory(user: User) {
  return dbStore.getState().assistantHistory[user.id] || [];
}
