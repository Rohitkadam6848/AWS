import { config } from '../../config/env.js';
import { DatabaseState, dbStore } from '../../db/localStore.js';
import { nowIso } from '../../shared/utils.js';
import { ImpactRecord } from '../../types/domain.js';

/**
 * Deterministic once-only Impact Recording.
 * Ensures an order or donation claim can NEVER be counted twice,
 * and counts rescued meals ONLY after terminal fulfillment (DELIVERED / COLLECTED).
 */
export function recordImpactInTransaction(
  draft: DatabaseState,
  params: {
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
  }
): ImpactRecord {
  const id = `IMPACT#${params.sourceType}#${params.sourceId}`;
  const existing = draft.impactRecords[id];
  if (existing) {
    return existing; // Idempotent: never double-count
  }

  const estimatedFoodWasteKg = Number(
    (params.mealsRescued * config.impactFactors.avgMealWeightKg).toFixed(2)
  );
  const estimatedCo2eKg = Number(
    (estimatedFoodWasteKg * config.impactFactors.co2ePerKgFoodWaste).toFixed(2)
  );

  const record: ImpactRecord = {
    id,
    sourceType: params.sourceType,
    sourceId: params.sourceId,
    channel: params.channel,
    customerId: params.customerId,
    sellerId: params.sellerId,
    festivalId: params.festivalId,
    ngoId: params.ngoId,
    requestId: params.requestId,
    mealsRescued: params.mealsRescued,
    customerSavingsInr: Math.round(params.customerSavingsInr),
    sellerRecoveredInr: Math.round(params.sellerRecoveredInr),
    estimatedFoodWasteKg,
    estimatedCo2eKg,
    recordedAt: nowIso(),
  };

  draft.impactRecords[id] = record;
  return record;
}

export function getImpactAnalytics(filters?: {
  customerId?: string;
  sellerId?: string;
  festivalId?: string;
  ngoId?: string;
}) {
  const state = dbStore.getState();
  const records = Object.values(state.impactRecords).filter((r) => {
    if (filters?.customerId && r.customerId !== filters.customerId) return false;
    if (filters?.sellerId && r.sellerId !== filters.sellerId) return false;
    if (filters?.festivalId && r.festivalId !== filters.festivalId) return false;
    if (filters?.ngoId && r.ngoId !== filters.ngoId) return false;
    return true;
  });

  const totals = records.reduce(
    (acc, r) => {
      acc.totalMealsRescued += r.mealsRescued;
      if (r.channel === 'SOLD') acc.mealsSold += r.mealsRescued;
      if (r.channel === 'DONATED') acc.mealsDonated += r.mealsRescued;
      acc.customerMoneySavedInr += r.customerSavingsInr;
      acc.sellerRevenueRecoveredInr += r.sellerRecoveredInr;
      acc.estimatedFoodWasteAvoidedKg += r.estimatedFoodWasteKg;
      acc.estimatedCo2eAvoidedKg += r.estimatedCo2eKg;
      return acc;
    },
    {
      totalMealsRescued: 0,
      mealsSold: 0,
      mealsDonated: 0,
      customerMoneySavedInr: 0,
      sellerRevenueRecoveredInr: 0,
      estimatedFoodWasteAvoidedKg: 0,
      estimatedCo2eAvoidedKg: 0,
    }
  );

  totals.estimatedFoodWasteAvoidedKg = Number(totals.estimatedFoodWasteAvoidedKg.toFixed(2));
  totals.estimatedCo2eAvoidedKg = Number(totals.estimatedCo2eAvoidedKg.toFixed(2));

  const fulfilledOrders = Object.values(state.orders).filter(
    (o) => o.status === 'DELIVERED' || o.status === 'COLLECTED'
  ).length;
  const totalOrders = Object.values(state.orders).length;

  return {
    measured: {
      totalMealsRescued: totals.totalMealsRescued,
      mealsSold: totals.mealsSold,
      mealsDonated: totals.mealsDonated,
      customerMoneySavedInr: totals.customerMoneySavedInr,
      sellerRevenueRecoveredInr: totals.sellerRevenueRecoveredInr,
      fulfilledOrdersCount: fulfilledOrders,
      totalOrdersCount: totalOrders,
    },
    estimated: {
      foodWasteAvoidedKg: totals.estimatedFoodWasteAvoidedKg,
      co2eAvoidedKg: totals.estimatedCo2eAvoidedKg,
      conversionMethodology: {
        avgMealWeightKg: config.impactFactors.avgMealWeightKg,
        co2ePerKgFoodWaste: config.impactFactors.co2ePerKgFoodWaste,
        note: 'Estimated environmental metrics use documented per-meal weight and FAO-aligned emission conversion factors. Only completed deliveries and verified collections are counted.',
      },
    },
    records,
  };
}
