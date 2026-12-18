import { config } from '../../config/env.js';
import { haversineDistanceKm, minutesBetween } from '../../shared/utils.js';
import { FoodBatch, FoodListing, GeoLocation } from '../../types/domain.js';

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

/**
 * Deadline-Aware Delivery & Takeaway Optimization Engine.
 * Evaluates prep, packaging, driver arrival, Pune traffic travel time, and safety buffer
 * against safeConsumptionDeadline & latestPickupTime.
 * Does NOT present algorithmic feasibility as proof of food safety.
 */
export function evaluateFulfillmentFeasibility(
  listing: FoodListing,
  batch: FoodBatch | undefined,
  customerLocation?: GeoLocation,
  now: Date = new Date()
): FeasibilityResult {
  const nowStr = now.toISOString();
  const reasons: string[] = [];

  if (listing.status === 'RECALLED' || batch?.status === 'RECALLED') {
    return {
      deliveryEligible: false,
      takeawayEligible: false,
      recommendedFulfillment: 'BLOCKED',
      distanceKm: 0,
      estimatedDeliveryMinutes: 0,
      estimatedTakeawayReadyMinutes: 0,
      remainingSafeMinutes: 0,
      reasons: ['Batch or listing has been recalled for food safety reasons.'],
    };
  }

  if (batch && !batch.isUnservedOnly) {
    return {
      deliveryEligible: false,
      takeawayEligible: false,
      recommendedFulfillment: 'BLOCKED',
      distanceKm: 0,
      estimatedDeliveryMinutes: 0,
      estimatedTakeawayReadyMinutes: 0,
      remainingSafeMinutes: 0,
      reasons: ['Previously served food is strictly prohibited.'],
    };
  }

  const remainingSafeMinutes = minutesBetween(nowStr, listing.safeConsumptionDeadline);
  const remainingPickupMinutes = minutesBetween(nowStr, listing.latestPickupTime);

  if (remainingSafeMinutes <= 0 || remainingPickupMinutes <= 0 || listing.status === 'EXPIRED') {
    return {
      deliveryEligible: false,
      takeawayEligible: false,
      recommendedFulfillment: 'BLOCKED',
      distanceKm: 0,
      estimatedDeliveryMinutes: 0,
      estimatedTakeawayReadyMinutes: 0,
      remainingSafeMinutes: Math.max(0, Math.round(remainingSafeMinutes)),
      reasons: ['Food safety consumption deadline or latest pickup time has passed.'],
    };
  }

  if (listing.availableQuantity <= 0 || listing.status === 'SOLD_OUT') {
    return {
      deliveryEligible: false,
      takeawayEligible: false,
      recommendedFulfillment: 'BLOCKED',
      distanceKm: 0,
      estimatedDeliveryMinutes: 0,
      estimatedTakeawayReadyMinutes: 0,
      remainingSafeMinutes: Math.round(remainingSafeMinutes),
      reasons: ['Listing is currently sold out.'],
    };
  }

  const readyMinutes = listing.prepMinutes + listing.packagingMinutes;
  const takeawayFeasible =
    listing.takeawayEligible &&
    readyMinutes + 5 <= remainingPickupMinutes &&
    readyMinutes + 5 <= remainingSafeMinutes;

  if (!takeawayFeasible && listing.takeawayEligible) {
    reasons.push('Takeaway window too short before latest pickup or safety deadline.');
  }

  const distanceKm = customerLocation
    ? haversineDistanceKm(
        listing.location.lat,
        listing.location.lng,
        customerLocation.lat,
        customerLocation.lng
      )
    : 3.5;

  const travelMinutes = Math.ceil(
    (distanceKm / config.delivery.avgSpeedKmh) * 60 * config.delivery.trafficUncertaintyFactor
  );
  const estimatedDeliveryMinutes =
    readyMinutes + config.delivery.driverArrivalMinutes + travelMinutes;

  const totalRequiredDeliveryMinutes =
    estimatedDeliveryMinutes + config.delivery.defaultSafetyBufferMinutes;

  let deliveryFeasible = false;
  if (!listing.deliveryEligible) {
    reasons.push('Seller marked this listing as Takeaway-only.');
  } else if (distanceKm > 18) {
    reasons.push(`Distance (${distanceKm} km) exceeds maximum 18 km surplus delivery radius.`);
  } else if (totalRequiredDeliveryMinutes > remainingSafeMinutes) {
    reasons.push(
      `Estimated delivery + safety buffer (${totalRequiredDeliveryMinutes}m) exceeds remaining safe window (${Math.round(remainingSafeMinutes)}m).`
    );
  } else {
    deliveryFeasible = true;
  }

  let recommendedFulfillment: 'DELIVERY' | 'TAKEAWAY' | 'BLOCKED' = 'BLOCKED';
  if (deliveryFeasible) {
    recommendedFulfillment = 'DELIVERY';
    reasons.push('Both delivery and safety buffer fit within the declared safe deadline.');
  } else if (takeawayFeasible) {
    recommendedFulfillment = 'TAKEAWAY';
    reasons.push('Delivery infeasible in remaining window; Takeaway remains eligible.');
  }

  return {
    deliveryEligible: deliveryFeasible,
    takeawayEligible: takeawayFeasible,
    recommendedFulfillment,
    distanceKm,
    estimatedDeliveryMinutes,
    estimatedTakeawayReadyMinutes: readyMinutes,
    remainingSafeMinutes: Math.round(remainingSafeMinutes),
    reasons,
  };
}
