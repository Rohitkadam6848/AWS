import { config } from '../../config/env.js';
import { dbStore } from '../../db/localStore.js';
import { createAndPushNotification, emitToRoom } from '../../realtime/eventBus.js';
import { AppError, generateId, haversineDistanceKm, minutesBetween, nowIso } from '../../shared/utils.js';
import { DeliveryJob, DeliveryLocationRecord, GeoLocation, User } from '../../types/domain.js';

export interface LocationUpdateInput {
  latitude: number;
  longitude: number;
  accuracy: number;
  heading?: number;
  speed?: number;
  timestamp?: string;
}

const ROAD_DETOUR_FACTOR = 1.28; // Clearly modeled Pune road detour vs straight-line distance

export function buildSimulatedRoadRoute(from: { lat: number; lng: number }, to: { lat: number; lng: number }) {
  const points: [number, number][] = [];
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Slight realistic arterial curve offset for intermediate road points
    const curve = Math.sin(t * Math.PI) * 0.0022;
    const lat = Number((from.lat + (to.lat - from.lat) * t + curve).toFixed(6));
    const lng = Number((from.lng + (to.lng - from.lng) * t - curve * 0.7).toFixed(6));
    points.push([lat, lng]);
  }
  return points;
}

export function assertDeliveryTrackingAccess(job: DeliveryJob, orderCustomerId: string, sellerOwnerId: string, user: User) {
  const isCustomer = orderCustomerId === user.id;
  const isAssignedPartner = job.partnerId === user.id;
  const isSeller = sellerOwnerId === user.id;
  const isAdmin = user.role === 'ADMIN';
  if (!isCustomer && !isAssignedPartner && !isSeller && !isAdmin) {
    throw new AppError(403, 'TRACKING_FORBIDDEN', 'You are not authorized to access this delivery tracking');
  }
}

