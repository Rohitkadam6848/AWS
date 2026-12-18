import React, { useEffect, useState } from 'react';
import { FiFilter, FiSearch, FiX } from 'react-icons/fi';
import { useDispatch, useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { FoodCard } from '../components/FoodCard';
import { apiRequest } from '../services/api';
import { addRecentSearch, RootState } from '../store/store';
import { FoodListingView } from '../types/api';

const POPULAR_SEARCHES = ['Christmas', 'Thali', 'Bakery', 'Rajma', 'Surprise'];

export const MarketplacePage: React.FC = () => {
  const dispatch = useDispatch();
  const [searchParams] = useSearchParams();
  const { recentSearches } = useSelector((s: RootState) => s.auth);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const [dietaryType, setDietaryType] = useState('');
  const [listingType, setListingType] = useState(searchParams.get('listingType') || '');
  const [fulfillment, setFulfillment] = useState(searchParams.get('fulfillment') || '');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [minDiscount, setMinDiscount] = useState<string>('');
  const [sort, setSort] = useState('URGENCY');
  const [listings, setListings] = useState<FoodListingView[]>([]);
  const [loading, setLoading] = useState(true);
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      if (search.trim().length >= 3) {
        dispatch(addRecentSearch(search.trim()));
      }
    }, 250);
    return () => clearTimeout(t);
  }, [search, dispatch]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const q = new URLSearchParams();
      if (debouncedSearch) q.set('search', debouncedSearch);
      if (dietaryType) q.set('dietaryType', dietaryType);
      if (listingType) q.set('listingType', listingType);
      if (fulfillment) q.set('fulfillment', fulfillment);
      if (maxPrice) q.set('maxPrice', maxPrice);
      if (minDiscount) q.set('minDiscount', minDiscount);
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
  }, [debouncedSearch, dietaryType, listingType, fulfillment, maxPrice, minDiscount, sort]);

  const activeChips: { label: string; clear: () => void }[] = [];
  if (debouncedSearch) activeChips.push({ label: `Search: ${debouncedSearch}`, clear: () => setSearch('') });
  if (listingType) activeChips.push({ label: `Type: ${listingType}`, clear: () => setListingType('') });
  if (dietaryType) activeChips.push({ label: `Diet: ${dietaryType}`, clear: () => setDietaryType('') });
  if (fulfillment) activeChips.push({ label: `Mode: ${fulfillment}`, clear: () => setFulfillment('') });
  if (maxPrice) activeChips.push({ label: `Max ₹${maxPrice}`, clear: () => setMaxPrice('') });
  if (minDiscount) activeChips.push({ label: `${minDiscount}%+ Off`, clear: () => setMinDiscount('') });

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold text-ink">
          Surplus Food Rescue Marketplace
        </h1>
        <p className="text-sm text-muted">
          Automatically hides expired, recalled, or fulfillment-infeasible batches
        </p>
      </div>

      {/* Search & Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm md:grid-cols-6">
        <div className="relative md:col-span-2">
          <FiSearch className="absolute left-3 top-3 h-4 w-4 text-muted" />
          <input
            value={search}
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search dish, restaurant, festival..."
            className="w-full rounded-xl border border-[#E5E7EB] py-2 pl-9 pr-3 text-sm focus:border-primary focus:outline-none"
          />
          {showSuggestions && (
            <div className="absolute left-0 right-0 top-11 z-30 rounded-xl border border-[#E5E7EB] bg-white p-3 text-xs shadow-lg">
              {recentSearches.length > 0 && (
                <div className="mb-2">
                  <div className="mb-1 text-[10px] font-bold uppercase text-muted">Recent</div>
                  <div className="flex flex-wrap gap-1.5">
                    {recentSearches.map((rs) => (
                      <button
                        key={rs}
                        type="button"
                        onMouseDown={() => setSearch(rs)}
                        className="rounded-lg bg-canvas px-2.5 py-1 font-medium hover:text-primary"
                      >
                        {rs}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <div className="mb-1 text-[10px] font-bold uppercase text-muted">Popular</div>
                <div className="flex flex-wrap gap-1.5">
                  {POPULAR_SEARCHES.map((ps) => (
                    <button
                      key={ps}
                      type="button"
                      onMouseDown={() => setSearch(ps)}
                      className="rounded-lg bg-emerald-50 px-2.5 py-1 font-semibold text-primary-dark"
                    >
                      {ps}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <select
          value={listingType}
          onChange={(e) => setListingType(e.target.value)}
          className="rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs font-medium"
        >
          <option value="">All Rescue Types</option>
          <option value="SURPLUS">Surplus Meals</option>
          <option value="FESTIVAL_SURPLUS">Festival Surplus</option>
          <option value="SURPRISE_BOX">Surprise Boxes</option>
        </select>

        <select
          value={dietaryType}
          onChange={(e) => setDietaryType(e.target.value)}
          className="rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs font-medium"
        >
          <option value="">All Dietary</option>
          <option value="VEG">Pure Veg</option>
          <option value="VEGAN">Vegan</option>
          <option value="NON_VEG">Non-Veg</option>
          <option value="JAIN">Jain</option>
        </select>

        <select
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          className="rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs font-medium"
        >
          <option value="">Any Price</option>
          <option value="99">Under ₹99</option>
          <option value="180">Under ₹180</option>
          <option value="250">Under ₹250</option>
        </select>

        <div className="flex items-center gap-2">
          <FiFilter className="h-4 w-4 shrink-0 text-primary" />
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs font-medium"
          >
            <option value="URGENCY">Rescue Urgency</option>
            <option value="DISCOUNT">Highest Discount</option>
            <option value="PRICE_ASC">Lowest Price</option>
            <option value="DISTANCE">Nearest Restaurant</option>
          </select>
        </div>
      </div>

      {/* Fulfillment & Discount Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {['', 'DELIVERY', 'TAKEAWAY'].map((mode) => (
          <button
            key={mode || 'ALL'}
            type="button"
            onClick={() => setFulfillment(mode)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              fulfillment === mode
                ? 'bg-primary text-white'
                : 'border border-[#E5E7EB] bg-white text-ink/75 hover:border-primary'
            }`}
          >
            {mode === '' ? 'All Fulfillment' : `${mode} Eligible`}
          </button>
        ))}
        {['40', '50'].map((disc) => (
          <button
            key={disc}
            type="button"
            onClick={() => setMinDiscount(minDiscount === disc ? '' : disc)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              minDiscount === disc
                ? 'bg-secondary text-white'
                : 'border border-[#E5E7EB] bg-white text-ink/75 hover:border-secondary'
            }`}
          >
            {disc}%+ Discount
          </button>
        ))}
      </div>

      {/* Active Removable Filter Chips */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {activeChips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={chip.clear}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary-light px-3 py-1 text-xs font-semibold text-primary-dark"
            >
              {chip.label}
              <FiX className="h-3.5 w-3.5" />
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-80 animate-pulse rounded-2xl bg-emerald-950/5" />
          ))}
        </div>
      ) : listings.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-10 text-center text-sm text-muted">
          No eligible surplus listings match your current filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {listings.map((item) => (
            <FoodCard key={item.id} listing={item} />
          ))}
        </div>
      )}
    </div>
  );
};
