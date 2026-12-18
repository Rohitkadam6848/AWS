import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { config } from '../config/env.js';
import { dbStore } from '../db/localStore.js';
import {
  AuthenticatedRequest,
  authenticate,
  authorizeRoles,
  optionalAuthenticate,
  requireApprovedPartner,
} from '../middleware/auth.js';
import { getPendingVerifications, verifyPartnerEntity } from '../modules/admin/admin.service.js';
import { getImpactAnalytics } from '../modules/analytics/analytics.service.js';
import { loginUser, registerUser, sanitizeUser } from '../modules/auth/auth.service.js';
import { evaluateFulfillmentFeasibility } from '../modules/delivery/delivery.feasibility.js';
import {
  deleteUserNotification,
  getUnreadNotificationCount,
  getUserNotificationPreferences,
  getUserNotifications,
  markAllUserNotificationsRead,
  markNotificationAsRead,
  updateUserNotificationPreferences,
} from '../modules/notifications/notification.service.js';
import {
  acceptDonationOfferAtomic,
  cancelDonationOffer,
  cancelFoodRequest,
  createDonationOffer,
  createFoodRequest,
  discoverNgoRequestsForSeller,
  getAdminDonationAnalytics,
  getDonationOfferById,
  getFoodRequestById,
  getNgoDashboardAnalytics,
  getSellerDonationAnalytics,
  listDonationOffersForUser,
  listNgoOwnFoodRequests,
  reconcileExpiredRequestsAndOffers,
  rejectDonationOffer,
  scheduleDonationOffer,
  updateFoodRequest,
  verifyDonationOfferFulfillment,
  withdrawDonationOffer,
} from '../modules/ngoRequests/ngoRequests.service.js';
import {
  acceptDeliveryJob,
  completeDelivery,
  listAvailableDeliveries,
  markDeliveryPickedUp,
  reassignDeliveryJob,
  toggleDeliveryPartnerOnline,
} from '../modules/delivery/delivery.service.js';
import {
  getOrderTrackingSnapshot,
  recordDeliveryLocation,
} from '../modules/delivery/tracking.service.js';
import {
  getConversationDetails,
  getConversationMessages,
  listConversationsForUser,
  markConversationRead,
  sendChatMessage,
} from '../modules/chat/chat.service.js';
import {
  getAssistantHistory,
  runFeastSaveAssist,
} from '../modules/support/assistant.service.js';
import {
  addSupportMessage,
  adminResolveSupportTicket,
  attachComplaintEvidence,
  createSupportTicket,
  escalateSupportTicket,
  getAuthorizedOrdersForSupport,
  getSupportTicketDetail,
  listSupportTicketsForUser,
  requestRefundForTicket,
  requestReplacementForTicket,
  respondToTicketAsRestaurant,
} from '../modules/support/support.service.js';
import {
  claimDonationAtomic,
  listEligibleDonations,
  runSellToDonateEngine,
  verifyDonationCollection,
} from '../modules/donations/donations.service.js';
import { createFestivalEvent, getFestivalLeaderboard } from '../modules/festivals/festivals.service.js';
import { createSafetyComplaint, recallFoodListing } from '../modules/foodSafety/foodSafety.service.js';
import {
  createFoodListing,
  discoverListings,
  getRecommendedListings,
} from '../modules/listings/listings.service.js';
import {
  calculateOrderQuote,
  cancelOrderAndReleaseStock,
  createOrderAtomic,
  transitionOrderStatus,
} from '../modules/orders/orders.service.js';
import {
  confirmSimulatedClientPayment,
  processPaymentWebhook,
} from '../modules/payments/payments.service.js';
import { applyDynamicPricingToListing, evaluateDynamicPrice } from '../modules/pricing/pricing.service.js';
import { getTakeawayPass, verifyTakeawayCollection } from '../modules/takeaway/takeaway.service.js';
import {
  discoverFestivalFoodGeo,
  discoverNearbyDonationsForNgo,
  discoverNearbyRestaurantsAndFood,
  getAdminGeoAnalytics,
  getRestaurantNearbyInsights,
  updateRestaurantLocationAndCoverage,
} from '../modules/geo/geospatial.service.js';
import {
  getDirectionsRoute,
  getIsochronePolygon,
  getMapboxUsageStats,
  optimizeDeliveryStops,
} from '../modules/geo/mapbox.service.js';
import { validateCoordinates } from '../modules/geo/geohash.js';
import { openApiSpec } from '../shared/openapi.js';
import { AppError, generateId, nowIso } from '../shared/utils.js';
import { OrderStatus } from '../types/domain.js';

export const v1Router = Router();

function sendOk(req: AuthenticatedRequest, res: Response, data: unknown, status = 200) {
  return res.status(status).json({
    success: true,
    data,
    meta: { requestId: req.requestId || 'unknown' },
  });
}

function parseBody<TSchema extends z.ZodTypeAny>(schema: TSchema, body: unknown): z.output<TSchema> {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid request payload', {
      issues: result.error.issues,
    });
  }
  return result.data;
}

// Health & OpenAPI
v1Router.get('/health', (req: AuthenticatedRequest, res) => {
  return sendOk(req, res, {
    status: 'ok',
    service: 'feastsave-api',
    dbMode: config.dbMode,
    authMode: config.authMode,
    timestamp: nowIso(),
  });
});

v1Router.get('/docs/openapi.json', (_req, res) => {
  return res.json(openApiSpec);
});

// ================= AUTH =================
const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(2),
  phone: z.string().min(6),
  role: z
    .enum([
      'CUSTOMER',
      'RESTAURANT_PARTNER',
      'FESTIVAL_ORGANIZER',
      'DELIVERY_PARTNER',
      'NGO_PARTNER',
      'ADMIN',
    ])
    .optional(),
  organizationName: z.string().optional(),
  fssaiNumber: z.string().optional(),
  registrationNumber: z.string().optional(),
  area: z.string().optional(),
  vehicleNumber: z.string().optional(),
});

v1Router.post('/auth/register', (req: AuthenticatedRequest, res, next) => {
  try {
    const input = parseBody(registerSchema, req.body);
    const result = registerUser(input);
    return sendOk(req, res, result, 201);
  } catch (err) {
    next(err);
  }
});

v1Router.post('/auth/login', (req: AuthenticatedRequest, res, next) => {
  try {
    const input = parseBody(
      z.object({ email: z.string().email(), password: z.string().min(1) }),
      req.body
    );
    const result = loginUser(input.email, input.password);
    return sendOk(req, res, result);
  } catch (err) {
    next(err);
  }
});

v1Router.get('/auth/me', authenticate, (req: AuthenticatedRequest, res) => {
  return sendOk(req, res, { user: sanitizeUser(req.user!) });
});

// ================= USERS & PROFILE =================
v1Router.put('/users/profile', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    const input = parseBody(
      z.object({
        name: z.string().min(2).optional(),
        phone: z.string().min(6).optional(),
        dietaryPreferences: z.array(z.enum(['VEG', 'NON_VEG', 'VEGAN', 'JAIN'])).optional(),
      }),
      req.body
    );
    const updated = dbStore.runTransaction((draft) => {
      const user = draft.users[req.user!.id];
      if (input.name) user.name = input.name;
      if (input.phone) user.phone = input.phone;
      if (input.dietaryPreferences) user.dietaryPreferences = input.dietaryPreferences;
      user.updatedAt = nowIso();
      return sanitizeUser(user);
    });
    return sendOk(req, res, { user: updated });
  } catch (err) {
    next(err);
  }
});

v1Router.post('/users/addresses', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    const input = parseBody(
      z.object({
        label: z.string().min(1),
        addressLine: z.string().min(4),
        area: z.string().min(2),
        locality: z.string().optional(),
        city: z.string().default('Pune'),
        state: z.string().optional(),
        country: z.string().optional(),
        pincode: z.string().min(4),
        postalCode: z.string().optional(),
        formattedAddress: z.string().optional(),
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
        isDefault: z.boolean().optional(),
      }),
      req.body
    );
    validateCoordinates(input.lat, input.lng);
    const addresses = dbStore.runTransaction((draft) => {
      const user = draft.users[req.user!.id];
      const shouldBeDefault = Boolean(input.isDefault) || user.addresses.length === 0;
      if (shouldBeDefault) {
        user.addresses.forEach((a) => {
          a.isDefault = false;
        });
      }
      user.addresses.push({
        id: generateId('addr'),
        ...input,
        locality: input.locality || input.area,
        state: input.state || 'Maharashtra',
        country: input.country || 'India',
        postalCode: input.postalCode || input.pincode,
        formattedAddress: input.formattedAddress || `${input.addressLine}, ${input.area}, ${input.city}`,
        geoPoint: { type: 'Point', coordinates: [input.lng, input.lat] },
        isDefault: shouldBeDefault,
      });
      user.updatedAt = nowIso();
      return user.addresses;
    });
    return sendOk(req, res, { addresses }, 201);
  } catch (err) {
    next(err);
  }
});

