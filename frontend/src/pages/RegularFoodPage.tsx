import React, { useEffect, useState } from 'react';
import { FiShoppingCart, FiStar } from 'react-icons/fi';
import { useDispatch } from 'react-redux';
import { apiRequest } from '../services/api';
import { addToCart } from '../store/store';
import { RegularMenuItem, Restaurant } from '../types/api';

export const RegularFoodPage: React.FC = () => {
  const dispatch = useDispatch();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [selectedRest, setSelectedRest] = useState<Restaurant | null>(null);
  const [menuItems, setMenuItems] = useState<RegularMenuItem[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ restaurants: Restaurant[] }>('/restaurants').then((res) => {
      setRestaurants(res.restaurants);
      if (res.restaurants.length > 0) {
        loadMenu(res.restaurants[0]);
      }
    });
  }, []);

  async function loadMenu(rest: Restaurant) {
    setSelectedRest(rest);
    const res = await apiRequest<{ menuItems: RegularMenuItem[] }>(`/restaurants/${rest.id}`);
    setMenuItems(res.menuItems);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold text-ink">
          Regular Freshly Prepared Restaurant Food
        </h1>
        <p className="text-sm text-ink/65">
          Logically separate regular restaurant ordering sharing unified checkout & delivery
        </p>
      </div>

      {notice && (
        <div className="rounded-xl bg-primary-light px-4 py-2 text-sm font-semibold text-primary-dark">
          {notice}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3">
          {restaurants.map((rest) => (
            <button
              key={rest.id}
              type="button"
              onClick={() => loadMenu(rest)}
              className={`w-full rounded-2xl border p-4 text-left transition ${
                selectedRest?.id === rest.id
                  ? 'border-primary bg-white shadow-md'
                  : 'border-emerald-950/10 bg-white/80 hover:bg-white'
              }`}
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold">{rest.name}</h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-primary-light px-2 py-0.5 text-xs font-bold text-primary-dark">
                  <FiStar className="h-3 w-3" /> {rest.rating}
                </span>
              </div>
              <p className="mt-1 text-xs text-ink/65">
                {rest.cuisines.join(' • ')} • {rest.location.area}
              </p>
              <div className="mt-2 text-[11px] font-medium text-emerald-700">
                FSSAI: {rest.fssaiNumber} • {rest.isOpen ? 'Open Now' : 'Closed'}
              </div>
            </button>
          ))}
        </div>

        <div className="space-y-4 lg:col-span-2">
          {selectedRest && (
            <div className="rounded-2xl border border-emerald-950/10 bg-white p-6 shadow-sm">
              <h2 className="font-display text-xl font-bold">{selectedRest.name} — Regular Menu</h2>
              <p className="mb-4 text-xs text-ink/65">{selectedRest.description}</p>
              <div className="grid gap-4 sm:grid-cols-2">
                {menuItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-xl border border-emerald-950/10 p-4"
                  >
                    <div>
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="mb-3 h-32 w-full rounded-xl object-cover"
                      />
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-primary">{item.category}</span>
                        <span className="text-[11px] font-bold text-emerald-800">{item.dietaryType}</span>
                      </div>
                      <h3 className="mt-1 font-display text-base font-bold">{item.name}</h3>
                      <p className="mt-1 text-xs text-ink/65">{item.description}</p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t pt-3">
                      <span className="font-display text-lg font-extrabold text-ink">₹{item.price}</span>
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
                        className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-white hover:bg-primary-dark"
                      >
                        <FiShoppingCart className="h-3.5 w-3.5" /> Add
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
