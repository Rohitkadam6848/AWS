import React, { useEffect, useState } from 'react';
import { MapPin, Star, Navigation } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { FoodCard } from '../components/FoodCard';
import {
  DiscoveryViewMode,
  MapFilterPanel,
  MapViewToggle,
  NearbyFoodMap,
} from '../components/map';
import { EmptyState, LoadingSkeleton, SearchBar } from '../components/ui';
import { useNearbyRestaurants } from '../hooks/useNearbyRestaurants';
import { useRouteCalculation } from '../hooks/useRouteCalculation';
import { addRecentSearch, RootState } from '../store/store';
import { NearbyProvider } from '../types/api';

const POPULAR_SEARCHES = ['Biryani', 'Christmas', 'Thali', 'Bakery', 'Pizza', 'Surprise'];

export const MarketplacePage: React.FC = () => {
  const dispatch = useDispatch();
  const [searchParams] = useSearchParams();
  const { recentSearches, activeLocation } = useSelector((s: RootState) => s.auth);

  const [viewMode, setViewMode] = useState<DiscoveryViewMode>('SPLIT');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const [radiusKm, setRadiusKm] = useState(10);
  const [dietaryType, setDietaryType] = useState('');
  const [listingType, setListingType] = useState(searchParams.get('listingType') || '');
  const [fulfillment, setFulfillment] = useState(searchParams.get('fulfillment') || '');
  const [minRating, setMinRating] = useState('');
  const [maxPrice, setMaxPrice] = useState<string>(searchParams.get('maxPrice') || '');
  const [minDiscount, setMinDiscount] = useState<string>('');
  const [expiringSoon, setExpiringSoon] = useState(false);
  const [sort, setSort] = useState('NEAREST');
  const [viewportBounds, setViewportBounds] = useState<
    { swLat: number; swLng: number; neLat: number; neLng: number } | undefined
  >(undefined);
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const { route, calculateRoute } = useRouteCalculation();

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      if (search.trim().length >= 3) {
        dispatch(addRecentSearch(search.trim()));
      }
    }, 280);
    return () => clearTimeout(t);
  }, [search, dispatch]);

  const { providers, listings, distanceMethodology, loading } = useNearbyRestaurants({
    lat: activeLocation.lat,
    lng: activeLocation.lng,
    radiusKm,
    bounds: viewportBounds,
    search: debouncedSearch || undefined,
    dietaryType: dietaryType || undefined,
    listingType: listingType || undefined,
    fulfillment: fulfillment || undefined,
    minRating: minRating ? Number(minRating) : undefined,
    maxPrice: maxPrice ? Number(maxPrice) : undefined,
    minDiscount: minDiscount ? Number(minDiscount) : undefined,
    expiringSoon,
    sort,
  });

  const handleSelectProvider = (provider: NearbyProvider | null) => {
    setSelectedProviderId(provider?.id || null);
  };

  const handleCalculateProviderRoute = (provider: NearbyProvider) => {
    calculateRoute(
      { lat: activeLocation.lat, lng: activeLocation.lng },
      { lat: provider.location.lat, lng: provider.location.lng },
      'driving'
    );
  };

  const clearAll = () => {
    setSearch('');
    setRadiusKm(10);
    setDietaryType('');
    setListingType('');
    setFulfillment('');
    setMinRating('');
    setMaxPrice('');
    setMinDiscount('');
    setExpiringSoon(false);
    setViewportBounds(undefined);
    setSelectedProviderId(null);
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
            Location-Aware Food Rescue • {activeLocation.label}
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#1C1C1C]">
            Nearby Surplus Food &amp; Kitchens
          </h1>
          <p className="mt-1 text-xs text-[#696969]">
            Within {radiusKm} km of {activeLocation.formattedAddress}. {distanceMethodology}
          </p>
        </div>

        <MapViewToggle mode={viewMode} onChange={setViewMode} />
      </div>

      <SearchBar
        value={search}
        onChange={setSearch}
        recentSearches={recentSearches}
        popularSearches={POPULAR_SEARCHES}
        placeholder="Search dish, restaurant, bakery, or festival..."
      />

      <MapFilterPanel
        radiusKm={radiusKm}
        onRadiusChange={(km) => {
          setRadiusKm(km);
          setViewportBounds(undefined);
        }}
        sort={sort}
        onSortChange={setSort}
        dietaryType={dietaryType}
        onDietaryChange={setDietaryType}
        listingType={listingType}
        onListingTypeChange={setListingType}
        fulfillment={fulfillment}
        onFulfillmentChange={setFulfillment}
        minRating={minRating}
        onMinRatingChange={setMinRating}
        expiringSoon={expiringSoon}
        onExpiringSoonToggle={() => setExpiringSoon((v) => !v)}
      />

      {/* Quick Provider Synchronization Bar */}
      {providers.length > 0 && (
        <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
          {providers.map((p) => {
            const active = selectedProviderId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectProvider(active ? null : p)}
                className={`flex shrink-0 items-center gap-3 rounded-2xl border p-2.5 text-left text-xs transition ${
                  active
                    ? 'border-[#E23744] bg-[#FFF0F1] shadow-card'
                    : 'border-[#E8E8E8] bg-white hover:border-[#E23744]/40'
                }`}
              >
                <img
                  src={p.imageUrl}
                  alt={p.name}
                  className="h-11 w-11 rounded-xl object-cover"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-bold text-[#1C1C1C]">
                    <span className="truncate max-w-[140px]">{p.name}</span>
                    <span className="inline-flex items-center gap-0.5 rounded bg-[#24963F] px-1.5 py-0.5 text-[10px] text-white">
                      {p.rating.toFixed(1)} <Star className="h-2.5 w-2.5 fill-current" />
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#696969]">
                    <span className="inline-flex items-center gap-0.5">
                      <MapPin className="h-3 w-3 text-[#E23744]" /> {p.straightDistanceKm} km
                    </span>
                    <span className="inline-flex items-center gap-0.5">
                      <Navigation className="h-3 w-3 text-[#24963F]" /> ~{p.estimatedTravelMinutes}m
                    </span>
                    <span className="font-semibold text-[#E23744]">
                      {p.totalMealsAvailable} meals
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Map + Food Cards Views */}
      {loading ? (
        <LoadingSkeleton count={6} variant="card" />
      ) : listings.length === 0 && providers.length === 0 ? (
        <EmptyState
          title="No eligible surplus listings in this radius or filter"
          description="Try widening the search radius (e.g. 10 km or 20 km) or clearing a filter."
          actionLabel="Reset all filters"
          onAction={clearAll}
        />
      ) : (
        <div
          className={
            viewMode === 'SPLIT'
              ? 'grid gap-6 lg:grid-cols-12'
              : 'space-y-6'
          }
        >
          {(viewMode === 'MAP' || viewMode === 'SPLIT') && (
            <div className={viewMode === 'SPLIT' ? 'lg:col-span-5 lg:sticky lg:top-20 lg:h-fit' : ''}>
              <NearbyFoodMap
                center={{ lat: activeLocation.lat, lng: activeLocation.lng }}
                providers={providers}
                selectedProviderId={selectedProviderId}
                onSelectProvider={handleSelectProvider}
                onSearchThisArea={(b) => setViewportBounds(b)}
                onCalculateRoute={handleCalculateProviderRoute}
                activeRoute={route}
                heightClassName={viewMode === 'MAP' ? 'h-[540px]' : 'h-[480px]'}
              />
            </div>
          )}

          {viewMode !== 'MAP' && (
            <div className={viewMode === 'SPLIT' ? 'lg:col-span-7' : ''}>
              <div
                className={`grid grid-cols-1 gap-5 ${
                  viewMode === 'SPLIT' ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-4'
                }`}
              >
                {listings
                  .filter((l) => (!selectedProviderId ? true : l.sellerId === selectedProviderId))
                  .map((item) => (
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
            </div>
          )}
        </div>
      )}
    </div>
  );
};