v1Router.patch('/users/addresses/:addressId/default', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    const addressId = String(req.params.addressId);
    const addresses = dbStore.runTransaction((draft) => {
      const user = draft.users[req.user!.id];
      const target = user.addresses.find((a) => a.id === addressId);
      if (!target) throw new AppError(404, 'ADDRESS_NOT_FOUND', 'Saved address not found');
      user.addresses.forEach((a) => {
        a.isDefault = a.id === addressId;
      });
      user.updatedAt = nowIso();
      return user.addresses;
    });
    return sendOk(req, res, { addresses });
  } catch (err) {
    next(err);
  }
});

v1Router.delete('/users/addresses/:addressId', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    const addressId = String(req.params.addressId);
    const addresses = dbStore.runTransaction((draft) => {
      const user = draft.users[req.user!.id];
      const idx = user.addresses.findIndex((a) => a.id === addressId);
      if (idx < 0) throw new AppError(404, 'ADDRESS_NOT_FOUND', 'Saved address not found');
      const wasDefault = user.addresses[idx].isDefault;
      user.addresses.splice(idx, 1);
      if (wasDefault && user.addresses[0]) user.addresses[0].isDefault = true;
      user.updatedAt = nowIso();
      return user.addresses;
    });
    return sendOk(req, res, { addresses });
  } catch (err) {
    next(err);
  }
});

v1Router.post('/users/favorites/:restaurantId', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    const restId = String(req.params.restaurantId);
    const favorites = dbStore.runTransaction((draft) => {
      const user = draft.users[req.user!.id];
      const idx = user.favorites.indexOf(restId);
      if (idx >= 0) user.favorites.splice(idx, 1);
      else user.favorites.push(restId);
      user.updatedAt = nowIso();
      return user.favorites;
    });
    return sendOk(req, res, { favorites });
  } catch (err) {
    next(err);
  }
});

v1Router.get('/notifications', authenticate, (req: AuthenticatedRequest, res) => {
  const result = getUserNotifications(req.user!, {
    unreadOnly: req.query.unreadOnly === 'true',
    category: req.query.category ? String(req.query.category) : undefined,
    page: req.query.page ? Number(req.query.page) : 1,
    limit: req.query.limit ? Number(req.query.limit) : 25,
  });
  return sendOk(req, res, result);
});

v1Router.get('/notifications/unread-count', authenticate, (req: AuthenticatedRequest, res) => {
  return sendOk(req, res, { unreadCount: getUnreadNotificationCount(req.user!) });
});

v1Router.get('/notifications/preferences', authenticate, (req: AuthenticatedRequest, res) => {
  return sendOk(req, res, { preferences: getUserNotificationPreferences(req.user!) });
});

v1Router.patch('/notifications/preferences', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    const input = parseBody(
      z.object({
        inApp: z.boolean().optional(),
        email: z.boolean().optional(),
        priceDrops: z.boolean().optional(),
        nearbySurplus: z.boolean().optional(),
        orderUpdates: z.boolean().optional(),
        donationAlerts: z.boolean().optional(),
        chatMessages: z.boolean().optional(),
        supportUpdates: z.boolean().optional(),
      }),
      req.body
    );
    const preferences = updateUserNotificationPreferences(req.user!, input);
    return sendOk(req, res, { preferences });
  } catch (err) {
    next(err);
  }
});

// ================= RESTAURANTS & REGULAR MENUS =================
v1Router.get('/restaurants', (req: AuthenticatedRequest, res) => {
  const state = dbStore.getState();
  const search = String(req.query.search || '').toLowerCase();
  const restaurants = Object.values(state.restaurants).filter((r) => {
    if (r.verificationStatus !== 'APPROVED') return false;
    if (search) {
      return (
        r.name.toLowerCase().includes(search) ||
        r.cuisines.some((c) => c.toLowerCase().includes(search)) ||
        r.location.area.toLowerCase().includes(search)
      );
    }
    return true;
  });
  return sendOk(req, res, { restaurants });
});

v1Router.get('/restaurants/:id', (req: AuthenticatedRequest, res, next) => {
  const state = dbStore.getState();
  const restaurant = state.restaurants[String(req.params.id)];
  if (!restaurant) return next(new AppError(404, 'RESTAURANT_NOT_FOUND', 'Restaurant not found'));
  const menuItems = Object.values(state.menuItems).filter((m) => m.restaurantId === restaurant.id);
  const surplusListings = discoverListings().filter((l) => l.sellerId === restaurant.id);
  return sendOk(req, res, { restaurant, menuItems, surplusListings });
});

v1Router.patch(
  '/restaurants/:id/status',
  authenticate,
  authorizeRoles('RESTAURANT_PARTNER', 'ADMIN'),
  (req: AuthenticatedRequest, res, next) => {
    try {
      const { isOpen } = parseBody(z.object({ isOpen: z.boolean() }), req.body);
      const rest = dbStore.runTransaction((draft) => {
        const r = draft.restaurants[String(req.params.id)];
        if (!r) throw new AppError(404, 'RESTAURANT_NOT_FOUND', 'Restaurant not found');
        if (req.user!.role !== 'ADMIN' && r.ownerId !== req.user!.id) {
          throw new AppError(403, 'FORBIDDEN', 'Not restaurant owner');
        }
        r.isOpen = isOpen;
        r.updatedAt = nowIso();
        return r;
      });
      return sendOk(req, res, { restaurant: rest });
    } catch (err) {
      next(err);
    }
  }
);

v1Router.post(
  '/restaurants/:id/menu',
  authenticate,
  authorizeRoles('RESTAURANT_PARTNER', 'ADMIN'),
  requireApprovedPartner,
  (req: AuthenticatedRequest, res, next) => {
    try {
      const input = parseBody(
        z.object({
          name: z.string().min(2),
          description: z.string().min(4),
          category: z.string().min(2),
          price: z.number().positive(),
          dietaryType: z.enum(['VEG', 'NON_VEG', 'VEGAN', 'JAIN']),
          prepMinutes: z.number().int().positive().default(15),
          imageUrl: z.string().optional(),
        }),
        req.body
      );
      const item = dbStore.runTransaction((draft) => {
        const r = draft.restaurants[String(req.params.id)];
        if (!r) throw new AppError(404, 'RESTAURANT_NOT_FOUND', 'Restaurant not found');
        if (req.user!.role !== 'ADMIN' && r.ownerId !== req.user!.id) {
          throw new AppError(403, 'FORBIDDEN', 'Not restaurant owner');
        }
        const id = generateId('menu');
        const now = nowIso();
        const created = {
          id,
          restaurantId: r.id,
          name: input.name,
          description: input.description,
          category: input.category,
          price: input.price,
          dietaryType: input.dietaryType,
          prepMinutes: input.prepMinutes,
          imageUrl:
            input.imageUrl || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=700',
          portions: [{ label: 'Regular', priceDelta: 0 }],
          addOns: [],
          isAvailable: true,
          createdAt: now,
          updatedAt: now,
        };
        draft.menuItems[id] = created;
        return created;
      });
      return sendOk(req, res, { menuItem: item }, 201);
    } catch (err) {
      next(err);
    }
  }
);

// ================= LISTINGS, PRICING & FOOD SAFETY =================
v1Router.get('/listings', (req: AuthenticatedRequest, res) => {
  const listings = discoverListings({
    search: req.query.search ? String(req.query.search) : undefined,
    listingType: req.query.listingType ? (String(req.query.listingType) as never) : undefined,
    dietaryType: req.query.dietaryType ? (String(req.query.dietaryType) as never) : undefined,
    area: req.query.area ? String(req.query.area) : undefined,
    maxPrice: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
    minDiscount: req.query.minDiscount ? Number(req.query.minDiscount) : undefined,
    fulfillment: req.query.fulfillment ? (String(req.query.fulfillment) as never) : undefined,
    sort: req.query.sort ? (String(req.query.sort) as never) : undefined,
    lat: req.query.lat ? Number(req.query.lat) : undefined,
    lng: req.query.lng ? Number(req.query.lng) : undefined,
    includeInactive: req.query.includeInactive === 'true',
  });
  return sendOk(req, res, { listings });
});

v1Router.get('/listings/recommendations', optionalAuthenticate, (req: AuthenticatedRequest, res) => {
  const maxBudget = req.query.maxBudget ? Number(req.query.maxBudget) : undefined;
  const recommendations = getRecommendedListings(req.user, maxBudget);
  return sendOk(req, res, { recommendations });
});

v1Router.get('/listings/mine', authenticate, (req: AuthenticatedRequest, res) => {
  const state = dbStore.getState();
  const listings = Object.values(state.listings).filter((l) => l.ownerId === req.user!.id);
  return sendOk(req, res, { listings });
});

