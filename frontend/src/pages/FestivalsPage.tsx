import React, { useEffect, useState } from 'react';
import { FiAward, FiCalendar, FiMapPin } from 'react-icons/fi';
import { LuSparkles } from 'react-icons/lu';
import { ListingCard } from '../components/ListingCard';
import { apiRequest } from '../services/api';
import { FestivalEvent, FoodListingView } from '../types/api';

export const FestivalsPage: React.FC = () => {
  const [festivals, setFestivals] = useState<FestivalEvent[]>([]);
  const [listings, setListings] = useState<FoodListingView[]>([]);
  const [leaderboard, setLeaderboard] = useState<
    { festival: FestivalEvent; mealsRescued: number; mealsSold: number; mealsDonated: number }[]
  >([]);

  useEffect(() => {
    Promise.all([
      apiRequest<{ festivals: FestivalEvent[] }>('/festivals'),
      apiRequest<{ listings: FoodListingView[] }>('/listings?listingType=FESTIVAL_SURPLUS'),
      apiRequest<{ leaderboard: typeof leaderboard }>('/festivals/leaderboard'),
    ]).then(([f, l, lb]) => {
      setFestivals(f.festivals);
      setListings(l.listings);
      setLeaderboard(lb.leaderboard);
    });
  }, []);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-6">
      <div className="rounded-3xl bg-gradient-to-r from-primary-dark to-emerald-800 p-8 text-white shadow-lg">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
          <LuSparkles className="h-3.5 w-3.5 text-amber-300" /> Festival & Wedding Food Rescue
        </div>
        <h1 className="mt-3 font-display text-3xl font-extrabold">
          Christmas, New Year & Wedding Surplus Redistribution
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-emerald-50/90">
          Preventing large-scale event food waste with bulk surplus listings, dynamic discounts,
          dedicated pickup bays, and automated NGO Sell-to-Donate transfers.
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold text-ink">Active Festival Surplus Meals</h2>
        {listings.length === 0 ? (
          <div className="rounded-2xl bg-white p-6 text-sm text-ink/60">
            No active festival surplus listings at this moment.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((item) => (
              <ListingCard key={item.id} listing={item} />
            ))}
          </div>
        )}
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-emerald-950/10 bg-white p-6 shadow-sm">
          <h3 className="font-display text-lg font-bold">Registered Pune Festivals & Events</h3>
          {festivals.map((fest) => (
            <div key={fest.id} className="rounded-xl border border-emerald-950/10 p-4">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-[11px] font-bold text-secondary">
                  {fest.category}
                </span>
                <span className="text-xs font-semibold text-primary">{fest.status}</span>
              </div>
              <h4 className="mt-2 font-display text-base font-bold">{fest.name}</h4>
              <p className="mt-1 text-xs text-ink/70">{fest.description}</p>
              <div className="mt-3 flex flex-wrap gap-3 text-xs text-ink/65">
                <span className="inline-flex items-center gap-1">
                  <FiMapPin className="h-3.5 w-3.5" /> {fest.location.area}
                </span>
                <span className="inline-flex items-center gap-1">
                  <FiCalendar className="h-3.5 w-3.5" /> Guests: {fest.actualGuestCount}/{fest.expectedGuestCount}
                </span>
                <span>Surplus Pool: {fest.surplusCalculatedMeals} meals</span>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-3 rounded-2xl border border-emerald-950/10 bg-white p-6 shadow-sm">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold">
            <FiAward className="h-5 w-5 text-secondary" /> Festival Rescue Leaderboard
          </h3>
          {leaderboard.map((row, idx) => (
            <div
              key={row.festival.id}
              className="flex items-center justify-between rounded-xl border border-emerald-950/10 p-4"
            >
              <div>
                <div className="text-xs font-bold text-primary">#{idx + 1}</div>
                <div className="font-semibold">{row.festival.name}</div>
                <div className="text-xs text-ink/60">
                  Sold: {row.mealsSold} • Donated to NGOs: {row.mealsDonated}
                </div>
              </div>
              <div className="text-right">
                <div className="font-display text-xl font-extrabold text-primary-dark">
                  {row.mealsRescued}
                </div>
                <div className="text-[11px] text-ink/60">meals rescued</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
