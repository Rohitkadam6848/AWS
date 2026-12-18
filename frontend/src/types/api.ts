export type UserRole =
  | 'CUSTOMER'
  | 'RESTAURANT_PARTNER'
  | 'FESTIVAL_ORGANIZER'
  | 'DELIVERY_PARTNER'
  | 'NGO_PARTNER'
  | 'ADMIN';

export type DietaryType = 'VEG' | 'NON_VEG' | 'VEGAN' | 'JAIN';

export interface UserAddress {
  id: string;
  label: string;
  addressLine: string;
  area: string;
  city: string;
  pincode: string;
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
  verificationStatus: 'PENDING_VERIFICATION' | 'APPROVED' | 'REJECTED';
  dietaryPreferences: DietaryType[];
  addresses: UserAddress[];
  favorites: string[];
  loyaltyPoints: number;
}

export interface GeoLocation {
  area: string;
  city: string;
  addressLine: string;
  lat: number;
  lng: number;
}

export interface FeasibilityResult {
  deliveryEligible: boolean;
  takeawayEligible: boolean;
  recommendedFulfillment: 'DELIVERY' | 'TAKEAWAY' | 'BLOCKED';
  distanceKm: number;
  estimatedDeliveryMinutes: number;
  estimatedTakeawayReadyMinutes: number;
  remainingSafeMinutes: number;
  reasons: string[];
}

export interface FoodListingView {
  id: string;
  sellerId: string;
  ownerId: string;
  sellerName: string;
  sellerType: 'RESTAURANT' | 'FESTIVAL';
  festivalId?: string;
  batchId: string;
  title: string;
  description: string;
  category: string;
  listingType: 'SURPLUS' | 'FESTIVAL_SURPLUS' | 'SURPRISE_BOX' | 'GROCERY_SURPLUS' | 'BAKERY_SURPLUS';
  dietaryType: DietaryType;
  imageUrl: string;
  originalPrice: number;
  currentPrice: number;
  livePrice: number;
  minSellingPrice: number;
  discountPercent: number;
  pricingReason?: string;
  totalQuantity: number;
  availableQuantity: number;
  soldQuantity: number;
  donatedQuantity: number;
  remainingMinutes: number;
  distanceKm: number;
  preparedAt: string;
  safeConsumptionDeadline: string;
  latestPickupTime: string;
  donationCutoffTime: string;
  deliveryEligible: boolean;
  takeawayEligible: boolean;
  donationConsent: boolean;
  storageCondition: string;
  packagingInfo: string;
  ingredients: string[];
  allergens: string[];
  location: GeoLocation;
  status: string;
  priceHistory: {
    timestamp: string;
    oldPrice: number;
    newPrice: number;
    discountPercent: number;
    reason: string;
  }[];
  feasibility: FeasibilityResult;
  recommendationExplanation?: string;
}

export interface Restaurant {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  cuisines: string[];
  fssaiNumber: string;
  imageUrl: string;
  location: GeoLocation;
  phone: string;
  isOpen: boolean;
  rating: number;
  reviewCount: number;
  avgPrepMinutes: number;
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
  isAvailable: boolean;
}

export interface FestivalEvent {
  id: string;
  organizerId: string;
  name: string;
  category: string;
  description: string;
  eventDate: string;
  location: GeoLocation;
  catererName: string;
  expectedGuestCount: number;
  actualGuestCount: number;
  preparedFoodMeals: number;
  surplusCalculatedMeals: number;
  collectionPoint: string;
  imageUrl: string;
  status: string;
}

export interface Order {
  id: string;
  customerId: string;
  customerName: string;
  sellerId: string;
  sellerName: string;
  orderType: string;
  fulfillmentType: 'DELIVERY' | 'TAKEAWAY';
  items: {
    itemId: string;
    title: string;
    quantity: number;
    unitOriginalPrice: number;
    unitLockedPrice: number;
    dietaryType: DietaryType;
  }[];
  subtotalOriginal: number;
  subtotalLocked: number;
  discountSavings: number;
  couponDiscount: number;
  deliveryFee: number;
  packagingFee: number;
  taxAmount: number;
  totalAmount: number;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  pickupTokenCode?: string;
  pickupOtp?: string;
  deliveryId?: string;
  statusHistory: { status: string; timestamp: string; note?: string }[];
  createdAt: string;
}