v1Router.get('/listings/:id', (req: AuthenticatedRequest, res, next) => {
  const state = dbStore.getState();
  const listing = state.listings[String(req.params.id)];
  if (!listing) return next(new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found'));
  const batch = state.batches[listing.batchId];
  const pricing = evaluateDynamicPrice(listing);
  const feasibility = evaluateFulfillmentFeasibility(listing, batch);
  return sendOk(req, res, { listing, batch, pricing, feasibility });
});

const createListingSchema = z.object({
  sellerId: z.string().optional(),
  festivalId: z.string().optional(),
  title: z.string().min(3),
  description: z.string().min(5),
  category: z.string().min(2),
  listingType: z.enum([
    'SURPLUS',
    'FESTIVAL_SURPLUS',
    'SURPRISE_BOX',
    'GROCERY_SURPLUS',
    'BAKERY_SURPLUS',
  ]),
  dietaryType: z.enum(['VEG', 'NON_VEG', 'VEGAN', 'JAIN']),
  imageUrl: z.string().optional(),
  originalPrice: z.number().positive(),
  minSellingPrice: z.number().positive(),
  maxDiscountPercent: z.number().min(0).max(80).optional(),
  totalQuantity: z.number().int().positive(),
  prepMinutes: z.number().int().positive().optional(),
  packagingMinutes: z.number().int().positive().optional(),
  preparedAt: z.string(),
  safeConsumptionDeadline: z.string(),
  latestPickupTime: z.string(),
  donationCutoffTime: z.string().optional(),
  deliveryEligible: z.boolean(),
  takeawayEligible: z.boolean(),
  donationConsent: z.boolean(),
  storageCondition: z.enum(['HOT_HOLD', 'REFRIGERATED', 'AMBIENT', 'FROZEN']),
  temperatureC: z.number().optional(),
  packagingInfo: z.string().min(3),
  ingredients: z.array(z.string().min(1)).min(1),
  allergens: z.array(z.string()).default([]),
  isUnservedOnly: z.boolean(),
});

v1Router.post(
  '/listings',
  authenticate,
  authorizeRoles('RESTAURANT_PARTNER', 'FESTIVAL_ORGANIZER', 'ADMIN'),
  requireApprovedPartner,
  (req: AuthenticatedRequest, res, next) => {
    try {
      const input = parseBody(createListingSchema, req.body);
      const created = createFoodListing(req.user!, input);
      return sendOk(req, res, created, 201);
    } catch (err) {
      next(err);
    }
  }
);

v1Router.post(
  '/listings/:id/reprice',
  authenticate,
  authorizeRoles('RESTAURANT_PARTNER', 'FESTIVAL_ORGANIZER', 'ADMIN'),
  (req: AuthenticatedRequest, res, next) => {
    try {
      const demandScore = typeof req.body?.demandScore === 'number' ? req.body.demandScore : 0.4;
      const result = dbStore.runTransaction((draft) => {
        const listing = draft.listings[String(req.params.id)];
        if (!listing) throw new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found');
        if (req.user!.role !== 'ADMIN' && listing.ownerId !== req.user!.id) {
          throw new AppError(403, 'FORBIDDEN', 'Only owner or Admin can reprice listing');
        }
        return applyDynamicPricingToListing(listing, demandScore);
      });
      return sendOk(req, res, result);
    } catch (err) {
      next(err);
    }
  }
);

v1Router.post(
  '/listings/:id/recall',
  authenticate,
  authorizeRoles('RESTAURANT_PARTNER', 'FESTIVAL_ORGANIZER', 'ADMIN'),
  (req: AuthenticatedRequest, res, next) => {
    try {
      const { reason } = parseBody(z.object({ reason: z.string().min(3) }), req.body);
      const result = recallFoodListing(String(req.params.id), req.user!, reason);
      return sendOk(req, res, result);
    } catch (err) {
      next(err);
    }
  }
);

// ================= FESTIVALS =================
v1Router.get('/festivals', (req: AuthenticatedRequest, res) => {
  const festivals = Object.values(dbStore.getState().festivals);
  return sendOk(req, res, { festivals });
});

v1Router.get('/festivals/leaderboard', (req: AuthenticatedRequest, res) => {
  return sendOk(req, res, { leaderboard: getFestivalLeaderboard() });
});

v1Router.get('/festivals/:id', (req: AuthenticatedRequest, res, next) => {
  const state = dbStore.getState();
  const festival = state.festivals[String(req.params.id)];
  if (!festival) return next(new AppError(404, 'FESTIVAL_NOT_FOUND', 'Festival not found'));
  const listings = discoverListings().filter((l) => l.festivalId === festival.id);
  return sendOk(req, res, { festival, listings });
});

v1Router.post(
  '/festivals',
  authenticate,
  authorizeRoles('FESTIVAL_ORGANIZER', 'ADMIN'),
  requireApprovedPartner,
  (req: AuthenticatedRequest, res, next) => {
    try {
      const input = parseBody(
        z.object({
          name: z.string().min(3),
          category: z.enum([
            'CHRISTMAS',
            'NEW_YEAR',
            'DIWALI',
            'GANESH_UTSAV',
            'WEDDING',
            'COLLEGE_FEST',
            'CORPORATE',
            'COMMUNITY',
          ]),
          description: z.string().min(5),
          eventDate: z.string(),
          area: z.string().min(2),
          addressLine: z.string().min(4),
          catererName: z.string().min(2),
          expectedGuestCount: z.number().int().positive(),
          preparedFoodMeals: z.number().int().positive(),
          collectionPoint: z.string().min(3),
          imageUrl: z.string().optional(),
        }),
        req.body
      );
      const festival = createFestivalEvent(req.user!, input);
      return sendOk(req, res, { festival }, 201);
    } catch (err) {
      next(err);
    }
  }
);

// ================= ORDERS & CHECKOUT =================
const quoteSchema = z.object({
  sellerId: z.string().min(1),
  orderType: z.enum(['REGULAR', 'SURPLUS', 'FESTIVAL_SURPLUS', 'SURPRISE_BOX', 'GROCERY_SURPLUS']),
  fulfillmentType: z.enum(['DELIVERY', 'TAKEAWAY']),
  items: z
    .array(
      z.object({
        itemId: z.string().min(1),
        quantity: z.number().int().positive(),
        customizations: z.array(z.string()).optional(),
      })
    )
    .min(1),
  deliveryAddress: z
    .object({
      area: z.string(),
      city: z.string().default('Pune'),
      addressLine: z.string(),
      lat: z.number(),
      lng: z.number(),
    })
    .optional(),
  couponCode: z.string().optional(),
});

v1Router.post('/orders/quote', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    const input = parseBody(quoteSchema, req.body);
    const quote = calculateOrderQuote(input);
    return sendOk(req, res, { quote });
  } catch (err) {
    next(err);
  }
});

v1Router.post('/orders', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    const input = parseBody(
      quoteSchema.extend({
        paymentMethod: z.enum(['RAZORPAY_TEST', 'UPI', 'CARD', 'PAY_AT_PICKUP', 'COD']),
        idempotencyKey: z.string().optional(),
      }),
      req.body
    );
    const headerKey = req.headers['idempotency-key'];
    const idempotencyKey =
      typeof headerKey === 'string' && headerKey.trim()
        ? headerKey.trim()
        : input.idempotencyKey;

    const result = createOrderAtomic(req.user!, { ...input, idempotencyKey });
    return sendOk(req, res, result, result.deduplicated ? 200 : 201);
  } catch (err) {
    next(err);
  }
});

v1Router.get('/orders', authenticate, (req: AuthenticatedRequest, res) => {
  const all = Object.values(dbStore.getState().orders);
  let filtered = all;
  if (req.user!.role === 'CUSTOMER') {
    filtered = all.filter((o) => o.customerId === req.user!.id);
  } else if (req.user!.role === 'RESTAURANT_PARTNER' || req.user!.role === 'FESTIVAL_ORGANIZER') {
    filtered = all.filter((o) => o.sellerOwnerId === req.user!.id);
  }
  filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return sendOk(req, res, { orders: filtered });
});

v1Router.get('/orders/:id', authenticate, (req: AuthenticatedRequest, res, next) => {
  const order = dbStore.getState().orders[String(req.params.id)];
  if (!order) return next(new AppError(404, 'ORDER_NOT_FOUND', 'Order not found'));
  if (
    req.user!.role !== 'ADMIN' &&
    order.customerId !== req.user!.id &&
    order.sellerOwnerId !== req.user!.id
  ) {
    return next(new AppError(403, 'FORBIDDEN', 'Not authorized to view this order'));
  }
  const delivery = order.deliveryId ? dbStore.getState().deliveries[order.deliveryId] : undefined;
  return sendOk(req, res, { order, delivery });
});

v1Router.patch(
  '/orders/:id/status',
  authenticate,
  authorizeRoles('RESTAURANT_PARTNER', 'FESTIVAL_ORGANIZER', 'ADMIN'),
  (req: AuthenticatedRequest, res, next) => {
    try {
      const { status, note } = parseBody(
        z.object({ status: z.string(), note: z.string().optional() }),
        req.body
      );
      const order = transitionOrderStatus(String(req.params.id), req.user!, status as OrderStatus, note);
      return sendOk(req, res, { order });
    } catch (err) {
      next(err);
    }
  }
);