export function recordDeliveryLocation(deliveryId: string, actor: User, input: LocationUpdateInput) {
  if (
    Number.isNaN(input.latitude) ||
    Number.isNaN(input.longitude) ||
    input.latitude < -90 ||
    input.latitude > 90 ||
    input.longitude < -180 ||
    input.longitude > 180
  ) {
    throw new AppError(400, 'INVALID_COORDINATES', 'Latitude or longitude out of valid GPS range');
  }

  return dbStore.runTransaction((draft) => {
    const job = draft.deliveries[deliveryId];
    if (!job) throw new AppError(404, 'DELIVERY_NOT_FOUND', 'Delivery job not found');

    if (job.partnerId !== actor.id && actor.role !== 'ADMIN') {
      throw new AppError(403, 'FORBIDDEN', 'Only the currently assigned delivery partner can share GPS location');
    }

    if (!['ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY'].includes(job.status)) {
      throw new AppError(
        409,
        'TRACKING_INACTIVE',
        `GPS sharing is disabled because delivery status is ${job.status}`
      );
    }

    const now = nowIso();
    const updateTs = input.timestamp || now;
    if (job.latestLocation && job.latestLocation.timestamp === updateTs) {
      return { location: job.latestLocation, deduplicated: true, job };
    }

    const targetLoc: GeoLocation =
      job.status === 'ASSIGNED' ? job.pickupLocation : job.dropLocation;

    const straightKm = haversineDistanceKm(
      input.latitude,
      input.longitude,
      targetLoc.lat,
      targetLoc.lng
    );
    const remainingRoadKm = Number((straightKm * ROAD_DETOUR_FACTOR).toFixed(2));
    const speedKmh = input.speed && input.speed > 3 ? input.speed : config.delivery.avgSpeedKmh;
    const travelToTargetMins = Math.max(2, Math.ceil((remainingRoadKm / speedKmh) * 60));

    let totalRemainingMins = travelToTargetMins;
    if (job.status === 'ASSIGNED') {
      const leg2Km =
        haversineDistanceKm(
          job.pickupLocation.lat,
          job.pickupLocation.lng,
          job.dropLocation.lat,
          job.dropLocation.lng
        ) * ROAD_DETOUR_FACTOR;
      totalRemainingMins += Math.ceil((leg2Km / config.delivery.avgSpeedKmh) * 60) + 5;
    }

    const record: DeliveryLocationRecord = {
      id: generateId('loc'),
      deliveryId: job.id,
      orderId: job.orderId,
      deliveryPartnerId: actor.id,
      latitude: input.latitude,
      longitude: input.longitude,
      accuracy: input.accuracy,
      heading: input.heading,
      speed: input.speed,
      timestamp: updateTs,
    };

    const trail = draft.deliveryLocations[job.id] || (draft.deliveryLocations[job.id] = []);
    trail.push(record);
    if (trail.length > 100) trail.shift();

    job.latestLocation = record;
    job.remainingDistanceKm = remainingRoadKm;
    job.estimatedMinutes = totalRemainingMins;
    job.updatedAt = now;

    if (draft.deliveryPartners[actor.id]) {
      draft.deliveryPartners[actor.id].currentLocation = {
        lat: input.latitude,
        lng: input.longitude,
        area: targetLoc.area,
      };
      draft.deliveryPartners[actor.id].updatedAt = now;
    }

    // Continuous Deadline-Aware Delivery Safety Monitoring
    const etaIso = new Date(Date.now() + totalRemainingMins * 60000).toISOString();
    const remainingSafeMins = minutesBetween(now, job.safeDeadline);
    if (totalRemainingMins + config.delivery.defaultSafetyBufferMinutes > remainingSafeMins) {
      if (!job.safetyDelayAlert) {
        const alertReason = `Estimated arrival (${totalRemainingMins}m + ${config.delivery.defaultSafetyBufferMinutes}m safety buffer) risks exceeding declared safe deadline (${Math.max(0, Math.round(remainingSafeMins))}m left).`;
        job.safetyDelayAlert = {
          triggeredAt: now,
          estimatedArrivalIso: etaIso,
          safeDeadlineIso: job.safeDeadline,
          reason: alertReason,
          resolved: false,
        };

        createAndPushNotification(draft, {
          userId: job.customerId,
          type: 'DELIVERY',
          title: `Safety Delay Alert for Order #${job.orderId}`,
          message: `${alertReason} FeastSave Operations & Support have been alerted.`,
          metadata: { orderId: job.orderId, deliveryId: job.id },
        });

        if (job.partnerId) {
          createAndPushNotification(draft, {
            userId: job.partnerId,
            type: 'DELIVERY',
            title: `Deadline Warning on ${job.orderId}`,
            message: 'Delivery risks exceeding food safety deadline. Please do not hand over unsafe food; contact support.',
            metadata: { orderId: job.orderId, deliveryId: job.id },
          });
        }

        // Create operational support ticket for delay safety alert
        const ticketId = generateId('tkt');
        const order = draft.orders[job.orderId];
        draft.supportTickets[ticketId] = {
          id: ticketId,
          orderId: job.orderId,
          customerId: job.customerId,
          customerName: job.customerName,
          sellerId: job.sellerId,
          restaurantId: job.sellerId,
          sellerName: job.sellerName,
          complaintCategory: 'LATE_DELIVERY',
          priority: 'HIGH',
          description: `Automated Deadline-Aware Safety Alert: ${alertReason}`,
          affectedItems: order ? order.items.map((i) => i.title) : [],
          evidenceIds: [],
          aiSummary: 'Automatically flagged by live GPS safety monitor; food safety deadline never extended.',
          status: 'ESCALATED',
          history: [
            { status: 'ESCALATED', timestamp: now, actorId: 'SYSTEM_SAFETY_MONITOR', note: alertReason },
          ],
          createdAt: now,
          updatedAt: now,
        };
      }
    }

    emitToRoom(`order:${job.orderId}`, 'delivery:location:received', {
      deliveryId: job.id,
      orderId: job.orderId,
      location: record,
      remainingDistanceKm: job.remainingDistanceKm,
      estimatedMinutes: job.estimatedMinutes,
      safetyDelayAlert: job.safetyDelayAlert || null,
    });

    return { location: record, deduplicated: false, job };
  });
}

