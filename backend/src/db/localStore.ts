import fs from 'node:fs';
import path from 'node:path';
import {
  AssistantChatEntry,
  AuditLog,
  ChatMessage,
  ComplaintEvidence,
  Conversation,
  Coupon,
  DeliveryJob,
  DeliveryLocationRecord,
  DeliveryPartnerProfile,
  DonationClaim,
  DonationOffer,
  FestivalEvent,
  FoodBatch,
  FoodListing,
  FoodRequest,
  ImpactRecord,
  NGOProfile,
  NotificationItem,
  Order,
  PaymentRecord,
  PickupToken,
  RefundRequest,
  RegularMenuItem,
  Restaurant,
  SafetyComplaint,
  SupportMessage,
  SupportTicket,
  User,
  WebSocketConnectionRecord,
} from '../types/domain.js';

export interface DatabaseState {
  users: Record<string, User>;
  restaurants: Record<string, Restaurant>;
  menuItems: Record<string, RegularMenuItem>;
  batches: Record<string, FoodBatch>;
  listings: Record<string, FoodListing>;
  festivals: Record<string, FestivalEvent>;
  orders: Record<string, Order>;
  idempotencyKeys: Record<string, string>; // key -> orderId
  pickupTokens: Record<string, PickupToken>;
  deliveryPartners: Record<string, DeliveryPartnerProfile>;
  deliveries: Record<string, DeliveryJob>;
  ngos: Record<string, NGOProfile>;
  donationClaims: Record<string, DonationClaim>;
  foodRequests: Record<string, FoodRequest>;
  donationOffers: Record<string, DonationOffer>;
  payments: Record<string, PaymentRecord>;
  processedWebhooks: Record<string, boolean>;
  coupons: Record<string, Coupon>;
  impactRecords: Record<string, ImpactRecord>;
  complaints: Record<string, SafetyComplaint>;
  notifications: Record<string, NotificationItem>;
  deliveryLocations: Record<string, DeliveryLocationRecord[]>; // deliveryId -> trail
  conversations: Record<string, Conversation>;
  messages: Record<string, ChatMessage[]>; // conversationId -> ordered messages
  wsConnections: Record<string, WebSocketConnectionRecord>;
  supportTickets: Record<string, SupportTicket>;
  supportMessages: Record<string, SupportMessage[]>; // ticketId -> messages
  complaintEvidence: Record<string, ComplaintEvidence>;
  refundRequests: Record<string, RefundRequest>;
  assistantHistory: Record<string, AssistantChatEntry[]>; // userId -> chat turns
  auditLogs: AuditLog[];
}

function emptyState(): DatabaseState {
  return {
    users: {},
    restaurants: {},
    menuItems: {},
    batches: {},
    listings: {},
    festivals: {},
    orders: {},
    idempotencyKeys: {},
    pickupTokens: {},
    deliveryPartners: {},
    deliveries: {},
    ngos: {},
    donationClaims: {},
    foodRequests: {},
    donationOffers: {},
    payments: {},
    processedWebhooks: {},
    coupons: {},
    impactRecords: {},
    complaints: {},
    notifications: {},
    deliveryLocations: {},
    conversations: {},
    messages: {},
    wsConnections: {},
    supportTickets: {},
    supportMessages: {},
    complaintEvidence: {},
    refundRequests: {},
    assistantHistory: {},
    auditLogs: [],
  };
}

/**
 * Transactional in-process + optional JSON-persisted store that mirrors DynamoDB
 * conditional-write and TransactWriteItems semantics (serializable atomic mutations
 * with automatic rollback on failure).
 */
export class TransactionalStore {
  private state: DatabaseState = emptyState();
  private persistPath?: string;

  constructor(persistPath?: string) {
    this.persistPath = persistPath || undefined;
    if (this.persistPath && fs.existsSync(this.persistPath)) {
      try {
        const raw = fs.readFileSync(this.persistPath, 'utf-8');
        this.state = { ...emptyState(), ...JSON.parse(raw) };
      } catch {
        this.state = emptyState();
      }
    }
  }

  public getState(): DatabaseState {
    return this.state;
  }

  public reset(newState?: DatabaseState): void {
    this.state = newState ? structuredClone(newState) : emptyState();
    this.flush();
  }

  /**
   * Executes an atomic transaction against the store.
   * Node.js single-threaded synchronous execution inside the callback guarantees
   * strict serializability for concurrent async callers, and any thrown error
   * restores the pre-transaction snapshot (full rollback).
   */
  public runTransaction<T>(fn: (draft: DatabaseState) => T): T {
    const snapshot = structuredClone(this.state);
    try {
      const result = fn(this.state);
      this.flush();
      return result;
    } catch (err) {
      this.state = snapshot;
      throw err;
    }
  }

  public flush(): void {
    if (!this.persistPath) return;
    const dir = path.dirname(this.persistPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.persistPath, JSON.stringify(this.state, null, 2), 'utf-8');
  }
}

export const defaultPersistPath = process.env.LOCAL_DB_PATH
  ? process.env.LOCAL_DB_PATH
  : process.env.NODE_ENV === 'test'
    ? undefined
    : path.resolve(process.cwd(), 'data', 'local-db.json');

export const dbStore = new TransactionalStore(defaultPersistPath);