v1Router.post('/orders/:id/cancel', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
    const order = cancelOrderAndReleaseStock(String(req.params.id), req.user!, reason);
    return sendOk(req, res, { order });
  } catch (err) {
    next(err);
  }
});

// ================= TAKEAWAY QR & OTP =================
v1Router.get('/takeaway/:orderId/pass', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    const pass = getTakeawayPass(String(req.params.orderId), req.user!);
    return sendOk(req, res, { pass });
  } catch (err) {
    next(err);
  }
});

v1Router.post(
  '/takeaway/verify',
  authenticate,
  authorizeRoles('RESTAURANT_PARTNER', 'FESTIVAL_ORGANIZER', 'ADMIN'),
  (req: AuthenticatedRequest, res, next) => {
    try {
      const input = parseBody(
        z.object({
          tokenCode: z.string().optional(),
          otp: z.string().optional(),
          orderId: z.string().optional(),
        }),
        req.body
      );
      const result = verifyTakeawayCollection(req.user!, input);
      return sendOk(req, res, result);
    } catch (err) {
      next(err);
    }
  }
);

// ================= PAYMENTS & WEBHOOKS =================
v1Router.post('/payments/confirm-simulated', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    const { orderId } = parseBody(z.object({ orderId: z.string().min(1) }), req.body);
    const result = confirmSimulatedClientPayment(orderId, req.user!.id);
    return sendOk(req, res, result);
  } catch (err) {
    next(err);
  }
});

v1Router.post('/payments/webhook', (req: Request, res, next) => {
  try {
    const signature = String(req.headers['x-razorpay-signature'] || '');
    const input = parseBody(
      z.object({
        eventId: z.string().min(1),
        orderId: z.string().min(1),
        providerPaymentId: z.string().min(1),
        status: z.enum(['captured', 'failed']),
      }),
      req.body
    );
    const rawBody = (req as unknown as { rawBody?: string }).rawBody || JSON.stringify(req.body);
    const result = processPaymentWebhook({ ...input, rawBody, signature });
    return sendOk(req as AuthenticatedRequest, res, result);
  } catch (err) {
    next(err);
  }
});

v1Router.get('/coupons', (req: AuthenticatedRequest, res) => {
  const coupons = Object.values(dbStore.getState().coupons).filter((c) => c.isActive);
  return sendOk(req, res, { coupons });
});

// ================= DELIVERY PARTNER =================
v1Router.patch(
  '/delivery/availability',
  authenticate,
  authorizeRoles('DELIVERY_PARTNER'),
  (req: AuthenticatedRequest, res, next) => {
    try {
      const { isOnline } = parseBody(z.object({ isOnline: z.boolean() }), req.body);
      const profile = toggleDeliveryPartnerOnline(req.user!, isOnline);
      return sendOk(req, res, { profile });
    } catch (err) {
      next(err);
    }
  }
);

v1Router.get(
  '/delivery/available',
  authenticate,
  authorizeRoles('DELIVERY_PARTNER', 'ADMIN'),
  (req: AuthenticatedRequest, res) => {
    return sendOk(req, res, { deliveries: listAvailableDeliveries() });
  }
);

v1Router.get(
  '/delivery/my-jobs',
  authenticate,
  authorizeRoles('DELIVERY_PARTNER', 'ADMIN'),
  (req: AuthenticatedRequest, res) => {
    const state = dbStore.getState();
    const profile = state.deliveryPartners[req.user!.id];
    const jobs = Object.values(state.deliveries)
      .filter((d) => req.user!.role === 'ADMIN' || d.partnerId === req.user!.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return sendOk(req, res, { profile, jobs });
  }
);

v1Router.post(
  '/delivery/:id/accept',
  authenticate,
  authorizeRoles('DELIVERY_PARTNER'),
  (req: AuthenticatedRequest, res, next) => {
    try {
      const job = acceptDeliveryJob(String(req.params.id), req.user!);
      return sendOk(req, res, { delivery: job });
    } catch (err) {
      next(err);
    }
  }
);

v1Router.post(
  '/delivery/:id/pickup',
  authenticate,
  authorizeRoles('DELIVERY_PARTNER', 'ADMIN'),
  (req: AuthenticatedRequest, res, next) => {
    try {
      const { pickupOtp } = parseBody(z.object({ pickupOtp: z.string().min(4) }), req.body);
      const job = markDeliveryPickedUp(String(req.params.id), req.user!, pickupOtp);
      return sendOk(req, res, { delivery: job });
    } catch (err) {
      next(err);
    }
  }
);

v1Router.post(
  '/delivery/:id/complete',
  authenticate,
  authorizeRoles('DELIVERY_PARTNER', 'ADMIN'),
  (req: AuthenticatedRequest, res, next) => {
    try {
      const { deliveryOtp, proofNote } = parseBody(
        z.object({ deliveryOtp: z.string().min(4), proofNote: z.string().optional() }),
        req.body
      );
      const job = completeDelivery(String(req.params.id), req.user!, deliveryOtp, proofNote);
      return sendOk(req, res, { delivery: job });
    } catch (err) {
      next(err);
    }
  }
);

// ================= NGO & SELL-TO-DONATE =================
v1Router.get('/donations/eligible', authenticate, (req: AuthenticatedRequest, res) => {
  return sendOk(req, res, { donations: listEligibleDonations() });
});

v1Router.post(
  '/donations/sell-to-donate/run',
  authenticate,
  authorizeRoles('ADMIN', 'RESTAURANT_PARTNER', 'FESTIVAL_ORGANIZER'),
  (req: AuthenticatedRequest, res, next) => {
    try {
      const listingId = typeof req.body?.listingId === 'string' ? req.body.listingId : undefined;
      const result = runSellToDonateEngine(listingId);
      return sendOk(req, res, result);
    } catch (err) {
      next(err);
    }
  }
);

v1Router.post(
  '/donations/:listingId/claim',
  authenticate,
  authorizeRoles('NGO_PARTNER'),
  requireApprovedPartner,
  (req: AuthenticatedRequest, res, next) => {
    try {
      const { quantity } = parseBody(z.object({ quantity: z.number().int().positive() }), req.body);
      const claim = claimDonationAtomic(String(req.params.listingId), req.user!, quantity);
      return sendOk(req, res, { claim }, 201);
    } catch (err) {
      next(err);
    }
  }
);

v1Router.post(
  '/donations/claims/:claimId/collect',
  authenticate,
  authorizeRoles('RESTAURANT_PARTNER', 'FESTIVAL_ORGANIZER', 'ADMIN'),
  (req: AuthenticatedRequest, res, next) => {
    try {
      const { otpOrToken } = parseBody(z.object({ otpOrToken: z.string().min(4) }), req.body);
      const claim = verifyDonationCollection(String(req.params.claimId), req.user!, otpOrToken);
      return sendOk(req, res, { claim });
    } catch (err) {
      next(err);
    }
  }
);

v1Router.get('/donations/claims', authenticate, (req: AuthenticatedRequest, res) => {
  const all = Object.values(dbStore.getState().donationClaims);
  const claims =
    req.user!.role === 'ADMIN'
      ? all
      : all.filter((c) => c.ngoOwnerId === req.user!.id || c.sellerOwnerId === req.user!.id);
  return sendOk(req, res, { claims });
});

// ================= ANALYTICS, SAFETY, ML & ADMIN =================
v1Router.get('/analytics/impact', optionalAuthenticate, (req: AuthenticatedRequest, res) => {
  const scope = String(req.query.scope || 'platform');
  const filters: Parameters<typeof getImpactAnalytics>[0] = {};
  if (scope === 'customer' && req.user) filters.customerId = req.user.id;
  if (scope === 'festival' && req.query.festivalId) filters.festivalId = String(req.query.festivalId);
  if (scope === 'seller' && req.query.sellerId) filters.sellerId = String(req.query.sellerId);
  return sendOk(req, res, getImpactAnalytics(filters));
});

v1Router.post('/safety/complaints', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    const input = parseBody(
      z.object({
        orderId: z.string().optional(),
        listingId: z.string().min(1),
        severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
        description: z.string().min(5),
      }),
      req.body
    );
    const complaint = createSafetyComplaint(req.user!, input);
    return sendOk(req, res, { complaint }, 201);
  } catch (err) {
    next(err);
  }
});

