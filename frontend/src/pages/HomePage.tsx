import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronRight,
  Clock,
  Gift,
  HandHeart,
  Leaf,
  MapPin,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Truck,
  Utensils,
} from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { FoodCard } from '../components/FoodCard';
import {
  EmptyState,
  LoadingSkeleton,
  RestaurantCard,
  SearchBar,
} from '../components/ui';
import { apiRequest } from '../services/api';
import { RootState, setSelectedArea } from '../store/store';
import { FoodListingView, ImpactResponse, RegularMenuItem, Restaurant } from '../types/api';

const MIND_CATEGORIES = [
  {
    name: 'Biryani',
    img: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=300&q=80',
  },
  {
    name: 'Pizza',
    img: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=300&q=80',
  },
  {
    name: 'Burgers',
    img: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=300&q=80',
  },
  {
    name: 'North Indian',
    img: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=300&q=80',
  },
  {
    name: 'South Indian',
    img: 'https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&w=300&q=80',
  },
  {
    name: 'Thali',
    img: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=300&q=80',
  },
  {
    name: 'Chinese',
    img: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=300&q=80',
  },
  {
    name: 'Street Food',
    img: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=300&q=80',
  },
  {
    name: 'Desserts',
    img: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=300&q=80',
  },
  {
    name: 'Bakery',
    img: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=300&q=80',
  },
  {
    name: 'Beverages',
    img: 'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=300&q=80',
  },
  {
    name: 'Healthy Food',
    img: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=300&q=80',
  },
  {
    name: 'Festival Meals',
    img: 'https://images.unsplash.com/photo-1543589077-47d81606c1bf?auto=format&fit=crop&w=300&q=80',
  },
  {
    name: 'Surprise Boxes',
    img: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=300&q=80',
  },
];

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { selectedArea, token, recentSearches } = useSelector((s: RootState) => s.auth);
  const [search, setSearch] = useState('');
  const [listings, setListings] = useState<FoodListingView[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [menuPreview, setMenuPreview] = useState<(RegularMenuItem & { restaurantName: string })[]>(
    []
  );
  const [impact, setImpact] = useState<ImpactResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const carouselRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const areaQuery =
          selectedArea !== 'All Pune' ? `?area=${encodeURIComponent(selectedArea)}` : '';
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
      } catch {
        // leave empty states visible gracefully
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
  const bestDeals = [...listings].sort((a, b) => b.discountPercent - a.discountPercent);
  const surpriseBoxes = listings.filter((l) => l.listingType === 'SURPRISE_BOX');
  const under99 = listings.filter((l) => l.livePrice <= 99);
  const bakeryDeals = listings.filter(
    (l) =>
      l.listingType === 'BAKERY_SURPLUS' ||
      l.category.toLowerCase().includes('bak') ||
      l.category.toLowerCase().includes('dessert')
  );
  const takeawayDeals = listings.filter((l) => l.feasibility.takeawayEligible);

  const showToast = (title: string) => {
    setToast(title);
    setTimeout(() => setToast(null), 2400);
  };

  const handleCategoryClick = (name: string) => {
    if (name === 'Festival Meals') {
      navigate('/marketplace?listingType=FESTIVAL_SURPLUS');
      return;
    }
    if (name === 'Surprise Boxes') {
      navigate('/marketplace?listingType=SURPRISE_BOX');
      return;
    }
    navigate(`/marketplace?search=${encodeURIComponent(name)}`);
  };

  return (
    <div className="bg-white">
      {toast && (
        <div className="fixed bottom-20 right-5 z-50 rounded-xl bg-[#1C1C1C] px-4 py-3 text-xs font-semibold text-white shadow-elevated md:bottom-6">
          Added &ldquo;{toast}&rdquo; to cart
        </div>
      )}

      {/* 1. HERO SECTION */}
      <section className="border-b border-[#E8E8E8] bg-gradient-to-b from-[#FFF0F1]/55 via-white to-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-10 lg:grid-cols-12 lg:py-14">
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E23744]/20 bg-[#FFF0F1] px-3.5 py-1 text-xs font-semibold text-[#E23744]">
              <Leaf className="h-3.5 w-3.5 text-[#24963F]" />
              Good Food Deserves a Second Chance • {selectedArea}
            </div>

            <h1 className="font-display text-4xl font-extrabold leading-[1.12] tracking-tight text-[#1C1C1C] sm:text-5xl">
              Great Food. Greater Savings.{' '}
              <span className="text-[#E23744]">Zero Unnecessary Waste.</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#696969]">
              Discover delicious surplus meals from trusted restaurants and festival organizers at
              incredible discounts. Safe, FSSAI-traceable food delivered to your door or ready for
              quick takeaway.
            </p>

            <SearchBar
              value={search}
              onChange={setSearch}
              selectedArea={selectedArea}
              onAreaChange={(area) => dispatch(setSelectedArea(area))}
              showLocationDivider
              recentSearches={recentSearches}
              onSubmit={(term) =>
                navigate(
                  term.trim()
                    ? `/marketplace?search=${encodeURIComponent(term.trim())}`
                    : '/marketplace'
                )
              }
            />

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/marketplace"
                className="inline-flex items-center gap-2 rounded-xl bg-[#E23744] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#CB202D]"
              >
                Explore Food Near You
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login?mode=register"
                className="inline-flex items-center gap-2 rounded-xl border border-[#E8E8E8] bg-white px-6 py-3 text-sm font-semibold text-[#1C1C1C] transition hover:border-[#E23744]/40 hover:bg-[#FFF0F1]"
              >
                <Store className="h-4 w-4 text-[#E23744]" />
                Partner With Us
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-2 text-xs text-[#696969]">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <ShieldCheck className="h-4 w-4 text-[#24963F]" /> FSSAI Verified Kitchens
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Clock className="h-4 w-4 text-[#E23744]" /> Live Safe Pickup Windows
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <HandHeart className="h-4 w-4 text-[#24963F]" /> Unsold Surplus Goes to NGOs
              </span>
            </div>
          </div>

          <div className="relative lg:col-span-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-4">
                <div className="relative overflow-hidden rounded-2xl border border-[#E8E8E8] shadow-card">
                  <img
                    src="https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=800&q=80"
                    alt="Indian meal platter"
                    className="h-48 w-full object-cover sm:h-56"
                  />
                  <span className="absolute bottom-3 left-3 rounded-lg bg-[#E23744] px-2.5 py-1 text-xs font-bold text-white shadow">
                    Up to 80% OFF
                  </span>
                </div>
                <div className="rounded-2xl border border-[#E8E8E8] bg-white p-4 shadow-card">
                  <div className="text-xs font-medium text-[#696969]">Community Food Rescued</div>
                  <div className="mt-1 font-display text-2xl font-bold text-[#24963F]">
                    {impact?.measured.totalMealsRescued ?? 0} Meals
                  </div>
                  <div className="text-[11px] text-[#696969]">
                    ₹{impact?.measured.customerMoneySavedInr ?? 0} saved by Pune diners
                  </div>
                </div>
              </div>
              <div className="space-y-4 pt-6">
                <div className="relative overflow-hidden rounded-2xl border border-[#E8E8E8] shadow-card">
                  <img
                    src="https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80"
                    alt="Fresh aromatic biryani"
                    className="h-44 w-full object-cover sm:h-52"
                  />
                  <span className="absolute bottom-3 left-3 rounded-lg bg-[#24963F] px-2.5 py-1 text-xs font-bold text-white shadow">
                    Save Food. Save Money.
                  </span>
                </div>
                <div className="relative overflow-hidden rounded-2xl border border-[#E8E8E8] shadow-card">
                  <img
                    src="https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80"
                    alt="Artisanal bakery rescue"
                    className="h-32 w-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-14 px-4 py-10">
        {/* 2. SERVICE MODE TABS */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              to: '/marketplace',
              title: 'Rescue Surplus Deals',
              sub: '40–80% off same-day safe food',
              icon: <Leaf className="h-5 w-5 text-[#24963F]" />,
              badge: 'Hot Deals',
            },
            {
              to: '/regular-food',
              title: 'Order Fresh Regular Food',
              sub: 'Full restaurant menus at menu price',
              icon: <Utensils className="h-5 w-5 text-[#E23744]" />,
            },
            {
              to: '/festivals',
              title: 'Festival & Wedding Feasts',
              sub: 'Celebrate More, Waste Less',
              icon: <Sparkles className="h-5 w-5 text-[#F5A623]" />,
            },
            {
              to: '/marketplace?listingType=SURPRISE_BOX',
              title: 'Surprise Rescue Boxes',
              sub: 'Chef-curated daily bakery & meal packs',
              icon: <Gift className="h-5 w-5 text-[#E23744]" />,
            },
          ].map((item) => (
            <Link
              key={item.title}
              to={item.to}
              className="group flex items-start gap-3.5 rounded-2xl border border-[#E8E8E8] bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:border-[#E23744]/40 hover:shadow-elevated"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F8F8F8] group-hover:bg-[#FFF0F1]">
                {item.icon}
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-sm font-bold text-[#1C1C1C] group-hover:text-[#E23744]">
                  {item.title}
                </h2>
                <p className="mt-0.5 text-xs text-[#696969]">{item.sub}</p>
              </div>
            </Link>
          ))}
        </section>

        {/* 3. CIRCULAR FOOD CATEGORIES CAROUSEL */}
        <section className="relative">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#1C1C1C]">
                Inspiration for your next meal
              </h2>
              <p className="text-sm text-[#696969]">
                Tap any cuisine or category to filter live restaurant and rescue deals
              </p>
            </div>
            <button
              type="button"
              onClick={() => carouselRef.current?.scrollBy({ left: 320, behavior: 'smooth' })}
              aria-label="Scroll categories right"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E8E8E8] bg-white text-[#1C1C1C] shadow-card hover:border-[#E23744] hover:text-[#E23744]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div
            ref={carouselRef}
            className="no-scrollbar flex gap-5 overflow-x-auto pb-2"
          >
            {MIND_CATEGORIES.map((cat) => (
              <button
                key={cat.name}
                type="button"
                onClick={() => handleCategoryClick(cat.name)}
                className="group flex shrink-0 flex-col items-center gap-2.5 text-center"
              >
                <div className="h-28 w-28 overflow-hidden rounded-full border-2 border-transparent bg-[#F8F8F8] shadow-card transition group-hover:scale-105 group-hover:border-[#E23744]">
                  <img
                    src={cat.img}
                    alt={cat.name}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </div>
                <span className="text-xs font-semibold text-[#1C1C1C] group-hover:text-[#E23744]">
                  {cat.name}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* 4. TODAY'S BEST DEALS / LIVE RESCUE DEALS */}
        <section>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#E23744]">
                Rescue a Meal, Make a Difference
              </span>
              <h2 className="mt-0.5 font-display text-2xl font-bold text-[#1C1C1C]">
                Today&apos;s Best Deals in {selectedArea}
              </h2>
            </div>
            <Link
              to="/marketplace"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#E23744] hover:underline"
            >
              View all rescue deals <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          {loading ? (
            <LoadingSkeleton count={4} variant="card" />
          ) : bestDeals.length === 0 ? (
            <EmptyState
              title="No active surplus deals right now"
              description="Check back soon or browse freshly prepared regular restaurant menus."
              actionLabel="Browse Regular Food"
              onAction={() => navigate('/regular-food')}
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {bestDeals.slice(0, 8).map((l) => (
                <FoodCard key={l.id} listing={l} onAdded={showToast} />
              ))}
            </div>
          )}
        </section>

        {/* 5. FESTIVAL SPECIAL BANNER */}
        {festivalHero && (
          <section className="overflow-hidden rounded-3xl border border-[#E8E8E8] bg-[#1C1C1C] text-white shadow-elevated">
            <div className="grid items-center md:grid-cols-12">
              <div className="space-y-4 p-8 md:col-span-7">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E23744] px-3 py-1 text-xs font-bold text-white">
                  <Sparkles className="h-3.5 w-3.5" /> Celebrate More, Waste Less
                </span>
                <h2 className="font-display text-3xl font-extrabold leading-tight">
                  Christmas Feast Rescue — {festivalHero.title}
                </h2>
                <p className="text-sm text-white/80">
                  Fresh unserved banquet trays from {festivalHero.sellerName} in{' '}
                  {festivalHero.location.area}. Save {festivalHero.discountPercent}% per box, with
                  delivery &amp; takeaway available before safe pickup closes.
                </p>
                <div className="flex flex-wrap gap-3 text-xs font-semibold">
                  <span className="rounded-lg bg-white/10 px-3 py-1.5">
                    {festivalHero.availableQuantity} meals available
                  </span>
                  <span className="rounded-lg bg-[#24963F] px-3 py-1.5">
                    ₹{festivalHero.livePrice} (was ₹{festivalHero.originalPrice})
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5">
                    <MapPin className="h-3.5 w-3.5" /> {festivalHero.location.area}
                  </span>
                </div>
                <div className="pt-2">
                  <Link
                    to="/festivals"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#E23744] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#CB202D]"
                  >
                    Explore Festival Meals <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
              <div className="h-64 md:col-span-5 md:h-full">
                <img
                  src={festivalHero.imageUrl}
                  alt={festivalHero.title}
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </section>
        )}

        {/* 6. RESTAURANTS NEAR YOU */}
        <section>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#1C1C1C]">
                Popular Restaurants Near You
              </h2>
              <p className="text-sm text-[#696969]">
                Order freshly prepared regular menus or rescue end-of-day surplus trays
              </p>
            </div>
            <Link
              to="/regular-food"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#E23744] hover:underline"
            >
              All restaurants <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {restaurants.map((rest) => {
              const restSurplus = listings.filter((l) => l.sellerId === rest.id);
              const maxDiscount = restSurplus.reduce(
                (max, item) => Math.max(max, item.discountPercent),
                0
              );
              return (
                <RestaurantCard
                  key={rest.id}
                  restaurant={rest}
                  offerLabel={maxDiscount > 0 ? `UP TO ${maxDiscount}% OFF` : undefined}
                  surplusCount={restSurplus.length}
                />
              );
            })}
          </div>
        </section>

        {/* 7. CURATED COLLECTIONS: SURPRISE BOXES, UNDER ₹99, BAKERY & TAKEAWAY */}
        {(under99.length > 0 || surpriseBoxes.length > 0 || bakeryDeals.length > 0) && (
          <section className="space-y-8">
            {under99.length > 0 && (
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-display text-xl font-bold text-[#1C1C1C]">
                    Pocket-Friendly Meals Under ₹99
                  </h2>
                  <Link
                    to="/marketplace?maxPrice=99"
                    className="text-xs font-semibold text-[#E23744] hover:underline"
                  >
                    See all &rarr;
                  </Link>
                </div>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {under99.slice(0, 4).map((item) => (
                    <FoodCard key={item.id} listing={item} onAdded={showToast} />
                  ))}
                </div>
              </div>
            )}

            {surpriseBoxes.length > 0 && (
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-display text-xl font-bold text-[#1C1C1C]">
                    Surprise Rescue Boxes &amp; Bakery Deals
                  </h2>
                  <Link
                    to="/marketplace?listingType=SURPRISE_BOX"
                    className="text-xs font-semibold text-[#E23744] hover:underline"
                  >
                    Explore boxes &rarr;
                  </Link>
                </div>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {(surpriseBoxes.length >= 2 ? surpriseBoxes : [...surpriseBoxes, ...bakeryDeals])
                    .slice(0, 4)
                    .map((item) => (
                      <FoodCard key={item.id} listing={item} onAdded={showToast} />
                    ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* 8. REGULAR FRESH FOOD PREVIEW */}
        {menuPreview.length > 0 && (
          <section>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-[#1C1C1C]">
                  Freshly Prepared Menu Favorites
                </h2>
                <p className="text-xs text-[#696969]">
                  Regular restaurant dishes from {menuPreview[0].restaurantName}
                </p>
              </div>
              <Link
                to="/regular-food"
                className="text-xs font-semibold text-[#E23744] hover:underline"
              >
                Explore full menu &rarr;
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {menuPreview.slice(0, 4).map((item) => (
                <Link
                  key={item.id}
                  to={`/restaurants/${item.restaurantId}`}
                  className="flex flex-col overflow-hidden rounded-2xl border border-[#E8E8E8] bg-white p-3 shadow-card transition hover:shadow-elevated"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    loading="lazy"
                    className="h-36 w-full rounded-xl object-cover"
                  />
                  <div className="mt-3 flex flex-1 flex-col justify-between">
                    <div>
                      <div className="text-[11px] font-semibold text-[#24963F]">
                        {item.category} • {item.dietaryType}
                      </div>
                      <h3 className="mt-0.5 font-display text-sm font-bold text-[#1C1C1C]">
                        {item.name}
                      </h3>
                    </div>
                    <div className="mt-2 flex items-center justify-between pt-2 border-t border-[#F0F0F0]">
                      <span className="font-display text-base font-bold text-[#1C1C1C]">
                        ₹{item.price}
                      </span>
                      <span className="text-xs font-semibold text-[#E23744]">Order &rarr;</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* 9. HOW FEASTSAVE WORKS & SUSTAINABILITY + NGO RESCUE */}
        <section className="rounded-3xl border border-[#E8E8E8] bg-[#F8F8F8] p-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#24963F]">
                How FeastSave Works
              </span>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#1C1C1C]">
                From Surplus Kitchens to Happy Tables &amp; Community NGOs
              </h2>
            </div>
            <span className="text-xs font-semibold text-[#696969]">
              {takeawayDeals.length} takeaway-eligible deals active right now
            </span>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {[
              {
                step: '01',
                title: 'Verified Kitchens List Safe Surplus',
                desc: 'Restaurants, bakeries, and event caterers list fresh surplus batches with FSSAI metadata, storage temperatures, and pickup deadlines.',
                icon: <ShieldCheck className="h-5 w-5 text-[#24963F]" />,
              },
              {
                step: '02',
                title: 'Diners Rescue at 40–80% Off',
                desc: 'Choose doorstep delivery (when deadline-feasible) or single-use QR takeaway at heavily discounted transparent prices.',
                icon: <ShoppingBag className="h-5 w-5 text-[#E23744]" />,
              },
              {
                step: '03',
                title: 'Unsold Meals Match Verified NGOs',
                desc: 'Before the donation cutoff, unpurchased surplus is atomically matched to nearby verified NGOs so safe food nourishes communities.',
                icon: <Truck className="h-5 w-5 text-[#24963F]" />,
              },
            ].map((card) => (
              <div
                key={card.step}
                className="rounded-2xl border border-[#E8E8E8] bg-white p-6 shadow-card"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F8F8F8]">
                    {card.icon}
                  </span>
                  <span className="font-display text-lg font-extrabold text-[#E8E8E8]">
                    {card.step}
                  </span>
                </div>
                <h3 className="mt-4 font-display text-base font-bold text-[#1C1C1C]">
                  {card.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#696969]">{card.desc}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#24963F]/20 bg-[#EAF7EE] p-6">
            <div>
              <h3 className="font-display text-lg font-bold text-[#1C1C1C]">
                Own a restaurant, bakery, or catering kitchen in Pune?
              </h3>
              <p className="mt-1 text-xs text-[#696969]">
                Recover revenue from daily surplus, connect with local NGOs, and track verified food
                waste prevention metrics.
              </p>
            </div>
            <div className="flex gap-3">
              <Link
                to="/impact"
                className="rounded-xl border border-[#24963F] bg-white px-4 py-2.5 text-xs font-semibold text-[#24963F] hover:bg-[#24963F] hover:text-white"
              >
                View Live Impact
              </Link>
              <Link
                to="/login?mode=register"
                className="rounded-xl bg-[#E23744] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#CB202D]"
              >
                Partner With Us
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
