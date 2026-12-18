import React, { useState } from 'react';
import {
  FiAlertCircle,
  FiAlertOctagon,
  FiBarChart2,
  FiCalendar,
  FiCheckSquare,
  FiChevronDown,
  FiGift,
  FiHeadphones,
  FiHeart,
  FiHome,
  FiLayers,
  FiLogOut,
  FiMapPin,
  FiMenu,
  FiPackage,
  FiPlusCircle,
  FiSearch,
  FiSettings,
  FiShield,
  FiShoppingBag,
  FiShoppingCart,
  FiTruck,
  FiUser,
  FiUserCheck,
  FiX,
} from 'react-icons/fi';
import {
  LuBike,
  LuBot,
  LuHeartHandshake,
  LuLayoutDashboard,
  LuLeaf,
  LuQrCode,
  LuSparkles,
  LuStore,
  LuUtensils,
} from 'react-icons/lu';
import { useDispatch, useSelector } from 'react-redux';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { NotificationCenter } from '../components/NotificationCenter';
import { SupportAssistDrawer } from '../components/SupportAssistDrawer';
import { getSharedSocket } from '../hooks/useSocket';
import { logout, resetNotifications, RootState, setSelectedArea } from '../store/store';
import { getHomeRouteForRole } from '../components/ProtectedRoute';

