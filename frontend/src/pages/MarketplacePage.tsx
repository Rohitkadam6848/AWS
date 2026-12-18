import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { FoodCard } from '../components/FoodCard';
import {
  EmptyState,
  FilterBar,
  FilterChip,
  LoadingSkeleton,
  SearchBar,
} from '../components/ui';
import { apiRequest } from '../services/api';
import { addRecentSearch, RootState } from '../store/store';
import { FoodListingView } from '../types/api';

const POPULAR_SEARCHES = ['Biryani', 'Christmas', 'Thali', 'Bakery', 'Pizza', 'Surprise'];

export const MarketplacePage: React.FC = () => {
  const dispatch = useDispatch();
  const [searchParams] = useSearchParams();
  const { recentSearches, selectedArea } = useSelector((s: RootState) => s.auth);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const [dietaryType, setDietaryType] = useState('');
  const [listingType, setListingType] = useState(searchParams.get('listingType') || '');
  const [fulfillment, setFulfillment] = useState(searchParams.get('fulfillment') || '');
  const [maxPrice, setMaxPrice] = useState<string>(searchParams.get('maxPrice') || '');
  const [minDiscount, setMinDiscount] = useState<string>('');
  const [maxDistance, setMaxDistance] = useState<string>('');
  const [expiringSoon, setExpiringSoon] = useState(false);
  const [sort, setSort] = useState('URGENCY');
  const [listings, setListings] = useState<FoodListingView[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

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
      if (selectedArea && selectedArea !== 'All Pune') q.set('area', selectedArea);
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
      } catch {
        if (active) setListings([]);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [selectedArea, debouncedSearch, dietaryType, listingType, fulfillment, maxPrice, minDiscount, sort]);

  const filteredListings = useMemo(() => {
    return listings.filter((item) => {
      if (maxDistance && item.distanceKm > Number(maxDistance)) return false;
      if (expiringSoon && item.remainingMinutes > 120) return false;
      return true;
    });
  }, [listings, maxDistance, expiringSoon]);

  const chips: FilterChip[] = [];
  if (debouncedSearch) chips.push({ key: 'search', label: `Search: ${debouncedSearch}` });
  if (listingType) chips.push({ key: 'listingType', label: `Type: ${listingType}` });
  if (dietaryType) chips.push({ key: 'dietaryType', label: `Diet: ${dietaryType}` });
  if (fulfillment) chips.push({ key: 'fulfillment', label: `Mode: ${fulfillment}` });
  if (maxPrice) chips.push({ key: 'maxPrice', label: `Max ₹${maxPrice}` });
  if (minDiscount) chips.push({ key: 'minDiscount', label: `${minDiscount}%+ Off` });
  if (maxDistance) chips.push({ key: 'maxDistance', label: `Within ${maxDistance} km` });
  if (expiringSoon) chips.push({ key: 'expiringSoon', label: 'Expiring Soon (<2h)' });

  const removeChip = (key: string) => {
    if (key === 'search') setSearch('');
    if (key === 'listingType') setListingType('');
    if (key === 'dietaryType') setDietaryType('');
    if (key === 'fulfillment') setFulfillment('');
    if (key === 'maxPrice') setMaxPrice('');
    if (key === 'minDiscount') setMinDiscount('');
    if (key === 'maxDistance') setMaxDistance('');
    if (key === 'expiringSoon') setExpiringSoon(false);
  };

  const clearAll = () => {
    setSearch('');
    setListingType('');
    setDietaryType('');
    setFulfillment('');
    setMaxPrice('');
    setMinDiscount('');
    setMaxDistance('');
    setExpiringSoon(false);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8">
      {toast && (
        <div className="fixed bottom-20 right-5 z-50 rounded-xl bg-[#1C1C1C] px-4 py-3 text-xs font-semibold text-white shadow-elevated md:bottom-6">
          Added &ldquo;{toast}&rdquo; to cart
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#E23744]">
            Good Food Deserves a Second Chance
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#1C1C1C]">
            Surplus Food Rescue Marketplace
          </h1>
          <p className="mt-1 text-sm text-[#696969]">
            Live surplus deals in {selectedArea} — automatically hides expired or infeasible batches
          </p>
        </div>
        <div className="text-xs font-semibold text-[#24963F]">
          {filteredListings.length} active deal{filteredListings.length === 1 ? '' : 's'}
        </div>
      </div>

      <SearchBar
        value={search}
        onChange={setSearch}
        recentSearches={recentSearches}
        popularSearches={POPULAR_SEARCHES}
        placeholder="Search by dish, bakery, restaurant, or festival..."
      />

      <FilterBar chips={chips} onRemoveChip={removeChip} onClearAll={clearAll}>
        <select
          aria-label="Filter by food type"
          value={listingType}
          onChange={(e) => setListingType(e.target.value)}
          className="rounded-xl border border-[#E8E8E8] bg-white px-3 py-2 text-xs font-medium text-[#1C1C1C]"
        >
          <option value="">All Rescue Types</option>
          <option value="SURPLUS">Surplus Meals</option>
          <option value="FESTIVAL_SURPLUS">Festival Surplus</option>
          <option value="SURPRISE_BOX">Surprise Boxes</option>
          <option value="BAKERY_SURPLUS">Bakery &amp; Desserts</option>
          <option value="GROCERY_SURPLUS">Grocery Rescue</option>
        </select>

        <select
          aria-label="Filter by dietary preference"
          value={dietaryType}
          onChange={(e) => setDietaryType(e.target.value)}
          className="rounded-xl border border-[#E8E8E8] bg-white px-3 py-2 text-xs font-medium text-[#1C1C1C]"
        >
          <option value="">All Dietary</option>
          <option value="VEG">Pure Veg</option>
          <option value="VEGAN">Vegan</option>
          <option value="NON_VEG">Non-Veg</option>
          <option value="JAIN">Jain</option>
        </select>

        <select
          aria-label="Filter by maximum price"
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          className="rounded-xl border border-[#E8E8E8] bg-white px-3 py-2 text-xs font-medium text-[#1C1C1C]"
        >
          <option value="">Any Price</option>
          <option value="99">Under ₹99</option>
          <option value="180">Under ₹180</option>
          <option value="250">Under ₹250</option>
        </select>

        <select
          aria-label="Filter by distance"
          value={maxDistance}
          onChange={(e) => setMaxDistance(e.target.value)}
          className="rounded-xl border border-[#E8E8E8] bg-white px-3 py-2 text-xs font-medium text-[#1C1C1C]"
        >
          <option value="">Any Distance</option>
          <option value="3">Within 3 km</option>
          <option value="6">Within 6 km</option>
          <option value="10">Within 10 km</option>
        </select>

        <select
          aria-label="Sort food deals"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="rounded-xl border border-[#E8E8E8] bg-white px-3 py-2 text-xs font-medium text-[#1C1C1C]"
        >
          <option value="URGENCY">Rescue Urgency</option>
          <option value="DISCOUNT">Highest Discount</option>
          <option value="PRICE_ASC">Lowest Price</option>
          <option value="DISTANCE">Nearest Restaurant</option>
        </select>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['', 'DELIVERY', 'TAKEAWAY'] as const).map((mode) => (
            <button
              key={mode || 'ALL'}
              type="button"
              onClick={() => setFulfillment(mode)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                fulfillment === mode
                  ? 'bg-[#E23744] text-white'
                  : 'border border-[#E8E8E8] bg-[#F8F8F8] text-[#1C1C1C] hover:border-[#E23744]/40'
              }`}
            >
              {mode === '' ? 'All Fulfillment' : `${mode === 'DELIVERY' ? 'Delivery' : 'Takeaway'}`}
            </button>
          ))}
          {(['40', '50'] as const).map((disc) => (
            <button
              key={disc}
              type="button"
              onClick={() => setMinDiscount(minDiscount === disc ? '' : disc)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                minDiscount === disc
                  ? 'bg-[#24963F] text-white'
                  : 'border border-[#E8E8E8] bg-[#F8F8F8] text-[#1C1C1C] hover:border-[#24963F]/40'
              }`}
            >
              {disc}%+ Off
            </button>
          ))}
          <button
            type="button"
            onClick={() => setExpiringSoon((v) => !v)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              expiringSoon
                ? 'bg-[#F5A623] text-white'
                : 'border border-[#E8E8E8] bg-[#F8F8F8] text-[#1C1C1C] hover:border-[#F5A623]'
            }`}
          >
            Expiring Soon
          </button>
        </div>
      </FilterBar>

      {loading ? (
        <LoadingSkeleton count={8} variant="card" />
      ) : filteredListings.length === 0 ? (
        <EmptyState
          title="No eligible surplus listings match your filters"
          description="Try clearing a filter or broadening your search across All Pune."
          actionLabel="Reset all filters"
          onAction={clearAll}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {filteredListings.map((item) => (
            <FoodCard
              key={item.id}
              listing={item}
              onAdded={(title) => {
                setToast(title);
                setTimeout(() => setToast(null), 2200);
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
};
