export type UserRole =
  | 'CUSTOMER'
  | 'RESTAURANT_PARTNER'
  | 'FESTIVAL_ORGANIZER'
  | 'DELIVERY_PARTNER'
  | 'NGO_PARTNER'
  | 'ADMIN';

export type DietaryType = 'VEG' | 'NON_VEG' | 'VEGAN' | 'JAIN';

export interface GeoJSONPoint {
  type: 'Point';
  coordinates: [number, number];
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
  locality?: string;
  state?: string;
  country?: string;
  postalCode?: string;
  pincode?: string;
  formattedAddress?: string;
  geohash?: string;
  geoPoint?: GeoJSONPoint;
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
  imageUrl: string;
  location: GeoLocation;
  pickupInstructions?: string;
  deliveryConfig?: RestaurantDeliveryConfig;
  phone: string;
  isOpen: boolean;
  rating: number;
  reviewCount: number;
  avgPrepMinutes: number;
}

export interface NearbyProvider {
  id: string;
  name: string;
  markerKind: 'RESTAURANT' | 'FESTIVAL' | 'BAKERY';
  rating: number;
  reviewCount: number;
  cuisines: string[];
  imageUrl: string;
  isOpen: boolean;
  location: GeoLocation;
  straightDistanceKm: number;
  estimatedRoadDistanceKm: number;
  estimatedTravelMinutes: number;
  distanceLabel: string;
  availableListingsCount: number;
  totalMealsAvailable: number;
  startingDiscountedPrice: number | null;
  maxDiscountPercent: number;
  earliestPickupDeadline: string | null;
  deliveryEligible: boolean;
  takeawayEligible: boolean;
  topListings: FoodListingView[];
}

export interface RouteInfo {
  provider: string;
  isSimulated: boolean;
  isEstimatedDurationOnly?: boolean;
  profile?: 'driving' | 'walking' | 'cycling';
  distanceKm: number;
  durationMinutes: number;
  coordinates: [number, number][];
  alternatives?: Array<{
    distanceKm: number;
    durationMinutes: number;
    coordinates: [number, number][];
    summary: string;
  }>;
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
  recipientUserId?: string;
  userId: string;
  recipientRole?: UserRole;
  senderUserId?: string;
  type: string;
  title: string;
  message: string;
  resourceType?: string;
  resourceId?: string;
  actionUrl?: string;
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  isRead?: boolean;
  read: boolean;
  readAt?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface NotificationPreferences {
  inApp: boolean;
  email: boolean;
  priceDrops: boolean;
  nearbySurplus: boolean;
  orderUpdates: boolean;
  donationAlerts: boolean;
  chatMessages: boolean;
  supportUpdates: boolean;
  safetyAlertsMandatory: boolean;
}

export type DonationFulfillmentMethod =
  | 'NGO_SELF_PICKUP'
  | 'RESTAURANT_DELIVERY'
  | 'FEASTSAVE_DELIVERY_PARTNER';

export interface FoodRequest {
  id: string;
  ngoId: string;
  ngoName: string;
  ngoVerified: boolean;
  createdBy: string;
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
  storageConditions: string[];
  transportationAvailable: boolean;
  preferredFulfillmentMethod: DonationFulfillmentMethod;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface SellerMatchedRequest extends FoodRequest {
  distanceKm: number;
  remainingMinutes: number;
  eligibleSurplusMeals: number;
  matchScore: number;
  matchReasons: string[];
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
  offeredQuantity: number;
  acceptedQuantity: number;
  fulfilledQuantity: number;
  foodDescription: string;
  dietaryType: DietaryType;
  preparedAt: string;
  storageCondition: string;
  ingredients: string[];
  allergens: string[];
  packagingInfo: string;
  safeConsumptionDeadline: string;
  latestPickupTime: string;
  fulfillmentMethod: DonationFulfillmentMethod;
  scheduledCollectionAt?: string;
  status: string;
  deliveryId?: string;
  conversationId?: string;
  qrTokenCode?: string;
  otp?: string;
  createdAt: string;
  updatedAt: string;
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