const PUNE_AREAS = ['All Pune', 'Koregaon Park', 'Baner', 'Viman Nagar', 'Shivajinagar'];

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
 * 1 & 2. PUBLIC & CUSTOMER LAYOUTS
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

  const navCls = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
      isActive ? 'bg-primary-light text-primary-dark font-semibold' : 'text-ink/80 hover:text-primary hover:bg-white'
    }`;

  const isPartner = Boolean(user && user.role !== 'CUSTOMER');

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAF5] pb-16 text-[#17251C] md:pb-0">
      <header className="sticky top-0 z-40 border-b border-[#E5E7EB] bg-[#F8FAF5]/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/" className="flex shrink-0 items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
                <LuLeaf className="h-5 w-5" />
              </span>
              <div className="leading-tight">
                <span className="font-display text-lg font-extrabold tracking-tight text-primary-dark">
                  FeastSave
                </span>
                <span className="hidden text-[10px] font-medium text-muted sm:block">
                  Save Food. Save Money.
                </span>
              </div>
            </Link>

            <div className="hidden items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs lg:flex">
              <FiMapPin className="h-3.5 w-3.5 shrink-0 text-secondary" />
              <select
                aria-label="Select Pune area"
                value={selectedArea}
                onChange={(e) => dispatch(setSelectedArea(e.target.value))}
                className="max-w-[125px] truncate bg-transparent font-medium text-ink focus:outline-none"
              >
                {PUNE_AREAS.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </div>
          </div>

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
                <LuSparkles className="h-3.5 w-3.5 text-secondary" />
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
              className="hidden h-9 w-9 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-ink/80 hover:border-primary hover:text-primary sm:flex"
            >
              <FiSearch className="h-4 w-4" />
            </button>

            {user && <NotificationCenter />}

            {(!user || user.role === 'CUSTOMER') && (
              <>
                <Link
                  to="/profile?tab=favorites"
                  aria-label="Favorites"
                  className="hidden h-9 w-9 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-ink/80 hover:border-primary hover:text-red-500 sm:flex"
                >
                  <FiHeart className="h-4 w-4" />
                </Link>
                <Link
                  to="/cart"
                  className="flex h-9 items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-ink hover:border-primary"
                >
                  <FiShoppingCart className="h-4 w-4 text-primary" />
                  <span className="hidden sm:inline">Cart</span>
                  {cartCount > 0 && (
                    <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-bold text-white">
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
                  className="flex h-9 items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-2.5 text-xs font-semibold text-ink hover:border-primary"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-white">
                    {user.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden max-w-[85px] truncate lg:inline">
                    {user.name.split(' ')[0]}
                  </span>
                  <FiChevronDown className="h-3.5 w-3.5 text-muted" />
                </button>
                {profileOpen && (
                  <div className="absolute right-0 z-50 mt-2 w-56 rounded-2xl border border-[#E5E7EB] bg-white p-2 shadow-lg">
                    <div className="mb-1 border-b border-[#E5E7EB] px-3 py-2">
                      <div className="truncate text-xs font-bold text-ink">{user.name}</div>
                      <div className="truncate text-[10px] text-muted">{user.email}</div>
                    </div>
                    {isPartner ? (
                      <Link
                        to={getHomeRouteForRole(user.role)}
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 rounded-xl bg-primary-light px-3 py-2 text-xs font-bold text-primary-dark"
                      >
                        <LuLayoutDashboard className="h-3.5 w-3.5" /> Open Role Dashboard
                      </Link>
                    ) : (
                      <>
                        <Link
                          to="/profile"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium hover:bg-canvas"
                        >
                          <FiUser className="h-3.5 w-3.5 text-primary" /> My Profile
                        </Link>
                        <Link
                          to="/orders"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium hover:bg-canvas"
                        >
                          <FiShoppingBag className="h-3.5 w-3.5 text-primary" /> My Orders
                        </Link>
                        <Link
                          to="/profile?tab=favorites"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium hover:bg-canvas"
                        >
                          <FiHeart className="h-3.5 w-3.5 text-primary" /> Favorites
                        </Link>
                        <Link
                          to="/impact"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium hover:bg-canvas"
                        >
                          <LuLeaf className="h-3.5 w-3.5 text-primary" /> My Impact
                        </Link>
                        <Link
                          to="/support"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium hover:bg-canvas"
                        >
                          <FiHeadphones className="h-3.5 w-3.5 text-primary" /> Help & Support
                        </Link>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        handleLogout();
                      }}
                      className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-red-600 hover:bg-red-50"
                    >
                      <FiLogOut className="h-3.5 w-3.5" /> Logout
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                to="/login"
                className="flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-bold text-white shadow-sm hover:bg-primary-dark"
              >
                <FiUser className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </Link>
            )}

            <button
              type="button"
              aria-label="Toggle mobile menu"
              onClick={() => setMobileMenu((v) => !v)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white md:hidden"
            >
              {mobileMenu ? <FiX className="h-4 w-4" /> : <FiMenu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenu && (
          <div className="border-t border-[#E5E7EB] bg-white px-4 py-3 md:hidden">
            <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
              <Link to="/marketplace" onClick={() => setMobileMenu(false)} className="rounded-xl bg-canvas p-2.5">
                Rescue Food
              </Link>
              <Link to="/regular-food" onClick={() => setMobileMenu(false)} className="rounded-xl bg-canvas p-2.5">
                Regular Food
              </Link>
              <Link to="/festivals" onClick={() => setMobileMenu(false)} className="rounded-xl bg-canvas p-2.5">
                Festivals
              </Link>
              <Link to="/support" onClick={() => setMobileMenu(false)} className="rounded-xl bg-canvas p-2.5">
                Help & Support
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      {(!user || user.role === 'CUSTOMER') && <SupportAssistDrawer />}

      <footer className="border-t border-[#E5E7EB] bg-white py-6 text-xs text-muted">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 sm:flex-row">
          <span>FeastSave — Good Food. Great Prices. Zero Waste.</span>
          <div className="flex gap-4">
            <Link to="/marketplace" className="hover:text-primary">Rescue Food</Link>
            <Link to="/support" className="hover:text-primary">Customer Support</Link>
            <Link to="/showcase" className="hover:text-primary">Hackathon Showcase</Link>
          </div>
        </div>
      </footer>

      {(!user || user.role === 'CUSTOMER') && (
        <nav
          aria-label="Mobile customer navigation"
          className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-[#E5E7EB] bg-white py-1.5 text-[10px] font-semibold md:hidden"
        >
          <Link to="/" className="flex flex-col items-center gap-0.5 py-1 text-ink/80 hover:text-primary">
            <FiHome className="h-4 w-4" /> Home
          </Link>
          <Link to="/marketplace" className="flex flex-col items-center gap-0.5 py-1 text-ink/80 hover:text-primary">
            <LuLeaf className="h-4 w-4" /> Rescue
          </Link>
          <Link to="/orders" className="flex flex-col items-center gap-0.5 py-1 text-ink/80 hover:text-primary">
            <FiShoppingBag className="h-4 w-4" /> Orders
          </Link>
          <Link to="/cart" className="flex flex-col items-center gap-0.5 py-1 text-ink/80 hover:text-primary">
            <FiShoppingCart className="h-4 w-4" /> Cart{cartCount > 0 ? ` (${cartCount})` : ''}
          </Link>
          <Link to={user ? '/profile' : '/login'} className="flex flex-col items-center gap-0.5 py-1 text-ink/80 hover:text-primary">
            <FiUser className="h-4 w-4" /> {user ? 'Profile' : 'Sign In'}
          </Link>
        </nav>
      )}
    </div>
  );
};

export const PublicLayout = CustomerOrPublicLayout;
export const CustomerLayout = CustomerOrPublicLayout;

/* ============================================================================
 * SHARED PARTNER SIDEBAR SHELL
 * ============================================================================ */
interface SidebarLink {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
}

const PartnerShell: React.FC<{
  workspaceTitle: string;
  workspaceBadge: string;
  footerText: string;
  links: SidebarLink[];
}> = ({ workspaceTitle, workspaceBadge, footerText, links }) => {
  const { user } = useSelector((s: RootState) => s.auth);
  const { handleLogout } = useAccountActions();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawer, setMobileDrawer] = useState(false);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
      isActive
        ? 'bg-primary text-white shadow-sm'
        : 'text-ink/80 hover:bg-emerald-50 hover:text-primary-dark'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAF5] text-[#17251C]">
      {/* Role-Specific Header */}
      <header className="sticky top-0 z-40 border-b border-[#E5E7EB] bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Toggle partner sidebar"
              onClick={() => {
                if (window.innerWidth < 768) setMobileDrawer((v) => !v);
                else setCollapsed((v) => !v);
              }}
              className="rounded-xl border border-[#E5E7EB] p-2 text-ink hover:border-primary"
            >
              <FiMenu className="h-4 w-4" />
            </button>
            <Link to={links[0].to} className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white">
                <LuLeaf className="h-5 w-5" />
              </span>
              <div>
                <div className="font-display text-base font-extrabold text-primary-dark">
                  {workspaceTitle}
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-secondary">
                  {workspaceBadge}
                </div>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            <NotificationCenter />
            <div className="hidden text-right sm:block">
              <div className="text-xs font-bold text-ink">{user?.name}</div>
              <div className="text-[10px] text-muted">{user?.email}</div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
            >
              <FiLogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl flex-1 gap-6 px-4 py-6">
        {/* Desktop Sidebar */}
        <aside
          className={`hidden shrink-0 flex-col justify-between rounded-2xl border border-[#E5E7EB] bg-white p-3 shadow-sm md:flex ${
            collapsed ? 'w-16' : 'w-60'
          }`}
        >
          <nav className="space-y-1" aria-label={`${workspaceTitle} sidebar`}>
            {links.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              );
            })}
          </nav>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-4 flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
          >
            <FiLogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Logout</span>}
          </button>
        </aside>

        {/* Mobile Drawer */}
        {mobileDrawer && (
          <div className="fixed inset-0 z-50 flex bg-black/40 md:hidden">
            <div className="flex h-full w-64 flex-col bg-white p-4 shadow-xl">
              <div className="mb-4 flex items-center justify-between">
                <span className="font-display text-sm font-bold text-primary-dark">
                  {workspaceTitle}
                </span>
                <button type="button" onClick={() => setMobileDrawer(false)}>
                  <FiX className="h-5 w-5" />
                </button>
              </div>
              <nav className="flex-1 space-y-1 overflow-y-auto">
                {links.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setMobileDrawer(false)}
                      className={linkClass}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </nav>
            </div>
          </div>
        )}

        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>

      <footer className="border-t border-[#E5E7EB] bg-white py-4 text-center text-[11px] text-muted">
        {footerText}
      </footer>
    </div>
  );
};

/* ============================================================================
 * 3. RESTAURANT PARTNER LAYOUT (NO CUSTOMER CART OR MARKETPLACE LINKS)
 * ============================================================================ */
const RESTAURANT_LINKS: SidebarLink[] = [
  { to: '/dashboard/restaurant', label: 'Overview', icon: LuLayoutDashboard, end: true },
  { to: '/dashboard/restaurant/orders', label: 'Incoming & Active Orders', icon: FiPackage },
  { to: '/dashboard/restaurant/menu', label: 'Regular Menu', icon: LuUtensils },
  { to: '/dashboard/restaurant/surplus', label: 'Surplus & Batches', icon: FiPlusCircle },
  { to: '/dashboard/restaurant/ngo-requests', label: 'NGO Food Requests', icon: LuHeartHandshake },
  { to: '/dashboard/restaurant/donations', label: 'Donation Offers & History', icon: FiGift },
  { to: '/dashboard/restaurant/verify', label: 'QR / OTP Verification', icon: LuQrCode },
  { to: '/dashboard/restaurant/complaints', label: 'Customer Complaints', icon: FiAlertCircle },
  { to: '/dashboard/restaurant/analytics', label: 'Revenue & Impact', icon: FiBarChart2 },
  { to: '/dashboard/restaurant/settings', label: 'Restaurant Settings', icon: FiSettings },
];

export const RestaurantLayout: React.FC = () => (
  <PartnerShell
    workspaceTitle="FeastSave Kitchen"
    workspaceBadge="Restaurant Partner Portal"
    footerText="FeastSave Kitchen Partner Console • FSSAI Traceable Surplus & Menu Operations"
    links={RESTAURANT_LINKS}
  />
);

/* ============================================================================
 * 4. FESTIVAL ORGANIZER LAYOUT
 * ============================================================================ */
const FESTIVAL_LINKS: SidebarLink[] = [
  { to: '/dashboard/festival', label: 'Dashboard', icon: LuLayoutDashboard, end: true },
  { to: '/dashboard/festival/events', label: 'Events & Surplus Calc', icon: FiCalendar },
  { to: '/dashboard/festival/listings', label: 'Bulk Food Listings', icon: FiLayers },
  { to: '/dashboard/festival/orders', label: 'Festival Orders & QR', icon: LuQrCode },
  { to: '/dashboard/festival/ngo-requests', label: 'NGO Food Requests', icon: LuHeartHandshake },
  { to: '/dashboard/festival/donations', label: 'Donation Management', icon: FiGift },
  { to: '/dashboard/festival/analytics', label: 'Sustainability Impact', icon: FiBarChart2 },
  { to: '/dashboard/festival/settings', label: 'Settings', icon: FiSettings },
];

export const FestivalOrganizerLayout: React.FC = () => (
  <PartnerShell
    workspaceTitle="FeastSave Events"
    workspaceBadge="Festival & Wedding Organizer"
    footerText="FeastSave Festival Redistribution Portal • Zero-Waste Celebrations"
    links={FESTIVAL_LINKS}
  />
);

/* ============================================================================
 * 5. DELIVERY PARTNER MOBILE-FIRST LAYOUT
 * ============================================================================ */
const DELIVERY_LINKS: SidebarLink[] = [
  { to: '/dashboard/delivery', label: 'Jobs', icon: LuBike, end: true },
  { to: '/dashboard/delivery/active', label: 'Active & GPS', icon: FiTruck },
  { to: '/dashboard/delivery/chat', label: 'Chat', icon: FiHeadphones },
  { to: '/dashboard/delivery/earnings', label: 'Earnings', icon: FiBarChart2 },
  { to: '/dashboard/delivery/profile', label: 'Profile', icon: FiUser },
];

export const DeliveryPartnerLayout: React.FC = () => {
  const { user } = useSelector((s: RootState) => s.auth);
  const { handleLogout } = useAccountActions();

  const navCls = ({ isActive }: { isActive: boolean }) =>
    `px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
      isActive ? 'bg-primary text-white' : 'text-ink/80 hover:bg-canvas'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAF5] pb-16 text-[#17251C] md:pb-0">
      <header className="sticky top-0 z-40 border-b border-[#E5E7EB] bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <Link to="/dashboard/delivery" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white">
              <LuBike className="h-5 w-5" />
            </span>
            <div>
              <div className="font-display text-base font-extrabold text-primary-dark">
                FeastSave Rider
              </div>
              <div className="text-[10px] font-bold uppercase text-secondary">
                Delivery Partner
              </div>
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
            <NotificationCenter />
            <span className="hidden text-xs font-bold sm:inline">{user?.name.split(' ')[0]}</span>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-xl border border-[#E5E7EB] p-2 text-red-600 hover:bg-red-50"
              aria-label="Logout"
            >
              <FiLogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <Outlet />
      </main>

      <nav
        aria-label="Mobile delivery navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-[#E5E7EB] bg-white py-1.5 text-[10px] font-semibold md:hidden"
      >
        {DELIVERY_LINKS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-1 ${isActive ? 'text-primary' : 'text-ink/75'}`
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

/* ============================================================================
 * 6. NGO PARTNER LAYOUT
 * ============================================================================ */
const NGO_LINKS: SidebarLink[] = [
  { to: '/dashboard/ngo', label: 'NGO Dashboard', icon: LuLayoutDashboard, end: true },
  { to: '/dashboard/ngo/requests/new', label: 'Create Food Request', icon: FiPlusCircle },
  { to: '/dashboard/ngo/requests', label: 'My Food Requests', icon: FiCheckSquare, end: true },
  { to: '/dashboard/ngo/offers', label: 'Incoming Donation Offers', icon: FiGift },
  { to: '/dashboard/ngo/available', label: 'Available Donations', icon: LuHeartHandshake },
  { to: '/dashboard/ngo/collections', label: 'Schedule & QR Pickup', icon: LuQrCode },
  { to: '/dashboard/ngo/settings', label: 'NGO Profile & Capacity', icon: FiSettings },
];

export const NGOLayout: React.FC = () => (
  <PartnerShell
    workspaceTitle="FeastSave NGO Hub"
    workspaceBadge="Verified Community Partner"
    footerText="FeastSave NGO Redistribution Network • Safe & Traceable Community Meals"
    links={NGO_LINKS}
  />
);

/* ============================================================================
 * 7. ADMIN GOVERNANCE LAYOUT
 * ============================================================================ */
const ADMIN_LINKS: SidebarLink[] = [
  { to: '/dashboard/admin', label: 'Platform Overview', icon: LuLayoutDashboard, end: true },
  { to: '/dashboard/admin/verifications', label: 'Verifications & Users', icon: FiUserCheck },
  { to: '/dashboard/admin/donations', label: 'NGO Requests & Donations', icon: LuHeartHandshake },
  { to: '/dashboard/admin/safety', label: 'Food Safety & Recalls', icon: FiAlertOctagon },
  { to: '/dashboard/admin/support', label: 'Complaints & Refunds', icon: LuBot },
  { to: '/dashboard/admin/audit', label: 'Audit Logs & Analytics', icon: FiShield },
];

export const AdminLayout: React.FC = () => (
  <PartnerShell
    workspaceTitle="FeastSave Admin"
    workspaceBadge="Platform Governance & Safety"
    footerText="FeastSave Administrative Control Plane • Strict RBAC & Food Safety Enforcement"
    links={ADMIN_LINKS}
  />
);
