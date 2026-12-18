import React, { useEffect, useState } from 'react';
import { Clock, MapPin, Navigation, Search, ShieldCheck, ShoppingCart, Star } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useParams } from 'react-router-dom';
import { FoodCard } from '../components/FoodCard';
import { DeliveryCoverageMap, RouteMap } from '../components/map';
import { EmptyState, LoadingSkeleton } from '../components/ui';
import { useRouteCalculation } from '../hooks/useRouteCalculation';
import { apiRequest } from '../services/api';
import { addToCart, RootState } from '../store/store';
import { FoodListingView, RegularMenuItem, Restaurant } from '../types/api';

export const RestaurantDetailPage: React.FC = () => {
  const { id } = useParams();
  const dispatch = useDispatch();
  const cart = useSelector((s: RootState) => s.cart);
  const { activeLocation, token } = useSelector((s: RootState) => s.auth);
  const [data, setData] = useState<{
    restaurant: Restaurant;
    menuItems: RegularMenuItem[];
    surplusListings: FoodListingView[];
  } | null>(null);
  const [menuSearch, setMenuSearch] = useState('');
  const [dietFilter, setDietFilter] = useState('');
  const { route, calculateRoute, loading: routeLoading } = useRouteCalculation();

  useEffect(() => {
    if (!id) return;
    apiRequest<NonNullable<typeof data>>(`/restaurants/${id}`).then(setData);
  }, [id]);

  if (!data) {
    return (
      <div className="mx-auto max-w-6xl p-6">
        <LoadingSkeleton count={4} variant="card" />
      </div>
    );
  }

  const { restaurant, menuItems, surplusListings } = data;
  const filteredMenu = menuItems.filter((m) => {
    if (dietFilter && m.dietaryType !== dietFilter) return false;
    if (menuSearch && !m.name.toLowerCase().includes(menuSearch.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8">
      {/* Restaurant Cover Banner */}
      <div className="overflow-hidden rounded-3xl border border-[#E8E8E8] bg-white shadow-card">
        <div className="relative h-60 bg-[#1C1C1C]">
          <img
            src={restaurant.imageUrl}
            alt={restaurant.name}
            className="h-full w-full object-cover opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
          <div className="absolute bottom-5 left-6 right-6 flex flex-wrap items-end justify-between gap-4 text-white">
            <div>
              <span
                className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                  restaurant.isOpen ? 'bg-[#24963F]' : 'bg-[#696969]'
                }`}
              >
                {restaurant.isOpen ? 'Open Now' : 'Closed'}
              </span>
              <h1 className="mt-2 font-display text-3xl font-extrabold">{restaurant.name}</h1>
              <p className="text-xs text-white/85">{restaurant.cuisines.join(' • ')}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white px-4 py-2.5 text-xs text-[#1C1C1C] shadow">
              <span className="inline-flex items-center gap-1 rounded-md bg-[#24963F] px-2 py-0.5 font-bold text-white">
                {restaurant.rating.toFixed(1)} <Star className="h-3.5 w-3.5 fill-current" />
              </span>
              <span className="font-medium text-[#696969]">
                {restaurant.reviewCount} reviews
              </span>
              <span className="text-[#E8E8E8]">|</span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#24963F]">
                <ShieldCheck className="h-4 w-4" /> FSSAI {restaurant.fssaiNumber}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 text-xs text-[#696969]">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-[#E23744]" /> {restaurant.location.addressLine}
            {restaurant.pickupInstructions && ` • ${restaurant.pickupInstructions}`}
          </span>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-[#1C1C1C]" /> Avg preparation:{' '}
              {restaurant.avgPrepMinutes} mins
            </span>
            {token && (
              <button
                type="button"
                disabled={routeLoading}
                onClick={() =>
                  calculateRoute(
                    { lat: activeLocation.lat, lng: activeLocation.lng },
                    { lat: restaurant.location.lat, lng: restaurant.location.lng },
                    'driving'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E23744] bg-[#FFF0F1] px-3 py-1.5 font-bold text-[#E23744] hover:bg-[#E23744] hover:text-white"
              >
                <Navigation className="h-3.5 w-3.5" />
                {routeLoading ? 'Routing...' : 'Directions from My Location'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Delivery Coverage Polygon & Customer Route */}
      <section className="grid gap-6 md:grid-cols-2">
        <div className="space-y-2 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
          <h2 className="font-display text-base font-bold text-[#1C1C1C]">
            Delivery Coverage Area (Isochrone)
          </h2>
          <DeliveryCoverageMap
            restaurantId={restaurant.id}
            restaurantName={restaurant.name}
            lat={restaurant.location.lat}
            lng={restaurant.location.lng}
            heightClassName="h-60"
          />
        </div>

        <div className="space-y-2 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
          <h2 className="font-display text-base font-bold text-[#1C1C1C]">
            Pickup / Delivery Route Preview
          </h2>
          {route ? (
            <RouteMap
              from={{
                lat: activeLocation.lat,
                lng: activeLocation.lng,
                label: activeLocation.label,
              }}
              to={{
                lat: restaurant.location.lat,
                lng: restaurant.location.lng,
                label: restaurant.name,
              }}
              route={route}
              heightClassName="h-60"
            />
          ) : (
            <div className="flex h-60 flex-col items-center justify-center rounded-2xl border border-dashed border-[#E8E8E8] bg-[#F8F8F8] p-6 text-center text-xs text-[#696969]">
              <Navigation className="mb-2 h-6 w-6 text-[#E23744]" />
              <p>
                {token
                  ? 'Click "Directions from My Location" above to visualize Mapbox road distance and travel estimate.'
                  : 'Sign in to calculate live Mapbox directions from your selected location.'}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Active Surplus Deals at this Kitchen */}
      {surplusListings.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-[#1C1C1C]">
              Active Surplus Rescue Meals ({surplusListings.length})
            </h2>
            <span className="rounded-full bg-[#FFF0F1] px-3 py-1 text-xs font-bold text-[#E23744]">
              Save up to 80%
            </span>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {surplusListings.map((l) => (
              <FoodCard key={l.id} listing={l} />
            ))}
          </div>
        </section>
      )}

      {/* Regular Menu Section */}
      <section className="space-y-4">
        <div className="sticky top-16 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8E8E8] bg-white p-4 shadow-card">
          <h2 className="font-display text-xl font-bold text-[#1C1C1C]">
            Fresh Regular Menu ({filteredMenu.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#696969]" />
              <input
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                placeholder="Search menu..."
                className="rounded-xl border border-[#E8E8E8] py-1.5 pl-8 pr-3 text-xs focus:border-[#E23744] focus:outline-none"
              />
            </div>
            {['', 'VEG', 'NON_VEG'].map((d) => (
              <button
                key={d || 'ALL'}
                type="button"
                onClick={() => setDietFilter(d)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  dietFilter === d
                    ? 'bg-[#E23744] text-white'
                    : 'bg-[#F8F8F8] text-[#1C1C1C] hover:bg-[#FFF0F1]'
                }`}
              >
                {d === '' ? 'All' : d === 'VEG' ? 'Pure Veg' : 'Non-Veg'}
              </button>
            ))}
          </div>
        </div>

        {filteredMenu.length === 0 ? (
          <EmptyState title="No menu items match your search" />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredMenu.map((item) => {
              const isVeg =
                item.dietaryType === 'VEG' ||
                item.dietaryType === 'VEGAN' ||
                item.dietaryType === 'JAIN';
              return (
                <div
                  key={item.id}
                  className="flex gap-4 rounded-2xl border border-[#E8E8E8] bg-white p-4 shadow-card transition hover:shadow-elevated"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="h-24 w-24 shrink-0 rounded-xl object-cover bg-[#F8F8F8]"
                  />
                  <div className="flex flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-[#E23744]">{item.category}</span>
                        <span
                          className={`text-[10px] font-bold ${
                            isVeg ? 'text-[#24963F]' : 'text-[#DC2626]'
                          }`}
                        >
                          {item.dietaryType}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-bold text-[#1C1C1C]">{item.name}</h3>
                      <p className="mt-1 line-clamp-2 text-xs text-[#696969]">{item.description}</p>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="font-display text-base font-bold text-[#1C1C1C]">
                        ₹{item.price}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          dispatch(
                            addToCart({
                              itemId: item.id,
                              title: item.name,
                              sellerId: restaurant.id,
                              sellerName: restaurant.name,
                              orderType: 'REGULAR',
                              unitOriginalPrice: item.price,
                              unitPrice: item.price,
                              quantity: 1,
                              maxQuantity: 20,
                              dietaryType: item.dietaryType,
                              imageUrl: item.imageUrl,
                            })
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-[#E23744] bg-[#FFF0F1] px-3.5 py-1.5 text-xs font-bold text-[#E23744] transition hover:bg-[#E23744] hover:text-white"
                      >
                        <ShoppingCart className="h-3.5 w-3.5" /> Add
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {cart.items.length > 0 && (
        <div className="sticky bottom-16 z-30 flex items-center justify-between rounded-2xl bg-[#1C1C1C] px-5 py-3.5 text-white shadow-elevated md:bottom-4">
          <div className="text-xs">
            <strong>{cart.items.reduce((s, i) => s + i.quantity, 0)} item(s)</strong> from{' '}
            {cart.sellerName}
          </div>
          <Link
            to="/cart"
            className="rounded-xl bg-[#E23744] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#CB202D]"
          >
            Proceed to Checkout &rarr;
          </Link>
        </div>
      )}
    </div>
  );
};