v1Router.post('/ml/forecast-surplus', authenticate, async (req: AuthenticatedRequest, res, next) => {
  try {
    const input = parseBody(
      z.object({
        day_of_week: z.number().int().min(0).max(6).default(4),
        hour_of_day: z.number().int().min(0).max(23).default(20),
        is_festival: z.boolean().default(false),
        guest_count: z.number().int().min(1).max(5000).default(200),
        rain_mm: z.number().min(0).default(0),
        restaurant_category_idx: z.number().int().min(0).max(3).default(2),
        prepared_meals: z.number().int().min(1).max(5000).default(220),
      }),
      req.body
    );

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1800);
      const resp = await fetch(`${config.mlServiceUrl}/forecast`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (resp.ok) {
        const mlData = await resp.json();
        return sendOk(req, res, { source: 'python-fastapi-gbr', forecast: mlData });
      }
    } catch {
      // Fallback to deterministic statistical baseline when FastAPI ML sidecar is not running
    }

    const baseRate = input.is_festival ? 0.19 : 0.15;
    const rainAdj = (input.rain_mm ?? 0) > 2 ? 0.04 : 0;
    const weekendAdj = (input.day_of_week ?? 4) >= 5 ? -0.03 : 0.01;
    const surplusRatio = Math.max(0.05, Math.min(0.45, baseRate + rainAdj + weekendAdj));
    const preparedMeals = input.prepared_meals ?? 220;
    const predictedSurplus = Math.round(preparedMeals * surplusRatio);
    const predictedDemand = Math.max(0, preparedMeals - predictedSurplus);

    return sendOk(req, res, {
      source: 'builtin-statistical-baseline',
      forecast: {
        isSyntheticDemoModel: true,
        disclaimer:
          'Statistical baseline forecast using synthetic Pune demand coefficients (start FastAPI ml-service for Gradient Boosting model).',
        predictedDemandMeals: predictedDemand,
        predictedSurplusMeals: predictedSurplus,
        uncertaintyMarginMeals: Math.round(predictedSurplus * 0.25 + 4),
        recommendedPreparationMeals: Math.round(predictedDemand * 1.05),
        suggestedListingStrategy:
          predictedSurplus >= 30
            ? 'Pre-schedule 40% dynamic surplus listing + alert nearby verified NGOs.'
            : 'Enable dynamic pricing 3 hours before kitchen close.',
        evaluationMetrics: {
          statisticalBaseline: { mae: 14.2, rmse: 19.6 },
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

// ================= ADMIN =================
v1Router.get(
  '/admin/verifications',
  authenticate,
  authorizeRoles('ADMIN'),
  (req: AuthenticatedRequest, res) => {
    return sendOk(req, res, getPendingVerifications());
  }
);

v1Router.patch(
  '/admin/verifications/:entityType/:id',
  authenticate,
  authorizeRoles('ADMIN'),
  (req: AuthenticatedRequest, res, next) => {
    try {
      const entityType = String(req.params.entityType).toUpperCase() as
        | 'USER'
        | 'RESTAURANT'
        | 'NGO'
        | 'DELIVERY_PARTNER';
      const { status } = parseBody(
        z.object({ status: z.enum(['APPROVED', 'REJECTED']) }),
        req.body
      );
      const result = verifyPartnerEntity(req.user!, entityType, String(req.params.id), status);
      return sendOk(req, res, result);
    } catch (err) {
      next(err);
    }
  }
);

v1Router.get(
  '/admin/overview',
  authenticate,
  authorizeRoles('ADMIN'),
  (req: AuthenticatedRequest, res) => {
    const state = dbStore.getState();
    const tickets = Object.values(state.supportTickets);
    const refunds = Object.values(state.refundRequests);
    return sendOk(req, res, {
      counts: {
        users: Object.keys(state.users).length,
        restaurants: Object.keys(state.restaurants).length,
        listings: Object.keys(state.listings).length,
        orders: Object.keys(state.orders).length,
        ngos: Object.keys(state.ngos).length,
        donationClaims: Object.keys(state.donationClaims).length,
        complaints: Object.keys(state.complaints).length,
        openSupportTickets: tickets.filter((t) => t.status !== 'RESOLVED' && t.status !== 'CLOSED').length,
        pendingRefunds: refunds.filter((r) => r.status === 'REQUESTED').length,
      },
      complaints: Object.values(state.complaints),
      auditLogs: state.auditLogs.slice(-40).reverse(),
      impact: getImpactAnalytics(),
    });
  }
);

// ================= NOTIFICATIONS READ & DELETE =================
v1Router.patch('/notifications/read-all', authenticate, (req: AuthenticatedRequest, res) => {
  return sendOk(req, res, markAllUserNotificationsRead(req.user!));
});

v1Router.patch('/notifications/:id/read', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    const notification = markNotificationAsRead(String(req.params.id), req.user!);
    return sendOk(req, res, { notification });
  } catch (err) {
    next(err);
  }
});

v1Router.delete('/notifications/:id', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    return sendOk(req, res, deleteUserNotification(String(req.params.id), req.user!));
  } catch (err) {
    next(err);
  }
});

// ================= LIVE DELIVERY TRACKING =================
v1Router.get('/orders/:orderId/tracking', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    const tracking = getOrderTrackingSnapshot(String(req.params.orderId), req.user!);
    return sendOk(req, res, tracking);
  } catch (err) {
    next(err);
  }
});

v1Router.post(
  '/deliveries/:deliveryId/location',
  authenticate,
  authorizeRoles('DELIVERY_PARTNER', 'ADMIN'),
  (req: AuthenticatedRequest, res, next) => {
    try {
      const input = parseBody(
        z.object({
          latitude: z.number().min(-90).max(90),
          longitude: z.number().min(-180).max(180),
          accuracy: z.number().min(0).default(10),
          heading: z.number().optional(),
          speed: z.number().min(0).optional(),
          timestamp: z.string().optional(),
        }),
        req.body
      );
      const result = recordDeliveryLocation(String(req.params.deliveryId), req.user!, input);
      return sendOk(req, res, result);
    } catch (err) {
      next(err);
    }
  }
);

v1Router.get('/deliveries/:deliveryId/location', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    const job = dbStore.getState().deliveries[String(req.params.deliveryId)];
    if (!job) throw new AppError(404, 'DELIVERY_NOT_FOUND', 'Delivery not found');
    const snapshot = getOrderTrackingSnapshot(job.orderId, req.user!);
    return sendOk(req, res, {
      deliveryId: job.id,
      location: snapshot.delivery?.latestLocation || null,
      isGpsStale: snapshot.delivery?.isGpsStale || false,
      estimatedMinutes: snapshot.delivery?.estimatedMinutes,
      remainingDistanceKm: snapshot.delivery?.remainingDistanceKm,
      safetyDelayAlert: snapshot.delivery?.safetyDelayAlert || null,
    });
  } catch (err) {
    next(err);
  }
});

v1Router.get('/deliveries/:deliveryId/route', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    const job = dbStore.getState().deliveries[String(req.params.deliveryId)];
    if (!job) throw new AppError(404, 'DELIVERY_NOT_FOUND', 'Delivery not found');
    const snapshot = getOrderTrackingSnapshot(job.orderId, req.user!);
    return sendOk(req, res, {
      deliveryId: job.id,
      route: snapshot.route,
      estimatedMinutes: snapshot.delivery?.estimatedMinutes,
      remainingDistanceKm: snapshot.delivery?.remainingDistanceKm,
    });
  } catch (err) {
    next(err);
  }
});

v1Router.post(
  '/delivery/:id/reassign',
  authenticate,
  authorizeRoles('ADMIN'),
  (req: AuthenticatedRequest, res, next) => {
    try {
      const { newPartnerId } = parseBody(z.object({ newPartnerId: z.string().min(1) }), req.body);
      const job = reassignDeliveryJob(String(req.params.id), req.user!, newPartnerId);
      return sendOk(req, res, { delivery: job });
    } catch (err) {
      next(err);
    }
  }
);

// ================= REAL-TIME CONVERSATIONS & CHAT =================
v1Router.get('/conversations', authenticate, (req: AuthenticatedRequest, res) => {
  return sendOk(req, res, { conversations: listConversationsForUser(req.user!) });
});

v1Router.get('/conversations/:conversationId', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    return sendOk(req, res, getConversationDetails(String(req.params.conversationId), req.user!));
  } catch (err) {
    next(err);
  }
});

v1Router.get(
  '/conversations/:conversationId/messages',
  authenticate,
  (req: AuthenticatedRequest, res, next) => {
    try {
      const limit = req.query.limit ? Number(req.query.limit) : 50;
      const before = req.query.before ? String(req.query.before) : undefined;
      return sendOk(
        req,
        res,
        getConversationMessages(String(req.params.conversationId), req.user!, limit, before)
      );
    } catch (err) {
      next(err);
    }
  }
);

v1Router.post(
  '/conversations/:conversationId/messages',
  authenticate,
  (req: AuthenticatedRequest, res, next) => {
    try {
      const input = parseBody(
        z.object({
          content: z.string().max(1000).default(''),
          messageType: z.enum(['TEXT', 'IMAGE', 'QUICK_REPLY']).optional(),
          attachmentUrl: z.string().optional(),
          clientMessageId: z.string().optional(),
        }),
        req.body
      );
      const result = sendChatMessage(String(req.params.conversationId), req.user!, input);
      return sendOk(req, res, result, result.deduplicated ? 200 : 201);
    } catch (err) {
      next(err);
    }
  }
);

v1Router.patch(
  '/conversations/:conversationId/read',
  authenticate,
  (req: AuthenticatedRequest, res, next) => {
    try {
      const result = markConversationRead(String(req.params.conversationId), req.user!);
      return sendOk(req, res, result);
    } catch (err) {
      next(err);
    }
  }
);