export function getOrderTrackingSnapshot(orderId: string, actor: User) {
  const state = dbStore.getState();
  const order = state.orders[orderId];
  const offer = !order ? state.donationOffers[orderId] : undefined;

  if (!order && !offer) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order or donation not found');

  const deliveryId = order ? order.deliveryId : offer?.deliveryId;
  const job = deliveryId ? state.deliveries[deliveryId] : undefined;
  const ownerCustomerId = order ? order.customerId : offer!.ngoOwnerId;
  const ownerSellerId = order ? order.sellerOwnerId : offer!.sellerOwnerId;
  const currentStatus = order ? order.status : offer!.status;

  if (
    actor.role !== 'ADMIN' &&
    ownerCustomerId !== actor.id &&
    ownerSellerId !== actor.id &&
    job?.partnerId !== actor.id
  ) {
    throw new AppError(403, 'TRACKING_FORBIDDEN', 'Not authorized to track this delivery');
  }

  const isCompletedOrCancelled = ['DELIVERED', 'COLLECTED', 'CANCELLED', 'REFUNDED', 'EXPIRED'].includes(
    currentStatus
  );

  const partnerProfile = job?.partnerId ? state.deliveryPartners[job.partnerId] : undefined;
  const conversation = Object.values(state.conversations).find(
    (c) => c.orderId === orderId && c.status !== 'REVOKED'
  );

  // Security rule: never expose live partner location outside active assigned deliveries
  const exposedLatestLocation =
    job && !isCompletedOrCancelled && job.partnerId ? job.latestLocation || null : null;

  const isGpsStale =
    exposedLatestLocation !== null &&
    Date.now() - new Date(exposedLatestLocation.timestamp).getTime() > 60000;

  const routeCoordinates =
    job && !isCompletedOrCancelled
      ? buildSimulatedRoadRoute(
          exposedLatestLocation
            ? { lat: exposedLatestLocation.latitude, lng: exposedLatestLocation.longitude }
            : job.pickupLocation,
          job.dropLocation
        )
      : job
        ? buildSimulatedRoadRoute(job.pickupLocation, job.dropLocation)
        : [];

  return {
    order: order || {
      id: offer!.id,
      customerId: offer!.ngoOwnerId,
      customerName: offer!.ngoName,
      sellerId: offer!.sellerId,
      sellerName: offer!.sellerName,
      orderType: 'DONATION_OFFER',
      fulfillmentType: 'DELIVERY',
      items: [
        {
          itemId: offer!.id,
          title: offer!.foodDescription,
          quantity: offer!.acceptedQuantity,
          unitOriginalPrice: 0,
          unitLockedPrice: 0,
          dietaryType: offer!.dietaryType,
        },
      ],
      totalAmount: 0,
      status: offer!.status,
      paymentMethod: 'DONATION',
      paymentStatus: 'PAID',
      statusHistory: [{ status: offer!.status, timestamp: offer!.updatedAt }],
      createdAt: offer!.createdAt,
    },
    delivery: job
      ? {
          id: job.id,
          status: job.status,
          pickupLocation: job.pickupLocation,
          dropLocation: job.dropLocation,
          estimatedMinutes: job.estimatedMinutes,
          distanceKm: job.distanceKm,
          remainingDistanceKm: job.remainingDistanceKm ?? job.distanceKm,
          safeDeadline: job.safeDeadline,
          deliveryOtp: ownerCustomerId === actor.id || actor.role === 'ADMIN' ? job.deliveryOtp : undefined,
          pickupOtp: job.partnerId === actor.id || ownerSellerId === actor.id || actor.role === 'ADMIN' ? job.pickupOtp : undefined,
          latestLocation: exposedLatestLocation,
          isGpsStale,
          safetyDelayAlert: job.safetyDelayAlert || null,
        }
      : null,
    deliveryPartner: partnerProfile && job?.partnerId
      ? {
          id: partnerProfile.userId,
          name: partnerProfile.name,
          vehicleType: partnerProfile.vehicleType,
          vehicleNumber: partnerProfile.vehicleNumber,
          rating: partnerProfile.rating,
          isOnline: !isCompletedOrCancelled && partnerProfile.isOnline,
        }
      : null,
    route: {
      provider: config.locationService.routeCalculatorName ? 'aws-location-service' : 'simulated-pune-road-route',
      isSimulated: !config.locationService.routeCalculatorName,
      coordinates: routeCoordinates,
    },
    conversationId: conversation?.id || null,
  };
}
