import React, { useEffect, useState } from 'react';
import {
  FiArrowRight,
  FiClock,
  FiGift,
  FiMapPin,
  FiSearch,
  FiShield,
  FiShoppingBag,
  FiStar,
  FiTruck,
} from 'react-icons/fi';
import { LuLeaf, LuSparkles, LuStore, LuUtensils } from 'react-icons/lu';
import { useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { FoodCard } from '../components/FoodCard';
import { apiRequest } from '../services/api';
import { RootState } from '../store/store';
import { FoodListingView, ImpactResponse, RegularMenuItem, Restaurant } from '../types/api';

const MIND_CATEGORIES = [
  { name: 'Biryani', img: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=300' },
  { name: 'Pizza', img: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=300' },
  { name: 'Burgers', img: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=300' },
  { name: 'North Indian', img: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=300' },
  { name: 'South Indian', img: 'https://images.unsplash.com/photo-1630383249896-424e482df921?w=300' },
  { name: 'Thali', img: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=300' },
  { name: 'Chinese', img: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?w=300' },
  { name: 'Street Food', img: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=300' },
  { name: 'Desserts', img: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?w=300' },
  { name: 'Bakery', img: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=300' },
  { name: 'Beverages', img: 'https://images.unsplash.com/photo-1544145945-f90425340c7e?w=300' },
  { name: 'Healthy Food', img: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=300' },
  { name: 'Festival Meals', img: 'https://images.unsplash.com/photo-1543589077-47d81606c1bf?w=300' },
  { name: 'Surprise Boxes', img: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=300' },
];

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { selectedArea, token } = useSelector((s: RootState) => s.auth);
  const [search, setSearch] = useState('');
  const [listings, setListings] = useState<FoodListingView[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [menuPreview, setMenuPreview] = useState<(RegularMenuItem & { restaurantName: string })[]>([]);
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

        if (rRes.restaurants[0]) {
          const detail = await apiRequest<{ menuItems: RegularMenuItem[] }>(
            `/restaurants/${rRes.restaurants[0].id}`,
            { token }
          );
          if (active) {
            setMenuPreview(
              detail.menuItems.map((m) => ({ ...m, restaurantName: rRes.restaurants[0].name }))
            );
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [selectedArea, token]);

  const festivalHero = listings.find((l) => l.listingType === 'FESTIVAL_SURPLUS');
  const surpriseBoxes = listings.filter((l) => l.listingType === 'SURPRISE_BOX');
  const under99 = listings.filter((l) => l.livePrice <= 99);
  const takeawayDeals = listings.filter((l) => l.feasibility.takeawayEligible);

  const showToast = (title: string) => {
    setToast(title);
    setTimeout(() => setToast(null), 2400);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-6">
      {toast && (
        <div className="fixed bottom-20 right-5 z-50 rounded-xl bg-primary-dark px-4 py-3 text-xs font-bold text-white shadow-lg md:bottom-6">
          Added "{toast}" to cart
        </div>
      )}

      {/* 2. Balanced Two-Column Hero Section */}
      <section className="grid items-center gap-8 rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-sm md:grid-cols-2 md:p-10">
        <div className="space-y-5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-light px-3 py-1 text-xs font-bold text-primary-dark">
            <LuLeaf className="h-3.5 w-3.5 text-primary" />
            Fresh Meals & Surplus Rescue in Pune
          </span>

          <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-ink md:text-5xl">
            Good Food. Great Prices. Zero Waste.
          </h1>

          <p className="max-w-lg text-sm leading-relaxed text-muted md:text-base">
            Order freshly cooked dishes from top Pune kitchens or rescue safe, unserved surplus
            meals at up to 75% off — with doorstep delivery, instant takeaway QR, and NGO support.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              navigate(`/marketplace?search=${encodeURIComponent(search)}`);
            }}
            className="flex items-center gap-2 rounded-2xl border border-[#E5E7EB] bg-canvas p-1.5 focus-within:border-primary"
          >
            <FiSearch className="ml-2.5 h-4 w-4 shrink-0 text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search biryani, bakery box, thali, Koregaon Park..."
              className="w-full bg-transparent py-2 text-sm text-ink focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-dark"
            >
              Search
            </button>
          </form>

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to="/marketplace"
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-primary-dark"
            >
              Explore Rescue Food <FiArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/regular-food"
              className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-5 py-3 text-sm font-bold text-ink transition hover:border-primary hover:text-primary"
            >
              Order Fresh Food
            </Link>
          </div>
        </div>

        <div className="relative">
          <div className="grid grid-cols-2 gap-3">
            <img
              src="https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=600"
              alt="Indian gourmet meal platter"
              className="h-56 w-full rounded-2xl object-cover shadow-sm md:h-64"
            />
            <img
              src="https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=600"
              alt="Puneri thali meal"
              className="mt-6 h-56 w-full rounded-2xl object-cover shadow-sm md:h-64"
            />
          </div>
          <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-2xl border border-[#E5E7EB] bg-white/95 px-4 py-2.5 shadow-md backdrop-blur">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-secondary-light text-secondary">
              <FiShield className="h-4 w-4" />
            </span>
            <div className="text-xs">
              <div className="font-bold text-ink">Save up to 75%</div>
              <div className="text-[11px] text-muted">
                {impact?.measured.totalMealsRescued ?? 0} meals rescued in Pune
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Food Service Categories */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Link
          to="/marketplace"
          className="flex items-center gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm transition hover:border-primary"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-light text-primary">
            <LuLeaf className="h-5 w-5" />
          </span>
          <div>
            <div className="text-sm font-bold text-ink">Surplus Rescue</div>
            <div className="text-xs text-muted">Daily chef savings</div>
          </div>
        </Link>
        <Link
          to="/regular-food"
          className="flex items-center gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm transition hover:border-primary"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-secondary-light text-secondary">
            <LuUtensils className="h-5 w-5" />
          </span>
          <div>
            <div className="text-sm font-bold text-ink">Regular Menus</div>
            <div className="text-xs text-muted">Freshly prepared</div>
          </div>
        </Link>
        <Link
          to="/festivals"
          className="flex items-center gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm transition hover:border-primary"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <LuSparkles className="h-5 w-5" />
          </span>
          <div>
            <div className="text-sm font-bold text-ink">Festival Meals</div>
            <div className="text-xs text-muted">Christmas & Events</div>
          </div>
        </Link>
        <Link
          to="/marketplace?listingType=SURPRISE_BOX"
          className="flex items-center gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm transition hover:border-primary"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-primary-dark">
            <FiGift className="h-5 w-5" />
          </span>
          <div>
            <div className="text-sm font-bold text-ink">Surprise Boxes</div>
            <div className="text-xs text-muted">Curated assortments</div>
          </div>
        </Link>
      </section>

      {/* 4. Live Rescue Deals Near You */}
      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-ink">
              Live Rescue Deals Near You
            </h2>
            <p className="text-sm text-muted">
              Verified unserved meals in {selectedArea} with real-time pickup countdowns
            </p>
          </div>
          <Link to="/marketplace" className="text-sm font-semibold text-primary hover:underline">
            See all →
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((k) => (
              <div key={k} className="h-80 animate-pulse rounded-2xl bg-emerald-950/5" />
            ))}
          </div>
        ) : listings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E5E7EB] bg-white p-8 text-center text-sm text-muted">
            No active surplus deals in {selectedArea} right now. Switch area to All Pune.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {listings.slice(0, 4).map((item) => (
              <FoodCard key={item.id} listing={item} onAdded={showToast} />
            ))}
          </div>
        )}
      </section>

      {/* 5. What's on your mind? (Circular Image Carousel) */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold text-ink">What’s on your mind?</h2>
        <div className="flex gap-4 overflow-x-auto pb-2">
          {MIND_CATEGORIES.map((cat) => (
            <button
              key={cat.name}
              type="button"
              onClick={() => navigate(`/marketplace?search=${encodeURIComponent(cat.name)}`)}
              className="group flex shrink-0 flex-col items-center gap-2"
            >
              <div className="h-20 w-20 overflow-hidden rounded-full border-2 border-transparent bg-white p-0.5 shadow-sm transition group-hover:border-primary">
                <img
                  src={cat.img}
                  alt={cat.name}
                  loading="lazy"
                  className="h-full w-full rounded-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <span className="text-xs font-semibold text-ink group-hover:text-primary">
                {cat.name}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* 6. Customer-Friendly Festival Special Offer */}
      <section className="grid items-center gap-6 overflow-hidden rounded-3xl border border-orange-200 bg-gradient-to-r from-orange-50 via-amber-50 to-white p-6 shadow-sm md:grid-cols-3 md:p-8">
        <div className="space-y-3 md:col-span-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-secondary shadow-sm">
            <FiGift className="h-3.5 w-3.5" /> Seasonal Celebration Special
          </span>
          <h2 className="font-display text-2xl font-extrabold text-ink md:text-3xl">
            Christmas Feast Rescue — Celebrate More, Waste Less.
          </h2>
          <p className="max-w-2xl text-sm text-ink/75">
            Enjoy festive plum cakes and banquet meal boxes from Pune Christmas gatherings at
            generous community discounts. Available for doorstep delivery or quick takeaway pickup.
          </p>
          {festivalHero && (
            <div className="flex flex-wrap gap-4 text-xs font-semibold text-ink">
              <span className="rounded-lg bg-white px-3 py-1.5 shadow-sm">
                {festivalHero.availableQuantity} meals available
              </span>
              <span className="rounded-lg bg-white px-3 py-1.5 text-secondary shadow-sm">
                {festivalHero.discountPercent}% OFF (₹{festivalHero.livePrice})
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 shadow-sm">
                <FiMapPin className="h-3.5 w-3.5 text-primary" /> {festivalHero.location.area}
              </span>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/festivals"
              className="inline-flex items-center gap-2 rounded-xl bg-secondary px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-orange-600"
            >
              Explore Festival Meals <FiArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/showcase"
              className="text-xs font-semibold text-primary-dark underline-offset-4 hover:underline"
            >
              View Judge & Technical Showcase →
            </Link>
          </div>
        </div>
        <img
          src="https://images.unsplash.com/photo-1543589077-47d81606c1bf?w=700"
          alt="Christmas festive meal"
          className="h-52 w-full rounded-2xl object-cover shadow-sm"
        />
      </section>

      {/* 7. Popular Restaurants Near You */}
      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-ink">Popular Restaurants Near You</h2>
            <p className="text-sm text-muted">Verified FSSAI-registered Pune kitchens</p>
          </div>
          <Link to="/regular-food" className="text-sm font-semibold text-primary hover:underline">
            Browse all →
          </Link>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          {restaurants.map((rest) => (
            <Link
              key={rest.id}
              to={`/restaurants/${rest.id}`}
              className="flex flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm transition hover:shadow-md sm:flex-row"
            >
              <img
                src={rest.imageUrl}
                alt={rest.name}
                className="h-44 w-full object-cover sm:h-auto sm:w-44"
              />
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-bold text-ink">{rest.name}</h3>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-primary-light px-2 py-0.5 text-xs font-bold text-primary-dark">
                      <FiStar className="h-3 w-3 fill-current" /> {rest.rating}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted">{rest.cuisines.join(' • ')}</p>
                  <p className="mt-2 line-clamp-2 text-xs text-ink/75">{rest.description}</p>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-[#E5E7EB] pt-2.5 text-xs text-muted">
                  <span className="inline-flex items-center gap-1">
                    <FiMapPin className="h-3.5 w-3.5 text-primary" /> {rest.location.area}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <FiClock className="h-3.5 w-3.5" /> ~{rest.avgPrepMinutes + 12} mins
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 8. Regular Food Recommendations & 9. Surprise Boxes & 10. Under ₹99 & 11. Best Takeaway */}
      <section className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-ink">Regular Fresh Recommendations</h3>
            <Link to="/regular-food" className="text-xs font-semibold text-primary hover:underline">
              Order fresh →
            </Link>
          </div>
          <div className="space-y-3">
            {menuPreview.map((item) => (
              <Link
                key={item.id}
                to={`/restaurants/${item.restaurantId}`}
                className="flex items-center gap-3 rounded-xl border border-[#E5E7EB] p-2.5 transition hover:border-primary"
              >
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="h-14 w-14 rounded-xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold text-ink">{item.name}</div>
                  <div className="text-xs text-muted">{item.restaurantName}</div>
                </div>
                <span className="font-display text-sm font-extrabold text-primary-dark">
                  ₹{item.price}
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-ink">
              Meals Under ₹99 & Surprise Boxes
            </h3>
            <Link to="/marketplace" className="text-xs font-semibold text-primary hover:underline">
              View deals →
            </Link>
          </div>
          <div className="space-y-3">
            {[...under99, ...surpriseBoxes].slice(0, 3).map((item) => (
              <Link
                key={item.id}
                to={`/food/${item.id}`}
                className="flex items-center gap-3 rounded-xl border border-[#E5E7EB] p-2.5 transition hover:border-primary"
              >
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="h-14 w-14 rounded-xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold text-ink">{item.title}</div>
                  <div className="text-xs text-muted">
                    {item.sellerName} • {item.availableQuantity} left
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-display text-sm font-extrabold text-primary-dark">
                    ₹{item.livePrice}
                  </div>
                  <div className="text-[11px] font-semibold text-secondary">
                    {item.discountPercent}% off
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 11. Best Takeaway Deals */}
      {takeawayDeals.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold text-ink">Best Takeaway Deals</h2>
              <p className="text-sm text-muted">Skip delivery fees with instant QR pickup</p>
            </div>
            <Link
              to="/marketplace?fulfillment=TAKEAWAY"
              className="text-sm font-semibold text-primary hover:underline"
            >
              All takeaway →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {takeawayDeals.slice(0, 4).map((item) => (
              <FoodCard key={item.id} listing={item} onAdded={showToast} />
            ))}
          </div>
        </section>
      )}

      {/* 12. How FeastSave Works */}
      <section className="rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-sm md:p-8">
        <h2 className="text-center font-display text-2xl font-bold text-ink">How FeastSave Works</h2>
        <div className="mt-6 grid gap-6 md:grid-cols-3">
          <div className="rounded-2xl bg-canvas p-5">
            <FiSearch className="h-6 w-6 text-primary" />
            <h3 className="mt-3 font-display text-base font-bold">1. Discover Verified Meals</h3>
            <p className="mt-1 text-xs text-muted">
              Browse freshly cooked menus or surplus rescue batches with clear preparation times and
              safety deadlines.
            </p>
          </div>
          <div className="rounded-2xl bg-canvas p-5">
            <FiShoppingBag className="h-6 w-6 text-secondary" />
            <h3 className="mt-3 font-display text-base font-bold">2. Choose Delivery or Takeaway</h3>
            <p className="mt-1 text-xs text-muted">
              Track your delivery partner live on the map with in-app chat, or collect at the
              kitchen using a single-use QR pass.
            </p>
          </div>
          <div className="rounded-2xl bg-canvas p-5">
            <LuLeaf className="h-6 w-6 text-primary" />
            <h3 className="mt-3 font-display text-base font-bold">3. Reduce Waste & Save</h3>
            <p className="mt-1 text-xs text-muted">
              Every completed rescue saves money, recovers kitchen revenue, and channels unclaimed
              food safely to verified Pune NGOs.
            </p>
          </div>
        </div>
      </section>

      {/* 13. Environmental Impact & 14. Become a Partner */}
      <section className="grid gap-6 md:grid-cols-2">
        <div className="rounded-3xl border border-[#E5E7EB] bg-primary-dark p-6 text-white shadow-sm">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
            Community Impact
          </span>
          <h2 className="mt-2 font-display text-2xl font-extrabold">
            {impact?.measured.totalMealsRescued ?? 0} Meals Rescued Across Pune
          </h2>
          <p className="mt-2 text-xs text-emerald-100/90">
            Estimated {impact?.estimated.foodWasteAvoidedKg ?? 0} kg food waste and{' '}
            {impact?.estimated.co2eAvoidedKg ?? 0} kg CO2e emissions avoided from completed rescues.
          </p>
          <Link
            to="/impact"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-primary-dark"
          >
            View Impact Dashboard <FiArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="flex flex-col justify-between rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-sm">
          <div>
            <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-secondary">
              <LuStore className="h-3.5 w-3.5" /> For Kitchens, Caterers & NGOs
            </span>
            <h2 className="mt-2 font-display text-2xl font-extrabold text-ink">
              Become a FeastSave Partner
            </h2>
            <p className="mt-2 text-xs text-muted">
              Turn end-of-day surplus into recovered revenue, manage regular menus, or receive
              verified surplus donations for your community.
            </p>
          </div>
          <div className="mt-4 flex gap-3">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-4 py-2.5 text-xs font-bold text-white hover:bg-orange-600"
            >
              <FiTruck className="h-3.5 w-3.5" /> Partner Sign Up
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