// ================= AI SUPPORT (FEASTSAVE ASSIST) & TICKETS =================
v1Router.post('/support/assistant/chat', authenticate, async (req: AuthenticatedRequest, res, next) => {
  try {
    const input = parseBody(
      z.object({
        message: z.string().min(1).max(1200),
        orderId: z.string().optional(),
        autoCreateTicket: z.boolean().optional(),
        confirmRefundRequest: z.boolean().optional(),
      }),
      req.body
    );
    const result = await runFeastSaveAssist(req.user!, input);
    return sendOk(req, res, result);
  } catch (err) {
    next(err);
  }
});

v1Router.get('/support/assistant/history', authenticate, (req: AuthenticatedRequest, res) => {
  return sendOk(req, res, { history: getAssistantHistory(req.user!) });
});

v1Router.get('/support/orders', authenticate, (req: AuthenticatedRequest, res) => {
  return sendOk(req, res, { orders: getAuthorizedOrdersForSupport(req.user!) });
});

v1Router.post('/support/tickets', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    const input = parseBody(
      z.object({
        orderId: z.string().optional(),
        complaintCategory: z.enum([
          'WRONG_FOOD',
          'MISSING_ITEM',
          'DAMAGED_PACKAGING',
          'SPILLED_FOOD',
          'INCORRECT_QUANTITY',
          'INCORRECT_DIETARY',
          'SPOILED_OR_UNSAFE',
          'ALLERGEN_CONCERN',
          'LATE_DELIVERY',
          'ORDER_NOT_RECEIVED',
          'DELIVERY_ISSUE',
          'PAYMENT_ISSUE',
          'REFUND_INQUIRY',
          'GENERAL',
        ]),
        description: z.string().min(4).max(1500),
        affectedItems: z.array(z.string()).optional(),
        priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
      }),
      req.body
    );
    const ticket = createSupportTicket(req.user!, input);
    return sendOk(req, res, { ticket }, 201);
  } catch (err) {
    next(err);
  }
});

v1Router.get('/support/tickets', authenticate, (req: AuthenticatedRequest, res) => {
  return sendOk(req, res, { tickets: listSupportTicketsForUser(req.user!) });
});

v1Router.get('/support/tickets/:ticketId', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    return sendOk(req, res, getSupportTicketDetail(String(req.params.ticketId), req.user!));
  } catch (err) {
    next(err);
  }
});

v1Router.post('/support/tickets/:ticketId/messages', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    const { content } = parseBody(z.object({ content: z.string().min(1).max(1200) }), req.body);
    const message = addSupportMessage(String(req.params.ticketId), req.user!, content);
    return sendOk(req, res, { message }, 201);
  } catch (err) {
    next(err);
  }
});

v1Router.post('/support/tickets/:ticketId/evidence', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    const input = parseBody(
      z.object({
        fileName: z.string().min(1),
        fileType: z.string().min(1),
        sizeBytes: z.number().int().positive(),
        dataUrl: z.string().optional(),
      }),
      req.body
    );
    const evidence = attachComplaintEvidence(String(req.params.ticketId), req.user!, input);
    return sendOk(req, res, { evidence }, 201);
  } catch (err) {
    next(err);
  }
});

v1Router.post('/support/tickets/:ticketId/escalate', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    const { reason } = parseBody(z.object({ reason: z.string().min(3) }), req.body);
    const ticket = escalateSupportTicket(String(req.params.ticketId), req.user!, reason);
    return sendOk(req, res, { ticket });
  } catch (err) {
    next(err);
  }
});

v1Router.post('/support/tickets/:ticketId/refund-request', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    const input = parseBody(
      z.object({
        amount: z.number().positive().optional(),
        reason: z.string().min(3),
        idempotencyKey: z.string().optional(),
      }),
      req.body
    );
    const result = requestRefundForTicket(String(req.params.ticketId), req.user!, input);
    return sendOk(req, res, result, result.deduplicated ? 200 : 201);
  } catch (err) {
    next(err);
  }
});

v1Router.post(
  '/support/tickets/:ticketId/replacement-request',
  authenticate,
  (req: AuthenticatedRequest, res, next) => {
    try {
      const { reason } = parseBody(z.object({ reason: z.string().min(3) }), req.body);
      const ticket = requestReplacementForTicket(String(req.params.ticketId), req.user!, reason);
      return sendOk(req, res, { ticket });
    } catch (err) {
      next(err);
    }
  }
);

v1Router.post(
  '/seller/support/tickets/:ticketId/respond',
  authenticate,
  authorizeRoles('RESTAURANT_PARTNER', 'FESTIVAL_ORGANIZER', 'ADMIN'),
  (req: AuthenticatedRequest, res, next) => {
    try {
      const input = parseBody(
        z.object({
          response: z.string().min(2),
          proposeReplacement: z.boolean().optional(),
          requestAdminReview: z.boolean().optional(),
        }),
        req.body
      );
      const ticket = respondToTicketAsRestaurant(String(req.params.ticketId), req.user!, input);
      return sendOk(req, res, { ticket });
    } catch (err) {
      next(err);
    }
  }
);

v1Router.post(
  '/admin/support/tickets/:ticketId/resolve',
  authenticate,
  authorizeRoles('ADMIN'),
  (req: AuthenticatedRequest, res, next) => {
    try {
      const input = parseBody(
        z.object({
          resolutionType: z.enum([
            'FULL_REFUND',
            'PARTIAL_REFUND',
            'ITEM_REFUND',
            'REPLACEMENT',
            'ORDER_CANCELLATION',
            'PROMOTIONAL_CREDIT',
            'HUMAN_REVIEW',
            'FOOD_SAFETY_ESCALATION',
            'NO_ACTION_WITH_EXPLANATION',
          ]),
          approvedRefundAmount: z.number().positive().optional(),
          note: z.string().min(3),
        }),
        req.body
      );
      const result = adminResolveSupportTicket(String(req.params.ticketId), req.user!, input);
      return sendOk(req, res, result);
    } catch (err) {
      next(err);
    }
  }
);

v1Router.get('/refunds/:refundId', authenticate, (req: AuthenticatedRequest, res, next) => {
  const refund = dbStore.getState().refundRequests[String(req.params.refundId)];
  if (!refund) return next(new AppError(404, 'REFUND_NOT_FOUND', 'Refund not found'));
  if (req.user!.role !== 'ADMIN' && refund.customerId !== req.user!.id) {
    return next(new AppError(403, 'FORBIDDEN', 'Not authorized to view this refund'));
  }
  return sendOk(req, res, { refund });
});

// ================= TWO-WAY NGO FOOD REQUESTS & DONATION OFFERS =================
const foodRequestSchema = z.object({
  title: z.string().min(3),
  description: z.string().min(5),
  beneficiaryCount: z.number().int().positive(),
  requestedMealQuantity: z.number().int().positive(),
  foodCategory: z.string().min(2),
  dietaryPreference: z.enum(['VEG', 'NON_VEG', 'VEGAN', 'JAIN', 'ANY']),
  allergenRestrictions: z.array(z.string()).optional(),
  urgencyLevel: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
  requiredBefore: z.string(),
  collectionAddress: z.string().min(4),
  city: z.string().optional(),
  area: z.string().min(2),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  maximumCollectionDistance: z.number().positive().optional(),
  storageCapacity: z.number().int().nonnegative().optional(),
  storageConditions: z.array(z.enum(['HOT_HOLD', 'REFRIGERATED', 'AMBIENT', 'FROZEN'])).optional(),
  transportationAvailable: z.boolean(),
  preferredFulfillmentMethod: z.enum([
    'NGO_SELF_PICKUP',
    'RESTAURANT_DELIVERY',
    'FEASTSAVE_DELIVERY_PARTNER',
  ]),
  contactPreference: z.string().optional(),
});

v1Router.post(
  '/ngo/food-requests',
  authenticate,
  authorizeRoles('NGO_PARTNER', 'ADMIN'),
  requireApprovedPartner,
  (req: AuthenticatedRequest, res, next) => {
    try {
      const input = parseBody(foodRequestSchema, req.body);
      const foodRequest = createFoodRequest(req.user!, input);
      return sendOk(req, res, { foodRequest }, 201);
    } catch (err) {
      next(err);
    }
  }
);

v1Router.get(
  '/ngo/food-requests',
  authenticate,
  authorizeRoles('NGO_PARTNER', 'ADMIN'),
  (req: AuthenticatedRequest, res, next) => {
    try {
      const foodRequests = listNgoOwnFoodRequests(req.user!);
      return sendOk(req, res, { foodRequests });
    } catch (err) {
      next(err);
    }
  }
);

v1Router.get(
  '/ngo/food-requests/:id',
  authenticate,
  authorizeRoles('NGO_PARTNER', 'ADMIN'),
  (req: AuthenticatedRequest, res, next) => {
    try {
      return sendOk(req, res, getFoodRequestById(String(req.params.id), req.user!));
    } catch (err) {
      next(err);
    }
  }
);

