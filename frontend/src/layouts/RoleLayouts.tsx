import React, { useState } from 'react';
import {
  AlertCircle,
  AlertOctagon,
  BarChart2,
  Bike,
  Bot,
  Calendar,
  CheckSquare,
  ChevronDown,
  Gift,
  HandHeart,
  Headphones,
  Heart,
  Home,
  Layers,
  LayoutDashboard,
  Leaf,
  LogOut,
  Menu,
  Package,
  PlusCircle,
  QrCode,
  Search,
  Settings,
  Shield,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Truck,
  User,
  UserCheck,
  Utensils,
  X,
} from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { NotificationDropdown } from '../components/NotificationCenter';
import { getHomeRouteForRole } from '../components/ProtectedRoute';
import { SupportAssistDrawer } from '../components/SupportAssistDrawer';
import { DashboardNavItem, LocationSelector, RoleBasedLayout } from '../components/ui';
import { getSharedSocket } from '../hooks/useSocket';
import { logout, resetNotifications, RootState, setSelectedArea } from '../store/store';

function useAccountActions() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const handleLogout = () => {
    const s = getSharedSocket(null);
    s?.disconnect();
    dispatch(resetNotifications());
    dispatch(logout());
    navigate('/login');
  };
  return { handleLogout };
}

/* ============================================================================
 * 1 & 2. PUBLIC & CUSTOMER LAYOUTS (Zomato-inspired White + #E23744)
 * ============================================================================ */
