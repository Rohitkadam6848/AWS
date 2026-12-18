import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Gift, HeartHandshake, Leaf, Search, Sparkles, UtensilsCrossed } from 'lucide-react';
import { useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { ListingCard } from '../components/ListingCard';
import { apiRequest } from '../services/api';
import { RootState } from '../store/store';
import { FoodListingView, ImpactResponse, Restaurant } from '../types/api';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { selectedArea, token } = useSelector((s: RootState) => s.auth);
  const [search, setSearch] = useState('');
  const [listings, setListings] = useState<FoodListingView[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [impact, setImpact] = useState<ImpactResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const areaQuery = selectedArea !== 'All Pune' ? `?area=${encodeURIComponent(selectedArea)}` : '';
        const [lRes, rRes, iRes] = await Promise.all([
          apiRequest<{ listings: FoodListingView[] }>(`/listings${areaQuery}`, { token }),
          apiRequest<{ restaurants: Restaurant[] }>('/restaurants', { token }),
          apiRequest<ImpactResponse>('/analytics/impact', { token }),
        ]);
        if (!active) return;
        setListings(lRes.listings);
        setRestaurants(rRes.restaurants);
        setImpact(iRes);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [selectedArea, token]);

  const festivalListings = listings.filter((l) => l.listingType === 'FESTIVAL_SURPLUS');
  const surpriseBoxes = listings.filter((l) => l.listingType === 'SURPRISE_BOX');
  const under99 = listings.filter((l) => l.livePrice <= 99);

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-primary-dark px-4 py-3 text-sm font-semibold text-white shadow-lg">
          Added "{toast}" to cart
        </div>
      )}

      {/* Hero Section */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary-dark via-primary to-emerald-600 p-8 text-white shadow-lg md:p-12"
      >
        <div className="max-w-2xl space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            AWS Winter Hacks • Pune Food Rescue & Commerce
          </span>
          <h1 className="font-display text-3xl font-extrabold leading-tight md:text-5xl">
            Save Food. Save Money. Celebrate Responsibly.
          </h1>
          <p className="text-sm text-emerald-50/90 md:text-base">
            Order fresh regular meals, rescue surplus dishes at up to 75% off with safety-verified
            countdowns, or support automated NGO redistribution from Pune festivals & weddings.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              navigate(`/marketplace?search=${encodeURIComponent(search)}`);
            }}
            className="flex flex-col gap-2 pt-2 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-ink/50" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search biryani, bakery box, Christmas meals, Koregaon Park..."
                className="w-full rounded-xl bg-white py-3 pl-10 pr-4 text-sm text-ink shadow focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-secondary px-6 py-3 text-sm font-bold text-white shadow hover:bg-orange-600"
            >
              Explore Rescue Food
            </button>
          </form>
        </div>
      </motion.section>

      {/* Christmas Demo Banner */}
      <section className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-orange-200 bg-gradient-to-r from-orange-50 via-amber-50 to-emerald-50 p-6 md:flex-row md:items-center">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-secondary">
            <Gift className="h-4 w-4" /> Featured Christmas Eve Surplus Demo
          </div>
          <h2 className="font-display text-xl font-bold text-ink">
            Pune Christmas Eve Community Gala — 100 Safe Unserved Meals (₹300 → Dynamic Discount)
          </h2>
          <p className="text-sm text-ink/75">
            Live dynamic pricing, atomic inventory reservation, delivery vs. takeaway feasibility, and
            Sell-to-Donate redistribution to Hope Foundation Pune.
          </p>
        </div>
        <Link
          to="/festivals"
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-secondary px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-orange-600"
        >
          Open Christmas Showcase <ArrowRight className="h-4 w-4" />
        </Link>
      </section>

      {/* Quick Category Pills */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Link
          to="/marketplace"
          className="flex items-center gap-3 rounded-2xl border border-emerald-950/10 bg-white p-4 shadow-sm hover:border-primary"
        >
          <Leaf className="h-8 w-8 rounded-xl bg-primary-light p-1.5 text-primary" />
          <div>
            <div className="text-sm font-bold">Surplus Rescue</div>
            <div className="text-xs text-ink/60">Up to 75% off</div>
          </div>
        </Link>
        <Link
          to="/regular-food"
          className="flex items-center gap-3 rounded-2xl border border-emerald-950/10 bg-white p-4 shadow-sm hover:border-primary"
        >
          <UtensilsCrossed className="h-8 w-8 rounded-xl bg-orange-100 p-1.5 text-secondary" />
          <div>
            <div className="text-sm font-bold">Regular Menus</div>
            <div className="text-xs text-ink/60">Freshly prepared</div>
          </div>
        </Link>
        <Link
          to="/festivals"
          className="flex items-center gap-3 rounded-2xl border border-emerald-950/10 bg-white p-4 shadow-sm hover:border-primary"
        >
          <Sparkles className="h-8 w-8 rounded-xl bg-amber-100 p-1.5 text-amber-700" />
          <div>
            <div className="text-sm font-bold">Festival Surplus</div>
            <div className="text-xs text-ink/60">Events & Weddings</div>
          </div>
        </Link>
        <Link
          to="/impact"
          className="flex items-center gap-3 rounded-2xl border border-emerald-950/10 bg-white p-4 shadow-sm hover:border-primary"
        >
          <HeartHandshake className="h-8 w-8 rounded-xl bg-emerald-100 p-1.5 text-emerald-700" />
          <div>
            <div className="text-sm font-bold">Impact & NGOs</div>
            <div className="text-xs text-ink/60">
              {impact?.measured.totalMealsRescued ?? 0} meals rescued
            </div>
          </div>
        </Link>
      </section>

      {/* Active Surplus Rescue Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-ink">
              Live Surplus & Festival Rescue ({selectedArea})
            </h2>
            <p className="text-sm text-ink/65">
              Safety-verified batches with live countdowns and dynamic discounts
            </p>
          </div>
          <Link to="/marketplace" className="text-sm font-semibold text-primary hover:underline">
            View all →
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((k) => (
              <div key={k} className="h-72 animate-pulse rounded-2xl bg-emerald-950/5" />
            ))}
          </div>
        ) : listings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-emerald-900/20 bg-white p-8 text-center text-sm text-ink/65">
            No active surplus listings match {selectedArea} right now. Switch area to "All Pune".
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {listings.map((item) => (
              <ListingCard
                key={item.id}
                listing={item}
                onAdded={(title) => {
                  setToast(title);
                  setTimeout(() => setToast(null), 2500);
                }}
              />
            ))}
          </div>
        )}
      </section>

      {/* Under ₹99 & Surprise Boxes Highlights */}
      {(under99.length > 0 || surpriseBoxes.length > 0 || festivalListings.length > 0) && (
        <section className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-emerald-950/10 bg-white p-6 shadow-sm">
            <h3 className="font-display text-lg font-bold text-ink">
              Student-Friendly & Under ₹99 Rescue
            </h3>
            <p className="mb-4 text-xs text-ink/60">Affordable verified meals near Pune campuses</p>
            <div className="space-y-3">
              {(under99.length > 0 ? under99 : listings.slice(0, 2)).map((item) => (
                <Link
                  key={item.id}
                  to={`/food/${item.id}`}
                  className="flex items-center justify-between rounded-xl border border-emerald-950/10 p-3 hover:bg-emerald-50/50"
                >
                  <div>
                    <div className="text-sm font-semibold">{item.title}</div>
                    <div className="text-xs text-ink/60">
                      {item.sellerName} • {item.availableQuantity} left
                    </div>
                  </div>
                  <span className="font-display text-base font-extrabold text-primary">
                    ₹{item.livePrice}
                  </span>
                </Link>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-950/10 bg-white p-6 shadow-sm">
            <h3 className="font-display text-lg font-bold text-ink">Nearby Pune Partner Kitchens</h3>
            <p className="mb-4 text-xs text-ink/60">Order fresh regular menus or evening surplus</p>
            <div className="space-y-3">
              {restaurants.map((rest) => (
                <Link
                  key={rest.id}
                  to="/regular-food"
                  className="flex items-center justify-between rounded-xl border border-emerald-950/10 p-3 hover:bg-emerald-50/50"
                >
                  <div>
                    <div className="text-sm font-semibold">{rest.name}</div>
                    <div className="text-xs text-ink/60">
                      {rest.cuisines.join(', ')} • {rest.location.area}
                    </div>
                  </div>
                  <span className="rounded-full bg-primary-light px-2.5 py-1 text-xs font-bold text-primary-dark">
                    ★ {rest.rating}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
