export type UserRole =
  | 'CUSTOMER'
  | 'RESTAURANT_PARTNER'
  | 'FESTIVAL_ORGANIZER'
  | 'DELIVERY_PARTNER'
  | 'NGO_PARTNER'
  | 'ADMIN';

export type VerificationStatus = 'PENDING_VERIFICATION' | 'APPROVED' | 'REJECTED';
export type DietaryType = 'VEG' | 'NON_VEG' | 'VEGAN' | 'JAIN';
export type StorageCondition = 'HOT_HOLD' | 'REFRIGERATED' | 'AMBIENT' | 'FROZEN';

export type ListingType =
  | 'SURPLUS'
  | 'FESTIVAL_SURPLUS'
  | 'SURPRISE_BOX'
  | 'GROCERY_SURPLUS'
  | 'BAKERY_SURPLUS';

export type ListingStatus = 'ACTIVE' | 'SOLD_OUT' | 'EXPIRED' | 'RECALLED' | 'PAUSED' | 'DONATED';

export type OrderType =
  | 'REGULAR'
  | 'SURPLUS'
  | 'FESTIVAL_SURPLUS'
  | 'SURPRISE_BOX'
  | 'GROCERY_SURPLUS';

export type FulfillmentType = 'DELIVERY' | 'TAKEAWAY';

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'PACKAGING'
  | 'READY_FOR_PICKUP'
  | 'DELIVERY_PARTNER_ASSIGNED'
  | 'PICKED_UP'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'COLLECTED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'REFUND_PENDING'
  | 'REFUNDED';

export interface GeoJSONPoint {
  type: 'Point';
  coordinates: [number, number]; // [longitude, latitude]
}

export interface GeoLocation {
  area: string;
  city: string;
  addressLine: string;
  pincode?: string;
  postalCode?: string;
  locality?: string;
  state?: string;
  country?: string;
  formattedAddress?: string;
  geohash?: string;
  geoPoint?: GeoJSONPoint;
  lat: number;
  lng: number;
}

export interface UserAddress {
  id: string;
  label: string;
  addressLine: string;
  area: string;
  locality?: string;
  city: string;
  state?: string;
  country?: string;
  pincode: string;
  postalCode?: string;
  formattedAddress?: string;
  geohash?: string;
  geoPoint?: GeoJSONPoint;
  lat: number;
  lng: number;
  isDefault: boolean;
}