export const CustomerOrPublicLayout: React.FC = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, selectedArea } = useSelector((s: RootState) => s.auth);
  const cartItems = useSelector((s: RootState) => s.cart.items);
  const cartCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);
  const { handleLogout } = useAccountActions();
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');

  const navCls = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-[#FFF0F1] text-[#E23744] font-semibold'
        : 'text-[#1C1C1C]/80 hover:text-[#E23744] hover:bg-[#F8F8F8]'
    }`;

  const isPartner = Boolean(user && user.role !== 'CUSTOMER');

  const handleHeaderSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickQuery.trim();
    navigate(q ? `/marketplace?search=${encodeURIComponent(q)}` : '/marketplace');
  };

  return (
    <div className="flex min-h-screen flex-col bg-white pb-16 text-[#1C1C1C] md:pb-0">
      <header className="sticky top-0 z-40 border-b border-[#E8E8E8] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/" className="flex shrink-0 items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E23744] font-display text-sm font-extrabold text-white shadow-sm">
                FS
              </span>
              <div className="leading-tight">
                <span className="font-display text-lg font-extrabold tracking-tight text-[#1C1C1C]">
                  Feast<span className="text-[#E23744]">Save</span>
                </span>
                <span className="hidden text-[10px] font-medium text-[#24963F] sm:block">
                  Save Food. Save Money.
                </span>
              </div>
            </Link>

            <div className="hidden items-center rounded-xl border border-[#E8E8E8] bg-[#F8F8F8] px-2.5 py-1.5 lg:flex">
              <LocationSelector
                value={selectedArea}
                onChange={(area) => dispatch(setSelectedArea(area))}
              />
            </div>
          </div>

          <form
            onSubmit={handleHeaderSearch}
            className="hidden max-w-xs flex-1 items-center gap-2 rounded-xl border border-[#E8E8E8] bg-[#F8F8F8] px-3 py-1.5 xl:flex"
          >
            <Search className="h-4 w-4 shrink-0 text-[#696969]" />
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Search restaurants or dishes..."
              className="w-full bg-transparent text-xs text-[#1C1C1C] placeholder-[#696969] outline-none"
            />
          </form>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Customer navigation">
            <NavLink to="/" className={navCls}>
              Home
            </NavLink>
            <NavLink to="/marketplace" className={navCls}>
              Rescue Food
            </NavLink>
            <NavLink to="/regular-food" className={navCls}>
              Regular Food
            </NavLink>
            <NavLink to="/festivals" className={navCls}>
              <span className="inline-flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-[#E23744]" />
                Festivals
              </span>
            </NavLink>
            {user?.role === 'CUSTOMER' && (
              <NavLink to="/orders" className={navCls}>
                My Orders
              </NavLink>
            )}
            <NavLink to="/impact" className={navCls}>
              Impact
            </NavLink>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/marketplace')}
              aria-label="Search marketplace"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E8E8E8] bg-white text-[#1C1C1C] transition hover:border-[#E23744]/50 hover:text-[#E23744] xl:hidden"
            >
              <Search className="h-4 w-4" />
            </button>

            {user && <NotificationDropdown />}

            {(!user || user.role === 'CUSTOMER') && (
              <>
                <Link
                  to="/profile?tab=favorites"
                  aria-label="Favorites"
                  className="hidden h-9 w-9 items-center justify-center rounded-xl border border-[#E8E8E8] bg-white text-[#1C1C1C] transition hover:border-[#E23744]/50 hover:text-[#E23744] sm:flex"
                >
                  <Heart className="h-4 w-4" />
                </Link>
                <Link
                  to="/cart"
                  className="flex h-9 items-center gap-1.5 rounded-xl border border-[#E8E8E8] bg-white px-3 text-xs font-semibold text-[#1C1C1C] transition hover:border-[#E23744]/50"
                >
                  <ShoppingCart className="h-4 w-4 text-[#E23744]" />
                  <span className="hidden sm:inline">Cart</span>
                  {cartCount > 0 && (
                    <span className="rounded-full bg-[#E23744] px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {cartCount}
                    </span>
                  )}
                </Link>
              </>
            )}

            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((v) => !v)}
                  className="flex h-9 items-center gap-1.5 rounded-xl border border-[#E8E8E8] bg-white px-2.5 text-xs font-semibold text-[#1C1C1C] hover:border-[#E23744]/50"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E23744] text-[11px] font-bold text-white">
                    {user.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden max-w-[85px] truncate lg:inline">
                    {user.name.split(' ')[0]}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#696969]" />
                </button>
                {profileOpen && (
                  <div className="absolute right-0 z-50 mt-2 w-56 rounded-2xl border border-[#E8E8E8] bg-white p-2 shadow-elevated">
                    <div className="mb-1 border-b border-[#F0F0F0] px-3 py-2">
                      <div className="truncate text-xs font-bold text-[#1C1C1C]">{user.name}</div>
                      <div className="truncate text-[10px] text-[#696969]">{user.email}</div>
                    </div>
                    {isPartner ? (
                      <Link
                        to={getHomeRouteForRole(user.role)}
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 rounded-xl bg-[#FFF0F1] px-3 py-2 text-xs font-bold text-[#E23744]"
                      >
                        <LayoutDashboard className="h-3.5 w-3.5" /> Open Role Dashboard
                      </Link>
                    ) : (
                      <>
                        <Link
                          to="/profile"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#1C1C1C] hover:bg-[#F8F8F8]"
                        >
                          <User className="h-3.5 w-3.5 text-[#E23744]" /> My Profile
                        </Link>
                        <Link
                          to="/orders"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#1C1C1C] hover:bg-[#F8F8F8]"
                        >
                          <ShoppingBag className="h-3.5 w-3.5 text-[#E23744]" /> My Orders
                        </Link>
                        <Link
                          to="/profile?tab=favorites"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#1C1C1C] hover:bg-[#F8F8F8]"
                        >
                          <Heart className="h-3.5 w-3.5 text-[#E23744]" /> Favorites
                        </Link>
                        <Link
                          to="/impact"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#1C1C1C] hover:bg-[#F8F8F8]"
                        >
                          <Leaf className="h-3.5 w-3.5 text-[#24963F]" /> My Impact
                        </Link>
                        <Link
                          to="/support"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#1C1C1C] hover:bg-[#F8F8F8]"
                        >
                          <Headphones className="h-3.5 w-3.5 text-[#E23744]" /> Help &amp; Support
                        </Link>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        handleLogout();
                      }}
                      className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2]"
                    >
                      <LogOut className="h-3.5 w-3.5" /> Logout
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <Link
                  to="/login"
                  className="hidden rounded-xl px-3 py-2 text-xs font-semibold text-[#1C1C1C] hover:bg-[#F8F8F8] sm:inline-flex"
                >
                  Log in
                </Link>
                <Link
                  to="/login?mode=register"
                  className="flex h-9 items-center gap-1.5 rounded-xl bg-[#E23744] px-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#CB202D]"
                >
                  <User className="h-3.5 w-3.5" />
                  <span>Sign up</span>
                </Link>
              </div>
            )}

            <button
              type="button"
              aria-label="Toggle mobile menu"
              onClick={() => setMobileMenu((v) => !v)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E8E8E8] bg-white md:hidden"
            >
              {mobileMenu ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenu && (
          <div className="border-t border-[#E8E8E8] bg-white px-4 py-3 md:hidden">
            <div className="mb-3">
              <LocationSelector
                value={selectedArea}
                onChange={(area) => dispatch(setSelectedArea(area))}
              />
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
              <Link
                to="/marketplace"
                onClick={() => setMobileMenu(false)}
                className="rounded-xl bg-[#F8F8F8] p-2.5 text-[#1C1C1C]"
              >
                Rescue Food
              </Link>
              <Link
                to="/regular-food"
                onClick={() => setMobileMenu(false)}
                className="rounded-xl bg-[#F8F8F8] p-2.5 text-[#1C1C1C]"
              >
                Regular Food
              </Link>
              <Link
                to="/festivals"
                onClick={() => setMobileMenu(false)}
                className="rounded-xl bg-[#F8F8F8] p-2.5 text-[#1C1C1C]"
              >
                Festivals
              </Link>
              <Link
                to="/support"
                onClick={() => setMobileMenu(false)}
                className="rounded-xl bg-[#F8F8F8] p-2.5 text-[#1C1C1C]"
              >
                Help &amp; Support
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      {(!user || user.role === 'CUSTOMER') && <SupportAssistDrawer />}

      <footer className="border-t border-[#E8E8E8] bg-[#F8F8F8] py-10 text-xs text-[#696969]">
        <div className="mx-auto max-w-7xl px-4">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <div className="font-display text-lg font-extrabold text-[#1C1C1C]">
                Feast<span className="text-[#E23744]">Save</span>
              </div>
              <p className="mt-2 leading-relaxed">
                Good Food Deserves a Second Chance. Save Food. Save Money across Pune restaurants,
                bakeries, festivals, and community NGOs.
              </p>
            </div>
            <div>
              <h4 className="font-semibold uppercase tracking-wide text-[#1C1C1C]">Marketplace</h4>
              <ul className="mt-2.5 space-y-1.5">
                <li>
                  <Link to="/marketplace" className="hover:text-[#E23744]">
                    Rescue Food Deals
                  </Link>
                </li>
                <li>
                  <Link to="/regular-food" className="hover:text-[#E23744]">
                    Fresh Regular Food
                  </Link>
                </li>
                <li>
                  <Link to="/festivals" className="hover:text-[#E23744]">
                    Festival Special Meals
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold uppercase tracking-wide text-[#1C1C1C]">Partners</h4>
              <ul className="mt-2.5 space-y-1.5">
                <li>
                  <Link to="/login?mode=register" className="hover:text-[#E23744]">
                    Partner With Us
                  </Link>
                </li>
                <li>
                  <Link to="/impact" className="hover:text-[#E23744]">
                    Sustainability Impact
                  </Link>
                </li>
                <li>
                  <Link to="/showcase" className="hover:text-[#E23744]">
                    Architecture Showcase
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold uppercase tracking-wide text-[#1C1C1C]">Support</h4>
              <ul className="mt-2.5 space-y-1.5">
                <li>
                  <Link to="/support" className="hover:text-[#E23744]">
                    FeastSave Assist
                  </Link>
                </li>
                <li>
                  <Link to="/orders" className="hover:text-[#E23744]">
                    Track My Order
                  </Link>
                </li>
                <li>
                  <span className="text-[#24963F] font-semibold">FSSAI Traceable Food</span>
                </li>
              </ul>
            </div>
          </div>
          <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-[#E8E8E8] pt-5 sm:flex-row">
            <span>&copy; {new Date().getFullYear()} FeastSave. Save Food. Save Money.</span>
            <span>Pune Food Commerce &amp; Surplus Rescue Platform</span>
          </div>
        </div>
      </footer>

      {(!user || user.role === 'CUSTOMER') && (
        <nav
          aria-label="Mobile customer navigation"
          className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-[#E8E8E8] bg-white py-1.5 text-[10px] font-semibold md:hidden"
        >
          <Link
            to="/"
            className="flex flex-col items-center gap-0.5 py-1 text-[#1C1C1C]/80 hover:text-[#E23744]"
          >
            <Home className="h-4 w-4" /> Home
          </Link>
          <Link
            to="/marketplace"
            className="flex flex-col items-center gap-0.5 py-1 text-[#1C1C1C]/80 hover:text-[#E23744]"
          >
            <Search className="h-4 w-4" /> Explore
          </Link>
          <Link
            to="/orders"
            className="flex flex-col items-center gap-0.5 py-1 text-[#1C1C1C]/80 hover:text-[#E23744]"
          >
            <ShoppingBag className="h-4 w-4" /> Orders
          </Link>
          <Link
            to="/cart"
            className="flex flex-col items-center gap-0.5 py-1 text-[#1C1C1C]/80 hover:text-[#E23744]"
          >
            <ShoppingCart className="h-4 w-4" /> Cart{cartCount > 0 ? ` (${cartCount})` : ''}
          </Link>
          <Link
            to={user ? '/profile' : '/login'}
            className="flex flex-col items-center gap-0.5 py-1 text-[#1C1C1C]/80 hover:text-[#E23744]"
          >
            <User className="h-4 w-4" /> {user ? 'Profile' : 'Sign In'}
          </Link>
        </nav>
      )}
    </div>
  );
};

export const PublicLayout = CustomerOrPublicLayout;
export const CustomerLayout = CustomerOrPublicLayout;

/* ============================================================================
 * 3. RESTAURANT PARTNER LAYOUT (NO CUSTOMER CART OR MARKETPLACE LINKS)
 * ============================================================================ */
const RESTAURANT_LINKS: DashboardNavItem[] = [
  { to: '/dashboard/restaurant', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { to: '/dashboard/restaurant/orders', label: 'Incoming & Active Orders', icon: <Package className="h-4 w-4" /> },
  { to: '/dashboard/restaurant/menu', label: 'Regular Menu', icon: <Utensils className="h-4 w-4" /> },
  { to: '/dashboard/restaurant/surplus', label: 'Surplus & Batches', icon: <PlusCircle className="h-4 w-4" /> },
  { to: '/dashboard/restaurant/ngo-requests', label: 'NGO Food Requests', icon: <HandHeart className="h-4 w-4" /> },
  { to: '/dashboard/restaurant/donations', label: 'Donation Offers & History', icon: <Gift className="h-4 w-4" /> },
  { to: '/dashboard/restaurant/verify', label: 'QR / OTP Verification', icon: <QrCode className="h-4 w-4" /> },
  { to: '/dashboard/restaurant/complaints', label: 'Customer Complaints', icon: <AlertCircle className="h-4 w-4" /> },
  { to: '/dashboard/restaurant/analytics', label: 'Revenue & Impact', icon: <BarChart2 className="h-4 w-4" /> },
  { to: '/dashboard/restaurant/settings', label: 'Restaurant Settings', icon: <Settings className="h-4 w-4" /> },
];

export const RestaurantLayout: React.FC = () => {
  const { user } = useSelector((s: RootState) => s.auth);
  const { handleLogout } = useAccountActions();
  return (
    <RoleBasedLayout
      brandTitle="FeastSave Kitchen"
      roleLabel="Restaurant Partner Portal"
      userName={user?.name}
      navItems={RESTAURANT_LINKS}
      onLogout={handleLogout}
      footerText="FeastSave Kitchen Partner Console • FSSAI Traceable Surplus & Menu Operations"
    >
      <Outlet />
    </RoleBasedLayout>
  );
};

/* ============================================================================
 * 4. FESTIVAL ORGANIZER LAYOUT
 * ============================================================================ */
const FESTIVAL_LINKS: DashboardNavItem[] = [
  { to: '/dashboard/festival', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { to: '/dashboard/festival/events', label: 'Events & Surplus Calc', icon: <Calendar className="h-4 w-4" /> },
  { to: '/dashboard/festival/listings', label: 'Bulk Food Listings', icon: <Layers className="h-4 w-4" /> },
  { to: '/dashboard/festival/orders', label: 'Festival Orders & QR', icon: <QrCode className="h-4 w-4" /> },
  { to: '/dashboard/festival/ngo-requests', label: 'NGO Food Requests', icon: <HandHeart className="h-4 w-4" /> },
  { to: '/dashboard/festival/donations', label: 'Donation Management', icon: <Gift className="h-4 w-4" /> },
  { to: '/dashboard/festival/analytics', label: 'Sustainability Impact', icon: <BarChart2 className="h-4 w-4" /> },
  { to: '/dashboard/festival/settings', label: 'Settings', icon: <Settings className="h-4 w-4" /> },
];

export const FestivalOrganizerLayout: React.FC = () => {
  const { user } = useSelector((s: RootState) => s.auth);
  const { handleLogout } = useAccountActions();
  return (
    <RoleBasedLayout
      brandTitle="FeastSave Events"
      roleLabel="Festival & Wedding Organizer"
      userName={user?.name}
      navItems={FESTIVAL_LINKS}
      onLogout={handleLogout}
      footerText="FeastSave Festival Redistribution Portal • Celebrate More, Waste Less"
    >
      <Outlet />
    </RoleBasedLayout>
  );
};

/* ============================================================================
 * 5. DELIVERY PARTNER MOBILE-FIRST LAYOUT
 * ============================================================================ */
const DELIVERY_LINKS = [
  { to: '/dashboard/delivery', label: 'Jobs', icon: Bike, end: true },
  { to: '/dashboard/delivery/active', label: 'Active & GPS', icon: Truck },
  { to: '/dashboard/delivery/chat', label: 'Chat', icon: Headphones },
  { to: '/dashboard/delivery/earnings', label: 'Earnings', icon: BarChart2 },
  { to: '/dashboard/delivery/profile', label: 'Profile', icon: User },
];

export const DeliveryPartnerLayout: React.FC = () => {
  const { user } = useSelector((s: RootState) => s.auth);
  const { handleLogout } = useAccountActions();

  const navCls = ({ isActive }: { isActive: boolean }) =>
    `px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
      isActive ? 'bg-[#E23744] text-white' : 'text-[#696969] hover:bg-[#F8F8F8] hover:text-[#1C1C1C]'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F8F8] pb-16 text-[#1C1C1C] md:pb-0">
      <header className="sticky top-0 z-40 border-b border-[#E8E8E8] bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <Link to="/dashboard/delivery" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E23744] text-white">
              <Bike className="h-5 w-5" />
            </span>
            <div>
              <div className="font-display text-base font-extrabold text-[#1C1C1C]">
                FeastSave Rider
              </div>
              <div className="text-[10px] font-bold uppercase text-[#24963F]">Delivery Partner</div>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Delivery partner navigation">
            {DELIVERY_LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={navCls}>
                {l.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <NotificationDropdown />
            <span className="hidden text-xs font-bold sm:inline">{user?.name.split(' ')[0]}</span>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-xl border border-[#E8E8E8] p-2 text-[#DC2626] hover:bg-[#FEF2F2]"
              aria-label="Logout"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <Outlet />
      </main>

      <nav
        aria-label="Mobile delivery navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-[#E8E8E8] bg-white py-1.5 text-[10px] font-semibold md:hidden"
      >
        {DELIVERY_LINKS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-1 ${
                  isActive ? 'text-[#E23744]' : 'text-[#696969]'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
};

export const DeliveryLayout = DeliveryPartnerLayout;

/* ============================================================================
 * 6. NGO PARTNER LAYOUT
 * ============================================================================ */
const NGO_LINKS: DashboardNavItem[] = [
  { to: '/dashboard/ngo', label: 'NGO Dashboard', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { to: '/dashboard/ngo/requests/new', label: 'Create Food Request', icon: <PlusCircle className="h-4 w-4" /> },
  { to: '/dashboard/ngo/requests', label: 'My Food Requests', icon: <CheckSquare className="h-4 w-4" />, end: true },
  { to: '/dashboard/ngo/offers', label: 'Incoming Donation Offers', icon: <Gift className="h-4 w-4" /> },
  { to: '/dashboard/ngo/available', label: 'Available Donations', icon: <HandHeart className="h-4 w-4" /> },
  { to: '/dashboard/ngo/collections', label: 'Schedule & QR Pickup', icon: <QrCode className="h-4 w-4" /> },
  { to: '/dashboard/ngo/settings', label: 'NGO Profile & Capacity', icon: <Settings className="h-4 w-4" /> },
];

export const NGOLayout: React.FC = () => {
  const { user } = useSelector((s: RootState) => s.auth);
  const { handleLogout } = useAccountActions();
  return (
    <RoleBasedLayout
      brandTitle="FeastSave NGO Hub"
      roleLabel="Verified Community Partner"
      userName={user?.name}
      navItems={NGO_LINKS}
      onLogout={handleLogout}
      footerText="FeastSave NGO Redistribution Network • Safe & Traceable Community Meals"
    >
      <Outlet />
    </RoleBasedLayout>
  );
};

/* ============================================================================
 * 7. ADMIN GOVERNANCE LAYOUT
 * ============================================================================ */
const ADMIN_LINKS: DashboardNavItem[] = [
  { to: '/dashboard/admin', label: 'Platform Overview', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { to: '/dashboard/admin/verifications', label: 'Verifications & Users', icon: <UserCheck className="h-4 w-4" /> },
  { to: '/dashboard/admin/donations', label: 'NGO Requests & Donations', icon: <HandHeart className="h-4 w-4" /> },
  { to: '/dashboard/admin/safety', label: 'Food Safety & Recalls', icon: <AlertOctagon className="h-4 w-4" /> },
  { to: '/dashboard/admin/support', label: 'Complaints & Refunds', icon: <Bot className="h-4 w-4" /> },
  { to: '/dashboard/admin/audit', label: 'Audit Logs & Analytics', icon: <Shield className="h-4 w-4" /> },
];

export const AdminLayout: React.FC = () => {
  const { user } = useSelector((s: RootState) => s.auth);
  const { handleLogout } = useAccountActions();
  return (
    <RoleBasedLayout
      brandTitle="FeastSave Admin"
      roleLabel="Platform Governance & Safety"
      userName={user?.name}
      navItems={ADMIN_LINKS}
      onLogout={handleLogout}
      footerText="FeastSave Administrative Control Plane • Strict RBAC & Food Safety Enforcement"
    >
      <Outlet />
    </RoleBasedLayout>
  );
};
