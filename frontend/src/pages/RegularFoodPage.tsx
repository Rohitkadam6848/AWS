import React, { useEffect, useState } from 'react';
import { Clock, MapPin, ShieldCheck, ShoppingCart, Star } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { Link } from 'react-router-dom';
import { EmptyState, LoadingSkeleton } from '../components/ui';
import { apiRequest } from '../services/api';
import { addToCart } from '../store/store';
import { RegularMenuItem, Restaurant } from '../types/api';

export const RegularFoodPage: React.FC = () => {
  const dispatch = useDispatch();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [selectedRest, setSelectedRest] = useState<Restaurant | null>(null);
  const [menuItems, setMenuItems] = useState<RegularMenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ restaurants: Restaurant[] }>('/restaurants')
      .then((res) => {
        setRestaurants(res.restaurants);
        if (res.restaurants.length > 0) {
          return loadMenu(res.restaurants[0]);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function loadMenu(rest: Restaurant) {
    setSelectedRest(rest);
    const res = await apiRequest<{ menuItems: RegularMenuItem[] }>(`/restaurants/${rest.id}`);
    setMenuItems(res.menuItems);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#E23744]">
            Freshly Prepared Menu Ordering
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#1C1C1C]">
            Order Fresh Restaurant Food
          </h1>
          <p className="mt-1 text-sm text-[#696969]">
            Select any partner restaurant to browse their full menu with unified FeastSave checkout
          </p>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-[#24963F]/30 bg-[#EAF7EE] px-4 py-2.5 text-sm font-semibold text-[#24963F]">
          {notice}
        </div>
      )}

      {loading ? (
        <LoadingSkeleton count={4} variant="card" />
      ) : restaurants.length === 0 ? (
        <EmptyState title="No partner restaurants available" />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-3">
            {restaurants.map((rest) => {
              const selected = selectedRest?.id === rest.id;
              return (
                <button
                  key={rest.id}
                  type="button"
                  onClick={() => loadMenu(rest)}
                  className={`w-full rounded-2xl border p-4 text-left transition ${
                    selected
                      ? 'border-[#E23744] bg-[#FFF0F1]/45 shadow-card'
                      : 'border-[#E8E8E8] bg-white hover:border-[#E23744]/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-base font-bold text-[#1C1C1C]">{rest.name}</h2>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#24963F] px-2 py-0.5 text-xs font-bold text-white">
                      {rest.rating.toFixed(1)} <Star className="h-3 w-3 fill-current" />
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#696969]">
                    {rest.cuisines.join(' • ')} • {rest.location.area}
                  </p>
                  <div className="mt-2.5 flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1 font-medium text-[#24963F]">
                      <ShieldCheck className="h-3.5 w-3.5" /> FSSAI {rest.fssaiNumber}
                    </span>
                    <span className="font-semibold text-[#696969]">
                      {rest.isOpen ? 'Open Now' : 'Closed'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="space-y-4 lg:col-span-2">
            {selectedRest && (
              <div className="rounded-2xl border border-[#E8E8E8] bg-white p-6 shadow-card">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#F0F0F0] pb-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#1C1C1C]">
                      {selectedRest.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-[#696969]">{selectedRest.description}</p>
                    <div className="mt-2 flex flex-wrap gap-3 text-xs text-[#696969]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-[#E23744]" />{' '}
                        {selectedRest.location.addressLine}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-[#696969]" /> ~
                        {selectedRest.avgPrepMinutes} mins prep
                      </span>
                    </div>
                  </div>
                  <Link
                    to={`/restaurants/${selectedRest.id}`}
                    className="rounded-xl border border-[#E8E8E8] px-3.5 py-2 text-xs font-semibold text-[#E23744] hover:bg-[#FFF0F1]"
                  >
                    Full Restaurant Page &rarr;
                  </Link>
                </div>

                {menuItems.length === 0 ? (
                  <EmptyState title="No menu items listed for this kitchen" />
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {menuItems.map((item) => {
                      const isVeg =
                        item.dietaryType === 'VEG' ||
                        item.dietaryType === 'VEGAN' ||
                        item.dietaryType === 'JAIN';
                      return (
                        <div
                          key={item.id}
                          className="flex flex-col justify-between rounded-2xl border border-[#E8E8E8] bg-white p-4 transition hover:shadow-card"
                        >
                          <div>
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              loading="lazy"
                              className="mb-3 h-36 w-full rounded-xl object-cover bg-[#F8F8F8]"
                            />
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-semibold text-[#E23744]">{item.category}</span>
                              <span
                                className={`font-bold ${
                                  isVeg ? 'text-[#24963F]' : 'text-[#DC2626]'
                                }`}
                              >
                                {item.dietaryType}
                              </span>
                            </div>
                            <h3 className="mt-1 font-display text-base font-bold text-[#1C1C1C]">
                              {item.name}
                            </h3>
                            <p className="mt-1 line-clamp-2 text-xs text-[#696969]">
                              {item.description}
                            </p>
                          </div>
                          <div className="mt-4 flex items-center justify-between border-t border-[#F0F0F0] pt-3">
                            <span className="font-display text-lg font-bold text-[#1C1C1C]">
                              ₹{item.price}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                dispatch(
                                  addToCart({
                                    itemId: item.id,
                                    title: item.name,
                                    sellerId: selectedRest.id,
                                    sellerName: selectedRest.name,
                                    orderType: 'REGULAR',
                                    unitOriginalPrice: item.price,
                                    unitPrice: item.price,
                                    quantity: 1,
                                    maxQuantity: 20,
                                    dietaryType: item.dietaryType,
                                    imageUrl: item.imageUrl,
                                  })
                                );
                                setNotice(`Added "${item.name}" to cart`);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E23744] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#CB202D]"
                            >
                              <ShoppingCart className="h-3.5 w-3.5" /> Add
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