export interface User {
  id: string;
  email: string;
  name: string;
  phone: string;
  role: UserRole;
  passwordHash: string;
  verificationStatus: VerificationStatus;
  dietaryPreferences: DietaryType[];
  notificationPreferences: {
    inApp: boolean;
    email: boolean;
    priceDrops: boolean;
    nearbySurplus: boolean;
    orderUpdates?: boolean;
    donationAlerts?: boolean;
    chatMessages?: boolean;
    supportUpdates?: boolean;
  };
  addresses: UserAddress[];
  favorites: string[];
  loyaltyPoints: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RestaurantDeliveryConfig {
  maxDeliveryDistanceKm: number;
  maxDeliveryMinutes: number;
  supportedAreas: string[];
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
}

export interface Restaurant {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  providerType?: 'RESTAURANT' | 'HOTEL' | 'BAKERY' | 'CAFE';
  cuisines: string[];
  fssaiNumber: string;
  fssaiDocUrl?: string;
  imageUrl: string;
  location: GeoLocation;
  pickupInstructions?: string;
  deliveryConfig?: RestaurantDeliveryConfig;
  phone: string;
  isOpen: boolean;
  verificationStatus: VerificationStatus;
  donationConsent: boolean;
  rating: number;
  reviewCount: number;
  avgPrepMinutes: number;
  createdAt: string;
  updatedAt: string;
}

export interface RegularMenuItem {
  id: string;
  restaurantId: string;
  name: string;
  description: string;
  category: string;
  price: number;
  dietaryType: DietaryType;
  prepMinutes: number;
  imageUrl: string;
  portions: { label: string; priceDelta: number }[];
  addOns: { label: string; price: number }[];
  isAvailable: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FoodBatch {
  id: string;
  sellerId: string;
  sellerType: 'RESTAURANT' | 'FESTIVAL';
  preparedAt: string;
  storageCondition: StorageCondition;
  temperatureC?: number;
  packagingInfo: string;
  ingredients: string[];
  allergens: string[];
  isUnservedOnly: boolean;
  status: 'ACTIVE' | 'RECALLED';
  recalledReason?: string;
  recalledAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PriceHistoryEntry {
  timestamp: string;
  oldPrice: number;
  newPrice: number;
  discountPercent: number;
  reason: string;
  remainingMinutes: number;
  remainingQuantity: number;
}

export interface FoodListing {
  id: string;
  sellerId: string; // Restaurant ID or Festival ID
  ownerId: string; // User ID of seller
  sellerName: string;
  sellerType: 'RESTAURANT' | 'FESTIVAL';
  festivalId?: string;
  batchId: string;
  title: string;
  description: string;
  category: string;
  listingType: ListingType;
  dietaryType: DietaryType;
  imageUrl: string;
  originalPrice: number;
  currentPrice: number;
  minSellingPrice: number;
  maxDiscountPercent: number;
  totalQuantity: number;
  availableQuantity: number;
  reservedQuantity: number;
  soldQuantity: number;
  donatedQuantity: number;
  prepMinutes: number;
  packagingMinutes: number;
  preparedAt: string;
  safeConsumptionDeadline: string;
  latestPickupTime: string;
  donationCutoffTime: string;
  deliveryEligible: boolean;
  takeawayEligible: boolean;
  donationConsent: boolean;
  storageCondition: StorageCondition;
  packagingInfo: string;
  ingredients: string[];
  allergens: string[];
  location: GeoLocation;
  status: ListingStatus;
  priceHistory: PriceHistoryEntry[];
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface FestivalEvent {
  id: string;
  organizerId: string;
  name: string;
  category: 'CHRISTMAS' | 'NEW_YEAR' | 'DIWALI' | 'GANESH_UTSAV' | 'WEDDING' | 'COLLEGE_FEST' | 'CORPORATE' | 'COMMUNITY';
  description: string;
  eventDate: string;
  location: GeoLocation;
  catererName: string;
  expectedGuestCount: number;
  actualGuestCount: number;
  preparedFoodMeals: number;
  expectedConsumptionMeals: number;
  actualConsumptionMeals: number;
  surplusCalculatedMeals: number;
  collectionPoint: string;
  imageUrl: string;
  verificationStatus: VerificationStatus;
  status: 'UPCOMING' | 'LIVE' | 'SURPLUS_ACTIVE' | 'COMPLETED';
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  itemId: string; // listingId or regularMenuItemId
  title: string;
  quantity: number;
  unitOriginalPrice: number;
  unitLockedPrice: number;
  dietaryType: DietaryType;
  batchId?: string;
  customizations?: string[];
}

export interface Order {
  id: string;
  customerId: string;
  customerName: string;
  sellerId: string;
  sellerOwnerId: string;
  sellerName: string;
  sellerType: 'RESTAURANT' | 'FESTIVAL';
  festivalId?: string;
  orderType: OrderType;
  fulfillmentType: FulfillmentType;
  items: OrderItem[];
  subtotalOriginal: number;
  subtotalLocked: number;
  discountSavings: number;
  couponCode?: string;
  couponDiscount: number;
  deliveryFee: number;
  packagingFee: number;
  taxAmount: number;
  totalAmount: number;
  status: OrderStatus;
  paymentMethod: 'RAZORPAY_TEST' | 'UPI' | 'CARD' | 'PAY_AT_PICKUP' | 'COD';
  paymentStatus: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
  paymentId?: string;
  deliveryAddress?: GeoLocation;
  deliveryId?: string;
  pickupTokenCode?: string;
  pickupOtp?: string;
  idempotencyKey: string;
  statusHistory: { status: OrderStatus; timestamp: string; note?: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface PickupToken {
  code: string;
  otp: string;
  type: 'TAKEAWAY' | 'NGO_DONATION' | 'NGO_OFFER';
  referenceId: string; // orderId, claimId, or offerId
  sellerId: string;
  holderId: string;
  used: boolean;
  usedAt?: string;
  expiresAt: string;
  createdAt: string;
}

export interface DeliveryPartnerProfile {
  userId: string;
  name: string;
  phone: string;
  vehicleType: 'BIKE' | 'SCOOTER' | 'EV_VAN';
  vehicleNumber: string;
  verificationStatus: VerificationStatus;
  isOnline: boolean;
  currentLocation: { lat: number; lng: number; area: string };
  rating: number;
  totalDeliveries: number;
  totalEarningsInr: number;
  updatedAt: string;
}

export interface DeliveryLocationRecord {
  id: string;
  deliveryId: string;
  orderId: string;
  deliveryPartnerId: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  heading?: number;
  speed?: number;
  timestamp: string;
}

export interface DeliveryJob {
  id: string;
  orderId: string; // orderId or donation offerId
  offerId?: string;
  jobType?: 'ORDER' | 'DONATION_OFFER';
  sellerId: string;
  sellerName: string;
  customerId: string;
  customerName: string;
  partnerId?: string;
  partnerName?: string;
  pickupLocation: GeoLocation;
  dropLocation: GeoLocation;
  safeDeadline: string;
  estimatedMinutes: number;
  distanceKm: number;
  remainingDistanceKm?: number;
  payoutInr: number;
  pickupOtp: string;
  deliveryOtp: string;
  status: 'AVAILABLE' | 'ASSIGNED' | 'PICKED_UP' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED';
  latestLocation?: DeliveryLocationRecord;
  safetyDelayAlert?: {
    triggeredAt: string;
    estimatedArrivalIso: string;
    safeDeadlineIso: string;
    reason: string;
    resolved: boolean;
  };
  proofNote?: string;
  assignedAt?: string;
  pickedUpAt?: string;
  deliveredAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NGOProfile {
  id: string;
  ownerId: string;
  organizationName: string;
  registrationNumber: string;
  description: string;
  location: GeoLocation;
  beneficiaryCount: number;
  storageCapacityMeals: number;
  hasTransport: boolean;
  preferredCategories: string[];
  verificationStatus: VerificationStatus;
  emergencyNeedActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DonationClaim {
  id: string;
  listingId: string;
  listingTitle: string;
  batchId: string;
  sellerId: string;
  sellerOwnerId: string;
  sellerName: string;
  festivalId?: string;
  ngoId: string;
  ngoOwnerId: string;
  ngoName: string;
  quantity: number;
  qrTokenCode: string;
  otp: string;
  status: 'CLAIMED' | 'COLLECTED' | 'CANCELLED';
  claimedAt: string;
  collectedAt?: string;
  safeConsumptionDeadline: string;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  customerId: string;
  amount: number;
  method: Order['paymentMethod'];
  providerOrderId: string;
  providerPaymentId?: string;
  status: 'CREATED' | 'CAPTURED' | 'FAILED' | 'REFUNDED';
  webhookEventIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Coupon {
  code: string;
  description: string;
  discountType: 'PERCENT' | 'FLAT';
  value: number;
  minOrderInr: number;
  maxDiscountInr: number;
  isActive: boolean;
  expiresAt: string;
}

export interface ImpactRecord {
  id: string; // Deterministic: IMPACT#ORDER#<id> or IMPACT#DONATION#<id> or IMPACT#OFFER#<id>
  sourceType: 'ORDER' | 'DONATION' | 'DONATION_OFFER';
  sourceId: string;
  channel: 'SOLD' | 'DONATED';
  customerId?: string;
  sellerId: string;
  festivalId?: string;
  ngoId?: string;
  requestId?: string;
  mealsRescued: number;
  customerSavingsInr: number;
  sellerRecoveredInr: number;
  estimatedFoodWasteKg: number;
  estimatedCo2eKg: number;
  recordedAt: string;
}

export interface SafetyComplaint {
  id: string;
  orderId?: string;
  listingId: string;
  batchId?: string;
  reporterId: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  description: string;
  status: 'OPEN' | 'INVESTIGATING' | 'RESOLVED';
  createdAt: string;
}

export type NotificationPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface NotificationItem {
  id: string;
  recipientUserId: string;
  userId: string; // Backward-compatible mirror of recipientUserId
  recipientRole: UserRole;
  senderUserId?: string;
  type: string;
  title: string;
  message: string;
  resourceType?: string;
  resourceId?: string;
  actionUrl?: string;
  priority: NotificationPriority;
  isRead: boolean;
  read: boolean; // Backward-compatible mirror of isRead
  readAt?: string;
  createdAt: string;
  expiresAt?: string;
  deduplicationKey?: string;
  metadata?: Record<string, unknown>;
}

export type FoodRequestStatus =
  | 'OPEN'
  | 'PARTIALLY_COMMITTED'
  | 'FULLY_COMMITTED'
  | 'FULFILLED'
  | 'EXPIRED'
  | 'CANCELLED';

export type DonationFulfillmentMethod =
  | 'NGO_SELF_PICKUP'
  | 'RESTAURANT_DELIVERY'
  | 'FEASTSAVE_DELIVERY_PARTNER';

export interface FoodRequest {
  id: string;
  ngoId: string;
  ngoName: string;
  ngoVerified: boolean;
  createdBy: string; // ngoOwnerId
  title: string;
  description: string;
  beneficiaryCount: number;
  requestedMealQuantity: number;
  committedMealQuantity: number;
  receivedMealQuantity: number;
  remainingUncommittedQuantity: number;
  foodCategory: string;
  dietaryPreference: DietaryType | 'ANY';
  allergenRestrictions: string[];
  urgencyLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  requiredBefore: string;
  collectionAddress: string;
  city: string;
  area: string;
  latitude: number;
  longitude: number;
  maximumCollectionDistance: number;
  storageCapacity: number;
  storageConditions: StorageCondition[];
  transportationAvailable: boolean;
  preferredFulfillmentMethod: DonationFulfillmentMethod;
  contactPreference: string;
  status: FoodRequestStatus;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export type DonationOfferStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'READY_FOR_PICKUP'
  | 'PICKED_UP'
  | 'IN_TRANSIT'
  | 'COLLECTED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'EXPIRED';

export interface BatchAllocation {
  listingId?: string;
  batchId: string;
  quantity: number;
}

export interface DonationOffer {
  id: string;
  requestId: string;
  ngoId: string;
  ngoOwnerId: string;
  ngoName: string;
  sellerId: string;
  sellerOwnerId: string;
  sellerName: string;
  sellerType: 'RESTAURANT' | 'FESTIVAL';
  foodListingIds: string[];
  batchAllocations: BatchAllocation[];
  offeredQuantity: number;
  acceptedQuantity: number;
  fulfilledQuantity: number;
  foodDescription: string;
  dietaryType: DietaryType;
  preparedAt: string;
  storageCondition: StorageCondition;
  ingredients: string[];
  allergens: string[];
  packagingInfo: string;
  safeConsumptionDeadline: string;
  latestPickupTime: string;
  fulfillmentMethod: DonationFulfillmentMethod;
  scheduledCollectionAt?: string;
  estimatedArrivalTime?: string;
  offerExpiresAt: string;
  status: DonationOfferStatus;
  deliveryId?: string;
  conversationId?: string;
  qrTokenCode?: string;
  otp?: string;
  proofNote?: string;
  idempotencyKey: string;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface Conversation {
  id: string;
  orderId: string; // orderId or donation offerId
  offerId?: string;
  deliveryId?: string;
  customerId: string; // customerId or ngoOwnerId
  customerName: string;
  deliveryPartnerId: string;
  deliveryPartnerName: string;
  conversationType: 'CUSTOMER_DELIVERY' | 'NGO_DELIVERY';
  status: 'ACTIVE' | 'CLOSED' | 'REVOKED';
  lastMessageAt?: string;
  createdAt: string;
  closedAt?: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  orderId: string;
  senderId: string;
  senderRole: UserRole;
  senderName: string;
  messageType: 'TEXT' | 'IMAGE' | 'QUICK_REPLY' | 'SYSTEM';
  content: string;
  attachmentUrl?: string;
  clientMessageId?: string;
  createdAt: string;
  deliveredAt?: string;
  readAt?: string;
}

export interface WebSocketConnectionRecord {
  connectionId: string;
  userId: string;
  role: UserRole;
  connectedAt: string;
  expiresAt: string;
}

export type ComplaintCategory =
  | 'WRONG_FOOD'
  | 'MISSING_ITEM'
  | 'DAMAGED_PACKAGING'
  | 'SPILLED_FOOD'
  | 'INCORRECT_QUANTITY'
  | 'INCORRECT_DIETARY'
  | 'SPOILED_OR_UNSAFE'
  | 'ALLERGEN_CONCERN'
  | 'LATE_DELIVERY'
  | 'ORDER_NOT_RECEIVED'
  | 'DELIVERY_ISSUE'
  | 'PAYMENT_ISSUE'
  | 'REFUND_INQUIRY'
  | 'GENERAL';

export type SupportTicketStatus =
  | 'OPEN'
  | 'AI_ASSISTED'
  | 'EVIDENCE_REQUESTED'
  | 'UNDER_REVIEW'
  | 'RESTAURANT_RESPONSE_PENDING'
  | 'ADMIN_REVIEW'
  | 'RESOLUTION_PROPOSED'
  | 'CUSTOMER_CONFIRMATION_PENDING'
  | 'REFUND_PENDING'
  | 'REPLACEMENT_PENDING'
  | 'RESOLVED'
  | 'CLOSED'
  | 'ESCALATED';

export type ResolutionType =
  | 'FULL_REFUND'
  | 'PARTIAL_REFUND'
  | 'ITEM_REFUND'
  | 'REPLACEMENT'
  | 'ORDER_CANCELLATION'
  | 'PROMOTIONAL_CREDIT'
  | 'HUMAN_REVIEW'
  | 'FOOD_SAFETY_ESCALATION'
  | 'NO_ACTION_WITH_EXPLANATION';

export interface ComplaintEvidence {
  id: string;
  ticketId: string;
  customerId: string;
  storageKey: string;
  fileName: string;
  fileType: string;
  sizeBytes: number;
  dataUrl?: string; // Local dev private data URL; S3 presigned URL in AWS mode
  aiObservation?: string;
  createdAt: string;
}

export interface SupportMessage {
  id: string;
  ticketId: string;
  senderId: string;
  senderType: 'CUSTOMER' | 'AI_ASSISTANT' | 'RESTAURANT' | 'ADMIN';
  content: string;
  attachmentIds?: string[];
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  orderId?: string;
  customerId: string;
  customerName: string;
  sellerId?: string;
  restaurantId?: string;
  sellerName?: string;
  complaintCategory: ComplaintCategory;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  description: string;
  affectedItems: string[];
  evidenceIds: string[];
  aiSummary?: string;
  status: SupportTicketStatus;
  assignedAgentId?: string;
  restaurantResponse?: string;
  restaurantRespondedAt?: string;
  resolutionType?: ResolutionType;
  resolutionNote?: string;
  requestedRefundAmount?: number;
  approvedRefundAmount?: number;
  refundId?: string;
  history: { status: SupportTicketStatus; timestamp: string; actorId: string; note?: string }[];
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
}

export interface RefundRequest {
  id: string;
  ticketId: string;
  orderId: string;
  paymentId?: string;
  customerId: string;
  amount: number;
  reason: string;
  status: 'REQUESTED' | 'APPROVED' | 'PROCESSED' | 'REJECTED';
  approvedBy?: string;
  providerReference?: string;
  idempotencyKey: string;
  createdAt: string;
  processedAt?: string;
}

export interface AssistantChatEntry {
  id: string;
  userId: string;
  orderId?: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  toolsUsed?: string[];
  suggestedActions?: string[];
  ticketId?: string;
  provider: 'bedrock' | 'rule-fallback';
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  metadata?: Record<string, unknown>;
  timestamp: string;
}
