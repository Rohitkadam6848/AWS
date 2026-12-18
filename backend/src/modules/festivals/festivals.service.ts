import { dbStore } from '../../db/localStore.js';
import { AppError, generateId, nowIso } from '../../shared/utils.js';
import { FestivalEvent, User } from '../../types/domain.js';

export function createFestivalEvent(
  actor: User,
  input: {
    name: string;
    category: FestivalEvent['category'];
    description: string;
    eventDate: string;
    area: string;
    addressLine: string;
    catererName: string;
    expectedGuestCount: number;
    preparedFoodMeals: number;
    collectionPoint: string;
    imageUrl?: string;
  }
) {
  if (actor.verificationStatus !== 'APPROVED' && actor.role !== 'ADMIN') {
    throw new AppError(403, 'PARTNER_NOT_VERIFIED', 'Festival organizer must be verified by Admin');
  }

  return dbStore.runTransaction((draft) => {
    const id = generateId('fest');
    const now = nowIso();
    const expectedConsumption = Math.round(input.expectedGuestCount * 0.85);
    const surplusCalculated = Math.max(0, input.preparedFoodMeals - expectedConsumption);

    const festival: FestivalEvent = {
      id,
      organizerId: actor.id,
      name: input.name,
      category: input.category,
      description: input.description,
      eventDate: input.eventDate,
      location: {
        area: input.area,
        city: 'Pune',
        addressLine: input.addressLine,
        lat: 18.5362,
        lng: 73.894,
      },
      catererName: input.catererName,
      expectedGuestCount: input.expectedGuestCount,
      actualGuestCount: input.expectedGuestCount,
      preparedFoodMeals: input.preparedFoodMeals,
      expectedConsumptionMeals: expectedConsumption,
      actualConsumptionMeals: expectedConsumption,
      surplusCalculatedMeals: surplusCalculated,
      collectionPoint: input.collectionPoint,
      imageUrl:
        input.imageUrl ||
        'https://images.unsplash.com/photo-1543589077-47d81606c1bf?w=900',
      verificationStatus: 'APPROVED',
      status: 'LIVE',
      createdAt: now,
      updatedAt: now,
    };

    draft.festivals[id] = festival;
    return festival;
  });
}

export function getFestivalLeaderboard() {
  const state = dbStore.getState();
  const byFestival: Record<string, { festival: FestivalEvent; mealsRescued: number; mealsDonated: number; mealsSold: number }> = {};

  for (const fest of Object.values(state.festivals)) {
    byFestival[fest.id] = { festival: fest, mealsRescued: 0, mealsDonated: 0, mealsSold: 0 };
  }

  for (const rec of Object.values(state.impactRecords)) {
    if (rec.festivalId && byFestival[rec.festivalId]) {
      byFestival[rec.festivalId].mealsRescued += rec.mealsRescued;
      if (rec.channel === 'DONATED') byFestival[rec.festivalId].mealsDonated += rec.mealsRescued;
      if (rec.channel === 'SOLD') byFestival[rec.festivalId].mealsSold += rec.mealsRescued;
    }
  }

  return Object.values(byFestival).sort((a, b) => b.mealsRescued - a.mealsRescued);
}