export interface DeliveryJob {
  id: string;
  orderId: string;
  sellerName: string;
  customerName: string;
  pickupLocation: GeoLocation;
  dropLocation: GeoLocation;
  safeDeadline: string;
  estimatedMinutes: number;
  distanceKm: number;
  payoutInr: number;
  pickupOtp: string;
  deliveryOtp: string;
  status: string;
  safetyDelayAlert?: { triggeredAt: string; reason: string } | null;
}

export interface DonationClaim {
  id: string;
  listingId: string;
  listingTitle: string;
  sellerName: string;
  ngoName: string;
  quantity: number;
  qrTokenCode: string;
  otp: string;
  status: string;
  claimedAt: string;
  collectedAt?: string;
}

export interface ImpactResponse {
  measured: {
    totalMealsRescued: number;
    mealsSold: number;
    mealsDonated: number;
    customerMoneySavedInr: number;
    sellerRevenueRecoveredInr: number;
    fulfilledOrdersCount: number;
    totalOrdersCount: number;
  };
  estimated: {
    foodWasteAvoidedKg: number;
    co2eAvoidedKg: number;
    conversionMethodology: {
      avgMealWeightKg: number;
      co2ePerKgFoodWaste: number;
      note: string;
    };
  };
  records: {
    id: string;
    channel: 'SOLD' | 'DONATED';
    mealsRescued: number;
    customerSavingsInr: number;
    sellerRecoveredInr: number;
    estimatedFoodWasteKg: number;
    estimatedCo2eKg: number;
    recordedAt: string;
  }[];
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface DeliveryLocationPoint {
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

export interface OrderTrackingSnapshot {
  order: Order;
  delivery: {
    id: string;
    status: string;
    pickupLocation: GeoLocation;
    dropLocation: GeoLocation;
    estimatedMinutes: number;
    distanceKm: number;
    remainingDistanceKm: number;
    safeDeadline: string;
    deliveryOtp?: string;
    pickupOtp?: string;
    latestLocation: DeliveryLocationPoint | null;
    isGpsStale: boolean;
    safetyDelayAlert: {
      triggeredAt: string;
      estimatedArrivalIso: string;
      safeDeadlineIso: string;
      reason: string;
      resolved: boolean;
    } | null;
  } | null;
  deliveryPartner: {
    id: string;
    name: string;
    vehicleType: string;
    vehicleNumber: string;
    rating: number;
    isOnline: boolean;
  } | null;
  route: {
    provider: string;
    isSimulated: boolean;
    coordinates: [number, number][];
  };
  conversationId: string | null;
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

export interface ConversationSummary {
  id: string;
  orderId: string;
  deliveryId?: string;
  customerId: string;
  customerName: string;
  deliveryPartnerId: string;
  deliveryPartnerName: string;
  status: 'ACTIVE' | 'CLOSED' | 'REVOKED';
  unreadCount: number;
  lastMessage: ChatMessage | null;
  lastMessageAt?: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  orderId?: string;
  customerId: string;
  customerName: string;
  sellerId?: string;
  sellerName?: string;
  complaintCategory: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  description: string;
  affectedItems: string[];
  evidenceIds: string[];
  aiSummary?: string;
  status: string;
  restaurantResponse?: string;
  resolutionType?: string;
  resolutionNote?: string;
  requestedRefundAmount?: number;
  approvedRefundAmount?: number;
  refundId?: string;
  history: { status: string; timestamp: string; actorId: string; note?: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface ComplaintEvidence {
  id: string;
  ticketId: string;
  storageKey: string;
  fileName: string;
  fileType: string;
  sizeBytes: number;
  dataUrl?: string;
  aiObservation?: string;
  createdAt: string;
}

export interface RefundRequest {
  id: string;
  ticketId: string;
  orderId: string;
  amount: number;
  reason: string;
  status: string;
  providerReference?: string;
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
