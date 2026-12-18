import React, { useEffect, useState } from 'react';
import { Award, Calendar, MapPin, Sparkles } from 'lucide-react';
import { useSelector } from 'react-redux';
import { FoodCard } from '../components/FoodCard';
import { FestivalFoodMap, FestivalGeoItem } from '../components/map';
import { EmptyState, LoadingSkeleton } from '../components/ui';
import { apiRequest } from '../services/api';
import { fetchFestivalGeo } from '../services/geospatialService';
import { RootState } from '../store/store';
import { FestivalEvent, FoodListingView } from '../types/api';

const FESTIVAL_CATEGORIES = [
  { id: '', label: 'All Events' },
  { id: 'CHRISTMAS', label: 'Christmas' },
  { id: 'NEW_YEAR', label: 'New Year' },
  { id: 'WEDDING', label: 'Weddings' },
  { id: 'DIWALI', label: 'Diwali' },
  { id: 'GANESH_UTSAV', label: 'Ganesh Utsav' },
  { id: 'CORPORATE', label: 'Corporate' },
];

export const FestivalsPage: React.FC = () => {
  const { activeLocation } = useSelector((s: RootState) => s.auth);
  const [category, setCategory] = useState('');
  const [festivals, setFestivals] = useState<FestivalEvent[]>([]);
  const [geoItems, setGeoItems] = useState<FestivalGeoItem[]>([]);
  const [listings, setListings] = useState<FoodListingView[]>([]);
  const [leaderboard, setLeaderboard] = useState<
    { festival: FestivalEvent; mealsRescued: number; mealsSold: number; mealsDonated: number }[]
  >([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      apiRequest<{ festivals: FestivalEvent[] }>('/festivals'),
      fetchFestivalGeo(category || undefined, activeLocation.lat, activeLocation.lng),
      apiRequest<{ listings: FoodListingView[] }>('/listings?listingType=FESTIVAL_SURPLUS'),
      apiRequest<{ leaderboard: typeof leaderboard }>('/festivals/leaderboard'),
    ])
      .then(([f, geo, l, lb]) => {
        setFestivals(f.festivals ?? []);
        setGeoItems(geo.festivals ?? []);
        setListings(l.listings ?? []);
        setLeaderboard(lb.leaderboard ?? []);
      })
      .finally(() => setLoading(false));
  }, [category, activeLocation.lat, activeLocation.lng]);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8">
      <div className="rounded-3xl bg-[#1C1C1C] p-8 text-white shadow-elevated">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#E23744] px-3 py-1 text-xs font-bold">
          <Sparkles className="h-3.5 w-3.5" /> Celebrate More, Waste Less
        </div>
        <h1 className="mt-3 font-display text-3xl font-extrabold">
          Christmas, New Year &amp; Wedding Surplus Redistribution
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-white/80">
          Discover verified festival and banquet surplus food across Pune on our interactive Mapbox
          event map with bulk pickup bays and food-safe collection deadlines.
        </p>

        <div className="mt-5 flex flex-wrap gap-2">
          {FESTIVAL_CATEGORIES.map((c) => (
            <button
              key={c.id || 'ALL'}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                category === c.id
                  ? 'bg-[#E23744] text-white'
                  : 'bg-white/10 text-white/85 hover:bg-white/20'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Geographical Festival Discovery Map */}
      {geoItems.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold text-[#1C1C1C]">
            Festival &amp; Event Food Map
          </h2>
          <FestivalFoodMap
            center={{ lat: activeLocation.lat, lng: activeLocation.lng }}
            items={geoItems}
          />
        </section>
      )}

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold text-[#1C1C1C]">
          Active Festival Surplus Meals
        </h2>
        {loading ? (
          <LoadingSkeleton count={3} variant="card" />
        ) : listings.length === 0 ? (
          <EmptyState title="No active festival surplus listings at this moment" />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((item) => (
              <FoodCard key={item.id} listing={item} />
            ))}
          </div>
        )}
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-6 shadow-card">
          <h3 className="font-display text-lg font-bold text-[#1C1C1C]">
            Registered Pune Festivals &amp; Events
          </h3>
          {festivals.map((fest) => (
            <div key={fest.id} className="rounded-xl border border-[#E8E8E8] p-4">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-[#FFF0F1] px-2.5 py-0.5 text-[11px] font-bold text-[#E23744]">
                  {fest.category}
                </span>
                <span className="text-xs font-semibold text-[#24963F]">{fest.status}</span>
              </div>
              <h4 className="mt-2 font-display text-base font-bold text-[#1C1C1C]">{fest.name}</h4>
              <p className="mt-1 text-xs text-[#696969]">{fest.description}</p>
              <div className="mt-3 flex flex-wrap gap-3 text-xs text-[#696969]">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#E23744]" /> {fest.location.area}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" /> Guests: {fest.actualGuestCount}/
                  {fest.expectedGuestCount}
                </span>
                <span className="font-semibold text-[#24963F]">
                  Surplus Pool: {fest.surplusCalculatedMeals} meals
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-6 shadow-card">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
            <Award className="h-5 w-5 text-[#E23744]" /> Festival Rescue Leaderboard
          </h3>
          {leaderboard.map((row, idx) => (
            <div
              key={row.festival.id}
              className="flex items-center justify-between rounded-xl border border-[#E8E8E8] p-4"
            >
              <div>
                <div className="text-xs font-bold text-[#E23744]">#{idx + 1}</div>
                <div className="font-semibold text-[#1C1C1C]">{row.festival.name}</div>
                <div className="text-xs text-[#696969]">
                  Sold: {row.mealsSold} • Donated to NGOs: {row.mealsDonated}
                </div>
              </div>
              <div className="text-right">
                <div className="font-display text-xl font-extrabold text-[#24963F]">
                  {row.mealsRescued}
                </div>
                <div className="text-[10px] font-semibold uppercase text-[#696969]">
                  meals rescued
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