v1Router.patch(
  '/ngo/food-requests/:id',
  authenticate,
  authorizeRoles('NGO_PARTNER', 'ADMIN'),
  (req: AuthenticatedRequest, res, next) => {
    try {
      const input = parseBody(
        z.object({
          title: z.string().min(3).optional(),
          description: z.string().min(5).optional(),
          urgencyLevel: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
          requiredBefore: z.string().optional(),
          requestedMealQuantity: z.number().int().positive().optional(),
        }),
        req.body
      );
      const foodRequest = updateFoodRequest(String(req.params.id), req.user!, input);
      return sendOk(req, res, { foodRequest });
    } catch (err) {
      next(err);
    }
  }
);

v1Router.post(
  '/ngo/food-requests/:id/cancel',
  authenticate,
  authorizeRoles('NGO_PARTNER', 'ADMIN'),
  (req: AuthenticatedRequest, res, next) => {
    try {
      const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
      const foodRequest = cancelFoodRequest(String(req.params.id), req.user!, reason);
      return sendOk(req, res, { foodRequest });
    } catch (err) {
      next(err);
    }
  }
);

v1Router.get(
  '/ngo/analytics',
  authenticate,
  authorizeRoles('NGO_PARTNER', 'ADMIN'),
  (req: AuthenticatedRequest, res) => {
    return sendOk(req, res, getNgoDashboardAnalytics(req.user!));
  }
);

// Seller NGO Request Discovery
v1Router.get(
  '/seller/ngo-requests',
  authenticate,
  authorizeRoles('RESTAURANT_PARTNER', 'FESTIVAL_ORGANIZER', 'ADMIN'),
  requireApprovedPartner,
  (req: AuthenticatedRequest, res, next) => {
    try {
      const requests = discoverNgoRequestsForSeller(req.user!, {
        area: req.query.area ? String(req.query.area) : undefined,
        urgency: req.query.urgency ? String(req.query.urgency) : undefined,
        dietaryPreference: req.query.dietaryPreference ? String(req.query.dietaryPreference) : undefined,
        foodCategory: req.query.foodCategory ? String(req.query.foodCategory) : undefined,
        fulfillmentMethod: req.query.fulfillmentMethod ? String(req.query.fulfillmentMethod) : undefined,
        maxDistanceKm: req.query.maxDistanceKm ? Number(req.query.maxDistanceKm) : undefined,
        minQuantity: req.query.minQuantity ? Number(req.query.minQuantity) : undefined,
        status: req.query.status ? String(req.query.status) : undefined,
        sort: req.query.sort ? (String(req.query.sort) as 'URGENCY' | 'DISTANCE' | 'REMAINING') : undefined,
      });
      return sendOk(req, res, { requests });
    } catch (err) {
      next(err);
    }
  }
);

v1Router.get(
  '/seller/ngo-requests/recommendations',
  authenticate,
  authorizeRoles('RESTAURANT_PARTNER', 'FESTIVAL_ORGANIZER', 'ADMIN'),
  requireApprovedPartner,
  (req: AuthenticatedRequest, res, next) => {
    try {
      const recommendations = discoverNgoRequestsForSeller(req.user!, { sort: 'URGENCY' }).slice(0, 6);
      return sendOk(req, res, { recommendations });
    } catch (err) {
      next(err);
    }
  }
);

v1Router.get(
  '/seller/ngo-requests/:id',
  authenticate,
  authorizeRoles('RESTAURANT_PARTNER', 'FESTIVAL_ORGANIZER', 'ADMIN'),
  requireApprovedPartner,
  (req: AuthenticatedRequest, res, next) => {
    try {
      return sendOk(req, res, getFoodRequestById(String(req.params.id), req.user!));
    } catch (err) {
      next(err);
    }
  }
);

v1Router.get(
  '/seller/donation-analytics',
  authenticate,
  authorizeRoles('RESTAURANT_PARTNER', 'FESTIVAL_ORGANIZER', 'ADMIN'),
  (req: AuthenticatedRequest, res) => {
    return sendOk(req, res, getSellerDonationAnalytics(req.user!));
  }
);

// Donation Offers
const donationOfferSchema = z.object({
  requestId: z.string().min(1),
  sellerId: z.string().optional(),
  foodListingIds: z.array(z.string()).optional(),
  batchAllocations: z
    .array(
      z.object({
        listingId: z.string().optional(),
        batchId: z.string(),
        quantity: z.number().int().positive(),
      })
    )
    .optional(),
  offeredQuantity: z.number().int().positive(),
  foodDescription: z.string().min(4),
  dietaryType: z.enum(['VEG', 'NON_VEG', 'VEGAN', 'JAIN']),
  preparedAt: z.string(),
  storageCondition: z.enum(['HOT_HOLD', 'REFRIGERATED', 'AMBIENT', 'FROZEN']),
  ingredients: z.array(z.string().min(1)).min(1),
  allergens: z.array(z.string()).default([]),
  packagingInfo: z.string().min(3),
  safeConsumptionDeadline: z.string(),
  latestPickupTime: z.string(),
  fulfillmentMethod: z.enum([
    'NGO_SELF_PICKUP',
    'RESTAURANT_DELIVERY',
    'FEASTSAVE_DELIVERY_PARTNER',
  ]),
  isUnservedOnly: z.boolean(),
  idempotencyKey: z.string().optional(),
});

v1Router.post(
  '/donation-offers',
  authenticate,
  authorizeRoles('RESTAURANT_PARTNER', 'FESTIVAL_ORGANIZER', 'ADMIN'),
  requireApprovedPartner,
  (req: AuthenticatedRequest, res, next) => {
    try {
      const input = parseBody(donationOfferSchema, req.body);
      const headerKey = req.headers['idempotency-key'];
      const idempotencyKey =
        typeof headerKey === 'string' && headerKey.trim()
          ? headerKey.trim()
          : input.idempotencyKey;
      const result = createDonationOffer(req.user!, { ...input, idempotencyKey });
      return sendOk(req, res, result, result.deduplicated ? 200 : 201);
    } catch (err) {
      next(err);
    }
  }
);

v1Router.get('/donation-offers', authenticate, (req: AuthenticatedRequest, res) => {
  const requestId = req.query.requestId ? String(req.query.requestId) : undefined;
  return sendOk(req, res, { offers: listDonationOffersForUser(req.user!, requestId) });
});

v1Router.get('/donation-offers/:id', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    return sendOk(req, res, getDonationOfferById(String(req.params.id), req.user!));
  } catch (err) {
    next(err);
  }
});

v1Router.post(
  '/donation-offers/:id/accept',
  authenticate,
  authorizeRoles('NGO_PARTNER', 'ADMIN'),
  requireApprovedPartner,
  (req: AuthenticatedRequest, res, next) => {
    try {
      const input = parseBody(
        z.object({
          acceptQuantity: z.number().int().positive().optional(),
          scheduledCollectionAt: z.string().optional(),
          idempotencyKey: z.string().optional(),
        }),
        req.body || {}
      );
      const headerKey = req.headers['idempotency-key'];
      const idempotencyKey =
        typeof headerKey === 'string' && headerKey.trim()
          ? headerKey.trim()
          : input.idempotencyKey;
      const result = acceptDonationOfferAtomic(String(req.params.id), req.user!, {
        ...input,
        idempotencyKey,
      });
      return sendOk(req, res, result);
    } catch (err) {
      next(err);
    }
  }
);

v1Router.post(
  '/donation-offers/:id/reject',
  authenticate,
  authorizeRoles('NGO_PARTNER', 'ADMIN'),
  (req: AuthenticatedRequest, res, next) => {
    try {
      const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
      const offer = rejectDonationOffer(String(req.params.id), req.user!, reason);
      return sendOk(req, res, { offer });
    } catch (err) {
      next(err);
    }
  }
);

v1Router.post(
  '/donation-offers/:id/withdraw',
  authenticate,
  authorizeRoles('RESTAURANT_PARTNER', 'FESTIVAL_ORGANIZER', 'ADMIN'),
  (req: AuthenticatedRequest, res, next) => {
    try {
      const offer = withdrawDonationOffer(String(req.params.id), req.user!);
      return sendOk(req, res, { offer });
    } catch (err) {
      next(err);
    }
  }
);

v1Router.post('/donation-offers/:id/cancel', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
    const offer = cancelDonationOffer(String(req.params.id), req.user!, reason);
    return sendOk(req, res, { offer });
  } catch (err) {
    next(err);
  }
});

v1Router.post('/donation-offers/:id/schedule', authenticate, (req: AuthenticatedRequest, res, next) => {
  try {
    const { scheduledCollectionAt } = parseBody(
      z.object({ scheduledCollectionAt: z.string() }),
      req.body
    );
    const offer = scheduleDonationOffer(String(req.params.id), req.user!, scheduledCollectionAt);
    return sendOk(req, res, { offer });
  } catch (err) {
    next(err);
  }
});

