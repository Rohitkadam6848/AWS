import React, { useEffect, useState } from 'react';
import { FiClock, FiMapPin, FiSearch, FiShield, FiShoppingCart, FiStar } from 'react-icons/fi';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useParams } from 'react-router-dom';
import { FoodCard } from '../components/FoodCard';
import { apiRequest } from '../services/api';
import { addToCart, RootState } from '../store/store';
import { FoodListingView, RegularMenuItem, Restaurant } from '../types/api';

export const RestaurantDetailPage: React.FC = () => {
  const { id } = useParams();
  const dispatch = useDispatch();
  const cart = useSelector((s: RootState) => s.cart);
  const [data, setData] = useState<{
    restaurant: Restaurant;
    menuItems: RegularMenuItem[];
    surplusListings: FoodListingView[];
  } | null>(null);
  const [menuSearch, setMenuSearch] = useState('');
  const [dietFilter, setDietFilter] = useState('');

  useEffect(() => {
    if (!id) return;
    apiRequest<NonNullable<typeof data>>(`/restaurants/${id}`).then(setData);
  }, [id]);

  if (!data) {
    return <div className="mx-auto max-w-6xl p-8 text-sm text-muted">Loading restaurant profile...</div>;
  }

  const { restaurant, menuItems, surplusListings } = data;
  const filteredMenu = menuItems.filter((m) => {
    if (dietFilter && m.dietaryType !== dietFilter) return false;
    if (menuSearch && !m.name.toLowerCase().includes(menuSearch.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-6">
      {/* Restaurant Cover Banner */}
      <div className="overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white shadow-sm">
        <div className="relative h-56 bg-emerald-900">
          <img
            src={restaurant.imageUrl}
            alt={restaurant.name}
            className="h-full w-full object-cover opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
          <div className="absolute bottom-5 left-6 right-6 flex flex-wrap items-end justify-between gap-4 text-white">
            <div>
              <span className="rounded-full bg-primary px-3 py-1 text-[11px] font-bold">
                {restaurant.isOpen ? 'Open Now' : 'Closed'}
              </span>
              <h1 className="mt-2 font-display text-3xl font-extrabold">{restaurant.name}</h1>
              <p className="text-xs text-white/85">{restaurant.cuisines.join(' • ')}</p>
            </div>
            <div className="flex items-center gap-3 rounded-2xl bg-white/95 px-4 py-2 text-xs text-ink shadow">
              <span className="inline-flex items-center gap-1 font-bold text-primary-dark">
                <FiStar className="h-4 w-4 fill-amber-400 text-amber-400" /> {restaurant.rating} (
                {restaurant.reviewCount} reviews)
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <FiShield className="h-4 w-4 text-primary" /> FSSAI {restaurant.fssaiNumber}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <FiMapPin className="h-4 w-4 text-primary" /> {restaurant.location.addressLine}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <FiClock className="h-4 w-4 text-secondary" /> Avg preparation: {restaurant.avgPrepMinutes} mins
          </span>
        </div>
      </div>

      {/* Active Surplus Deals at this Kitchen */}
      {surplusListings.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-bold text-ink">
            Active Surplus Rescue Meals ({surplusListings.length})
          </h2>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {surplusListings.map((l) => (
              <FoodCard key={l.id} listing={l} />
            ))}
          </div>
        </section>
      )}

      {/* Regular Menu Section */}
      <section className="space-y-4">
        <div className="sticky top-16 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm">
          <h2 className="font-display text-xl font-bold text-ink">
            Fresh Regular Menu ({filteredMenu.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <FiSearch className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted" />
              <input
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                placeholder="Search menu..."
                className="rounded-xl border border-[#E5E7EB] py-1.5 pl-8 pr-3 text-xs focus:border-primary focus:outline-none"
              />
            </div>
            {['', 'VEG', 'NON_VEG'].map((d) => (
              <button
                key={d || 'ALL'}
                type="button"
                onClick={() => setDietFilter(d)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                  dietFilter === d ? 'bg-primary text-white' : 'bg-canvas text-ink'
                }`}
              >
                {d === '' ? 'All' : d}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {filteredMenu.map((item) => (
            <div
              key={item.id}
              className="flex gap-4 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm"
            >
              <img
                src={item.imageUrl}
                alt={item.name}
                className="h-24 w-24 shrink-0 rounded-xl object-cover"
              />
              <div className="flex flex-1 flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-primary">{item.category}</span>
                    <span className="text-[10px] font-bold text-emerald-800">{item.dietaryType}</span>
                  </div>
                  <h3 className="font-display text-base font-bold text-ink">{item.name}</h3>
                  <p className="mt-1 line-clamp-2 text-xs text-muted">{item.description}</p>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="font-display text-base font-extrabold">₹{item.price}</span>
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
                    className="inline-flex items-center gap-1 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-bold text-white hover:bg-primary-dark"
                  >
                    <FiShoppingCart className="h-3.5 w-3.5" /> Add
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {cart.items.length > 0 && (
        <div className="sticky bottom-16 z-30 flex items-center justify-between rounded-2xl bg-primary-dark px-5 py-3 text-white shadow-lg md:bottom-4">
          <div className="text-xs">
            <strong>{cart.items.reduce((s, i) => s + i.quantity, 0)} item(s)</strong> from{' '}
            {cart.sellerName}
          </div>
          <Link
            to="/cart"
            className="rounded-xl bg-secondary px-4 py-2 text-xs font-bold text-white hover:bg-orange-600"
          >
            Proceed to Checkout →
          </Link>
        </div>
      )}
    </div>
  );
};
