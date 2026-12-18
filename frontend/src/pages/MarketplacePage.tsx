import React, { useEffect, useState } from 'react';
import { Filter, Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { ListingCard } from '../components/ListingCard';
import { apiRequest } from '../services/api';
import { FoodListingView } from '../types/api';

export const MarketplacePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [dietaryType, setDietaryType] = useState('');
  const [listingType, setListingType] = useState('');
  const [fulfillment, setFulfillment] = useState('');
  const [sort, setSort] = useState('URGENCY');
  const [listings, setListings] = useState<FoodListingView[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const q = new URLSearchParams();
      if (search) q.set('search', search);
      if (dietaryType) q.set('dietaryType', dietaryType);
      if (listingType) q.set('listingType', listingType);
      if (fulfillment) q.set('fulfillment', fulfillment);
      if (sort) q.set('sort', sort);
      try {
        const res = await apiRequest<{ listings: FoodListingView[] }>(`/listings?${q.toString()}`);
        if (active) setListings(res.listings);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [search, dietaryType, listingType, fulfillment, sort]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-ink">
            Surplus Food Rescue Marketplace
          </h1>
          <p className="text-sm text-ink/65">
            Automatically excludes expired, recalled, or fulfillment-infeasible batches
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-emerald-950/10 bg-white p-4 shadow-sm md:grid-cols-5">
        <div className="relative md:col-span-2">
          <Search className="absolute left-3 top-3 h-4 w-4 text-ink/40" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search dish, restaurant, festival..."
            className="w-full rounded-xl border border-emerald-950/15 py-2 pl-9 pr-3 text-sm focus:border-primary focus:outline-none"
          />
        </div>
        <select
          value={listingType}
          onChange={(e) => setListingType(e.target.value)}
          className="rounded-xl border border-emerald-950/15 px-3 py-2 text-sm"
        >
          <option value="">All Rescue Types</option>
          <option value="SURPLUS">Surplus Meals</option>
          <option value="FESTIVAL_SURPLUS">Festival Surplus</option>
          <option value="SURPRISE_BOX">Surprise Boxes</option>
        </select>
        <select
          value={dietaryType}
          onChange={(e) => setDietaryType(e.target.value)}
          className="rounded-xl border border-emerald-950/15 px-3 py-2 text-sm"
        >
          <option value="">All Dietary</option>
          <option value="VEG">Veg</option>
          <option value="VEGAN">Vegan</option>
          <option value="NON_VEG">Non-Veg</option>
          <option value="JAIN">Jain</option>
        </select>
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 shrink-0 text-primary" />
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="w-full rounded-xl border border-emerald-950/15 px-3 py-2 text-sm"
          >
            <option value="URGENCY">Urgency (Soonest)</option>
            <option value="DISCOUNT">Highest Discount</option>
            <option value="PRICE_ASC">Lowest Price</option>
            <option value="DISTANCE">Closest</option>
          </select>
        </div>
      </div>

      <div className="flex gap-2">
        {['', 'DELIVERY', 'TAKEAWAY'].map((mode) => (
          <button
            key={mode || 'ALL'}
            type="button"
            onClick={() => setFulfillment(mode)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              fulfillment === mode
                ? 'bg-primary text-white'
                : 'border border-emerald-950/15 bg-white text-ink/75 hover:border-primary'
            }`}
          >
            {mode === '' ? 'All Fulfillment' : `${mode} Eligible`}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-72 animate-pulse rounded-2xl bg-emerald-950/5" />
          ))}
        </div>
      ) : listings.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 text-center text-sm text-ink/60">
          No eligible surplus listings match your current filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {listings.map((item) => (
            <ListingCard key={item.id} listing={item} />
          ))}
        </div>
      )}
    </div>
  );
};
