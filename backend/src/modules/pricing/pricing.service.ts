import { FoodListing, PriceHistoryEntry } from '../../types/domain.js';
import { minutesBetween, nowIso } from '../../shared/utils.js';

export interface PricingEvaluation {
  originalPrice: number;
  calculatedPrice: number;
  discountPercent: number;
  reason: string;
  remainingMinutes: number;
  isFeasible: boolean;
  blockedReason?: string;
}

/**
 * Intelligent Rule-Based Dynamic Pricing Engine.
 * - Strictly respects seller minSellingPrice floor.
 * - Never produces negative or invalid prices.
 * - Never extends food safety deadlines.
 * - Blocks purchases when safe fulfillment is no longer feasible.
 */
export function evaluateDynamicPrice(
  listing: Pick<
    FoodListing,
    | 'originalPrice'
    | 'minSellingPrice'
    | 'maxDiscountPercent'
    | 'availableQuantity'
    | 'totalQuantity'
    | 'safeConsumptionDeadline'
    | 'latestPickupTime'
    | 'listingType'
    | 'prepMinutes'
    | 'packagingMinutes'
  >,
  demandScore = 0.5, // 0 = low demand, 1 = high demand
  now: Date = new Date()
): PricingEvaluation {
  const nowStr = now.toISOString();
  const remainingSafeMinutes = minutesBetween(nowStr, listing.safeConsumptionDeadline);
  const remainingPickupMinutes = minutesBetween(nowStr, listing.latestPickupTime);
  const effectiveRemainingMinutes = Math.min(remainingSafeMinutes, remainingPickupMinutes);

  const minFulfillmentMinutes = Math.max(5, listing.prepMinutes + listing.packagingMinutes);

  if (remainingSafeMinutes <= 0 || remainingPickupMinutes <= 0) {
    return {
      originalPrice: listing.originalPrice,
      calculatedPrice: listing.originalPrice,
      discountPercent: 0,
      reason: 'Listing has passed its safe consumption or pickup deadline.',
      remainingMinutes: Math.round(effectiveRemainingMinutes),
      isFeasible: false,
      blockedReason: 'EXPIRED_DEADLINE',
    };
  }

  if (effectiveRemainingMinutes < minFulfillmentMinutes) {
    return {
      originalPrice: listing.originalPrice,
      calculatedPrice: listing.originalPrice,
      discountPercent: 0,
      reason: 'Insufficient time remaining for safe preparation and pickup.',
      remainingMinutes: Math.round(effectiveRemainingMinutes),
      isFeasible: false,
      blockedReason: 'FULFILLMENT_INFEASIBLE',
    };
  }

  // Base time-decay discount schedule per specification
  let baseDiscount = 25;
  const reasons: string[] = [];

  if (effectiveRemainingMinutes > 240) {
    baseDiscount = 30;
    reasons.push('>4h remaining (30% base)');
  } else if (effectiveRemainingMinutes > 120) {
    baseDiscount = 40;
    reasons.push('2-4h remaining (40% base)');
  } else if (effectiveRemainingMinutes > 60) {
    baseDiscount = 50;
    reasons.push('1-2h remaining (50% base)');
  } else if (effectiveRemainingMinutes > 30) {
    baseDiscount = 60;
    reasons.push('30-60m remaining (60% base)');
  } else {
    baseDiscount = 75;
    reasons.push('<30m remaining (75% urgency base)');
  }

  // Surplus quantity ratio boost (+5% to +10% if high unsold quantity remains)
  const remainingRatio =
    listing.totalQuantity > 0 ? listing.availableQuantity / listing.totalQuantity : 0;
  if (remainingRatio >= 0.7 && listing.availableQuantity >= 10) {
    baseDiscount += 8;
    reasons.push('high surplus volume (+8%)');
  } else if (remainingRatio >= 0.4) {
    baseDiscount += 4;
    reasons.push('moderate surplus remaining (+4%)');
  }

  // Low customer demand boost
  if (demandScore < 0.35) {
    baseDiscount += 5;
    reasons.push('low demand boost (+5%)');
  }

  // Festival bulk adjustment
  if (listing.listingType === 'FESTIVAL_SURPLUS' && listing.availableQuantity >= 25) {
    baseDiscount += 5;
    reasons.push('festival bulk rescue (+5%)');
  }

  const maxAllowed = Math.min(80, listing.maxDiscountPercent || 80);
  const clampedDiscount = Math.max(0, Math.min(maxAllowed, baseDiscount));

  const rawDiscounted = Math.round(listing.originalPrice * (1 - clampedDiscount / 100));
  const safeMinPrice = Math.max(1, Math.min(listing.originalPrice, listing.minSellingPrice));
  const calculatedPrice = Math.max(safeMinPrice, rawDiscounted);

  const actualDiscountPercent = Math.round(
    ((listing.originalPrice - calculatedPrice) / Math.max(1, listing.originalPrice)) * 100
  );

  if (calculatedPrice === safeMinPrice && rawDiscounted < safeMinPrice) {
    reasons.push(`clamped to seller floor ₹${safeMinPrice}`);
  }

  return {
    originalPrice: listing.originalPrice,
    calculatedPrice,
    discountPercent: actualDiscountPercent,
    reason: reasons.join(', '),
    remainingMinutes: Math.round(effectiveRemainingMinutes),
    isFeasible: true,
  };
}

export function applyDynamicPricingToListing(
  listing: FoodListing,
  demandScore = 0.5,
  now: Date = new Date()
): { listing: FoodListing; evaluation: PricingEvaluation; changed: boolean } {
  const evaluation = evaluateDynamicPrice(listing, demandScore, now);
  if (!evaluation.isFeasible) {
    return { listing, evaluation, changed: false };
  }

  const changed = evaluation.calculatedPrice !== listing.currentPrice;
  if (changed) {
    const entry: PriceHistoryEntry = {
      timestamp: nowIso(),
      oldPrice: listing.currentPrice,
      newPrice: evaluation.calculatedPrice,
      discountPercent: evaluation.discountPercent,
      reason: evaluation.reason,
      remainingMinutes: evaluation.remainingMinutes,
      remainingQuantity: listing.availableQuantity,
    };
    listing.currentPrice = evaluation.calculatedPrice;
    listing.priceHistory.push(entry);
    listing.updatedAt = entry.timestamp;
  }

  return { listing, evaluation, changed };
}