v1Router.post(
  '/donation-offers/:id/verify-collection',
  authenticate,
  (req: AuthenticatedRequest, res, next) => {
    try {
      const input = parseBody(
        z.object({ otpOrToken: z.string().min(4), proofNote: z.string().optional() }),
        req.body
      );
      const result = verifyDonationOfferFulfillment(String(req.params.id), req.user!, input);
      return sendOk(req, res, result);
    } catch (err) {
      next(err);
    }
  }
);

// Admin NGO & Donation Monitoring
v1Router.get(
  '/admin/ngo-requests',
  authenticate,
  authorizeRoles('ADMIN'),
  (req: AuthenticatedRequest, res) => {
    return sendOk(req, res, {
      requests: Object.values(dbStore.getState().foodRequests).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      ),
    });
  }
);

v1Router.get(
  '/admin/donation-offers',
  authenticate,
  authorizeRoles('ADMIN'),
  (req: AuthenticatedRequest, res) => {
    return sendOk(req, res, {
      offers: Object.values(dbStore.getState().donationOffers).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      ),
    });
  }
);

v1Router.get(
  '/admin/donation-analytics',
  authenticate,
  authorizeRoles('ADMIN'),
  (req: AuthenticatedRequest, res) => {
    return sendOk(req, res, getAdminDonationAnalytics());
  }
);

v1Router.post(
  '/admin/reconcile-donations',
  authenticate,
  authorizeRoles('ADMIN'),
  (req: AuthenticatedRequest, res) => {
    return sendOk(req, res, reconcileExpiredRequestsAndOffers());
  }
);

// ================= MAPBOX & GEOSPATIAL INTELLIGENCE =================
v1Router.get('/geo/nearby-restaurants', (req: AuthenticatedRequest, res, next) => {
  try {
    const lat = req.query.lat ? Number(req.query.lat) : 18.5362;
    const lng = req.query.lng ? Number(req.query.lng) : 73.894;
    const radiusKm = req.query.radiusKm ? Number(req.query.radiusKm) : 10;

    let bounds: { swLat: number; swLng: number; neLat: number; neLng: number } | undefined;
    if (req.query.swLat && req.query.swLng && req.query.neLat && req.query.neLng) {
      bounds = {
        swLat: Number(req.query.swLat),
        swLng: Number(req.query.swLng),
        neLat: Number(req.query.neLat),
        neLng: Number(req.query.neLng),
      };
    }

    const data = discoverNearbyRestaurantsAndFood({
      lat,
      lng,
      radiusKm,
      bounds,
      search: req.query.search ? String(req.query.search) : undefined,
      dietaryType: req.query.dietaryType ? (String(req.query.dietaryType) as never) : undefined,
      cuisine: req.query.cuisine ? String(req.query.cuisine) : undefined,
      minRating: req.query.minRating ? Number(req.query.minRating) : undefined,
      minDiscount: req.query.minDiscount ? Number(req.query.minDiscount) : undefined,
      maxPrice: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
      listingType: req.query.listingType ? String(req.query.listingType) : undefined,
      fulfillment: req.query.fulfillment ? (String(req.query.fulfillment) as never) : undefined,
      expiringSoon: req.query.expiringSoon === 'true',
      minQuantity: req.query.minQuantity ? Number(req.query.minQuantity) : undefined,
      sort: req.query.sort ? (String(req.query.sort) as never) : 'NEAREST',
    });

    return sendOk(req, res, data);
  } catch (err) {
    next(err);
  }
});

v1Router.get('/geo/festivals', (req: AuthenticatedRequest, res, next) => {
  try {
    const category = req.query.category ? String(req.query.category) : undefined;
    const lat = req.query.lat ? Number(req.query.lat) : undefined;
    const lng = req.query.lng ? Number(req.query.lng) : undefined;
    const events = discoverFestivalFoodGeo(category, lat, lng);
    return sendOk(req, res, { festivals: events });
  } catch (err) {
    next(err);
  }
});

v1Router.post('/geo/route', authenticate, async (req: AuthenticatedRequest, res, next) => {
  try {
    const input = parseBody(
      z.object({
        from: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }),
        to: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }),
        profile: z.enum(['driving', 'walking', 'cycling']).default('driving'),
        alternatives: z.boolean().default(true),
      }),
      req.body
    );
    const route = await getDirectionsRoute(input.from, input.to, input.profile, input.alternatives);
    return sendOk(req, res, { route });
  } catch (err) {
    next(err);
  }
});

v1Router.post(
  '/geo/optimize-route',
  authenticate,
  authorizeRoles('DELIVERY_PARTNER', 'NGO_PARTNER', 'ADMIN'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const input = parseBody(
        z.object({
          start: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }),
          profile: z.enum(['driving', 'walking', 'cycling']).default('driving'),
          stops: z
            .array(
              z.object({
                id: z.string(),
                label: z.string(),
                lat: z.number().min(-90).max(90),
                lng: z.number().min(-180).max(180),
                safeDeadline: z.string().optional(),
                pickupDeadline: z.string().optional(),
              })
            )
            .max(11),
        }),
        req.body
      );
      const optimized = await optimizeDeliveryStops(input.start, input.stops, input.profile);
      return sendOk(req, res, { optimized });
    } catch (err) {
      next(err);
    }
  }
);

v1Router.get('/geo/isochrone/:restaurantId', async (req: AuthenticatedRequest, res, next) => {
  try {
    const rest = dbStore.getState().restaurants[String(req.params.restaurantId)];
    if (!rest) return next(new AppError(404, 'RESTAURANT_NOT_FOUND', 'Restaurant not found'));
    const maxMins = rest.deliveryConfig?.maxDeliveryMinutes || 30;
    const contours = [Math.max(10, Math.round(maxMins * 0.5)), maxMins];
    const isochrone = await getIsochronePolygon(rest.location, contours, 'driving');
    return sendOk(req, res, {
      restaurantId: rest.id,
      deliveryConfig: rest.deliveryConfig || {
        maxDeliveryDistanceKm: 12,
        maxDeliveryMinutes: 30,
        supportedAreas: [rest.location.area],
        deliveryEnabled: true,
        pickupEnabled: true,
      },
      isochrone,
    });
  } catch (err) {
    next(err);
  }
});

v1Router.get(
  '/geo/usage',
  authenticate,
  authorizeRoles('ADMIN'),
  (req: AuthenticatedRequest, res) => {
    return sendOk(req, res, { usage: getMapboxUsageStats() });
  }
);

v1Router.patch(
  '/restaurants/:id/location',
  authenticate,
  authorizeRoles('RESTAURANT_PARTNER', 'ADMIN'),
  (req: AuthenticatedRequest, res, next) => {
    try {
      const input = parseBody(
        z.object({
          lat: z.number().min(-90).max(90),
          lng: z.number().min(-180).max(180),
          addressLine: z.string().min(4),
          area: z.string().min(2),
          city: z.string().optional(),
          pincode: z.string().optional(),
          formattedAddress: z.string().optional(),
          pickupInstructions: z.string().optional(),
          deliveryConfig: z
            .object({
              maxDeliveryDistanceKm: z.number().positive().max(30).optional(),
              maxDeliveryMinutes: z.number().int().positive().max(90).optional(),
              supportedAreas: z.array(z.string()).optional(),
              deliveryEnabled: z.boolean().optional(),
              pickupEnabled: z.boolean().optional(),
            })
            .optional(),
        }),
        req.body
      );
      const restaurant = updateRestaurantLocationAndCoverage(
        String(req.params.id),
        req.user!,
        input
      );
      return sendOk(req, res, { restaurant });
    } catch (err) {
      next(err);
    }
  }
);

v1Router.get(
  '/restaurants/:id/nearby-insights',
  authenticate,
  authorizeRoles('RESTAURANT_PARTNER', 'ADMIN'),
  (req: AuthenticatedRequest, res, next) => {
    try {
      const insights = getRestaurantNearbyInsights(String(req.params.id), req.user!);
      return sendOk(req, res, insights);
    } catch (err) {
      next(err);
    }
  }
);

v1Router.get(
  '/ngo/nearby-donations',
  authenticate,
  authorizeRoles('NGO_PARTNER', 'ADMIN'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const data = await discoverNearbyDonationsForNgo(req.user!, {
        maxDistanceKm: req.query.maxDistanceKm ? Number(req.query.maxDistanceKm) : 20,
        minQuantity: req.query.minQuantity ? Number(req.query.minQuantity) : 1,
        maxSafeMinutesLeft: req.query.maxSafeMinutesLeft
          ? Number(req.query.maxSafeMinutesLeft)
          : undefined,
      });
      return sendOk(req, res, data);
    } catch (err) {
      next(err);
    }
  }
);

v1Router.get(
  '/admin/geo-analytics',
  authenticate,
  authorizeRoles('ADMIN'),
  (req: AuthenticatedRequest, res) => {
    const analytics = getAdminGeoAnalytics({
      city: req.query.city ? String(req.query.city) : undefined,
      category: req.query.category ? String(req.query.category) : undefined,
      activityStatus: req.query.activityStatus ? String(req.query.activityStatus) : undefined,
    });
    return sendOk(req, res, analytics);
  }
);
