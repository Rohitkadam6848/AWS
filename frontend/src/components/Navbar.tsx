import React, { useEffect, useRef, useState } from 'react';
import {
  FiBell,
  FiChevronDown,
  FiHeadphones,
  FiHeart,
  FiHome,
  FiLogOut,
  FiMapPin,
  FiMenu,
  FiSearch,
  FiShoppingBag,
  FiShoppingCart,
  FiUser,
  FiX,
} from 'react-icons/fi';
import { LuLayoutDashboard, LuLeaf, LuSparkles } from 'react-icons/lu';
import { useDispatch, useSelector } from 'react-redux';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useSocket } from '../hooks/useSocket';
import { apiRequest } from '../services/api';
import { logout, RootState, setSelectedArea } from '../store/store';
import { NotificationItem } from '../types/api';

const PUNE_AREAS = ['All Pune', 'Koregaon Park', 'Baner', 'Viman Nagar', 'Shivajinagar'];

export const Navbar: React.FC = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, token, selectedArea } = useSelector((s: RootState) => s.auth);
  const cartItems = useSelector((s: RootState) => s.cart.items);
  const cartCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { socket } = useSocket(token);

  useEffect(() => {
    if (!token) {
      setNotifications([]);
      return;
    }
    apiRequest<{ notifications: NotificationItem[] }>('/notifications', { token })
      .then((res) => setNotifications(res.notifications))
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    if (!socket) return;
    const onNew = (payload: { notification: NotificationItem }) => {
      if (payload?.notification) {
        setNotifications((prev) => [payload.notification, ...prev]);
      }
    };
    socket.on('notification:new', onNew);
    return () => {
      socket.off('notification:new', onNew);
    };
  }, [socket]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllRead = async () => {
    if (!token) return;
    await apiRequest('/notifications/read-all', { method: 'PATCH', token }).catch(() => {});
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const markOneRead = async (id: string) => {
    if (!token) return;
    await apiRequest(`/notifications/${id}/read`, { method: 'PATCH', token }).catch(() => {});
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const dashboardRoute =
    user?.role === 'RESTAURANT_PARTNER'
      ? '/dashboard/restaurant'
      : user?.role === 'FESTIVAL_ORGANIZER'
        ? '/dashboard/festival'
        : user?.role === 'DELIVERY_PARTNER'
          ? '/dashboard/delivery'
          : user?.role === 'NGO_PARTNER'
            ? '/dashboard/ngo'
            : user?.role === 'ADMIN'
              ? '/dashboard/admin'
              : null;

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
      isActive ? 'bg-primary-light text-primary-dark font-semibold' : 'text-ink/80 hover:text-primary hover:bg-white'
    }`;

  return (
    <>
      <header
        ref={dropdownRef}
        className="sticky top-0 z-40 border-b border-[#E5E7EB] bg-[#F8FAF5]/95 backdrop-blur"
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4">
          {/* Left: Logo + Compact Location */}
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

          {/* Center: Single-Row Desktop Links */}
          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
            <NavLink to="/" className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/marketplace" className={navLinkClass}>
              Rescue Food
            </NavLink>
            <NavLink to="/regular-food" className={navLinkClass}>
              Regular Food
            </NavLink>
            <NavLink to="/festivals" className={navLinkClass}>
              <span className="inline-flex items-center gap-1">
                <LuSparkles className="h-3.5 w-3.5 text-secondary" />
                Festivals
              </span>
            </NavLink>
            <NavLink to="/impact" className={navLinkClass}>
              Impact
            </NavLink>
          </nav>

          {/* Right: Actions & Compact Profile Dropdown */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => navigate('/marketplace')}
              aria-label="Search marketplace"
              className="hidden h-9 w-9 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-ink/80 transition hover:border-primary hover:text-primary sm:flex"
            >
              <FiSearch className="h-4 w-4" />
            </button>

            {user && (
              <div className="relative">
                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setProfileOpen(false);
                  }}
                  className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-ink/80 transition hover:border-primary hover:text-primary"
                >
                  <FiBell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-secondary px-1 text-[10px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#E5E7EB] bg-white p-3 shadow-lg">
                    <div className="mb-2 flex items-center justify-between border-b border-[#E5E7EB] pb-2">
                      <span className="text-xs font-bold text-ink">Notifications</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="text-[11px] font-semibold text-primary hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 space-y-1.5 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="py-4 text-center text-xs text-muted">No notifications yet.</p>
                      ) : (
                        notifications.slice(0, 10).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => markOneRead(n.id)}
                            className={`w-full rounded-xl p-2.5 text-left text-xs transition ${
                              n.read ? 'bg-white text-muted' : 'bg-emerald-50/80 text-ink'
                            }`}
                          >
                            <div className="font-semibold text-ink">{n.title}</div>
                            <div className="mt-0.5 line-clamp-2 text-[11px]">{n.message}</div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            <Link
              to="/profile?tab=favorites"
              aria-label="Favorites"
              className="hidden h-9 w-9 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-ink/80 transition hover:border-primary hover:text-red-500 sm:flex"
            >
              <FiHeart className="h-4 w-4" />
            </Link>

            <Link
              to="/cart"
              className="flex h-9 items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-ink transition hover:border-primary"
            >
              <FiShoppingCart className="h-4 w-4 text-primary" />
              <span className="hidden sm:inline">Cart</span>
              {cartCount > 0 && (
                <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </Link>

            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((v) => !v);
                    setNotifOpen(false);
                  }}
                  className="flex h-9 items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-2.5 text-xs font-semibold text-ink hover:border-primary"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-white">
                    {user.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden max-w-[90px] truncate lg:inline">
                    {user.name.split(' ')[0]}
                  </span>
                  <FiChevronDown className="h-3.5 w-3.5 text-muted" />
                </button>

                {profileOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#E5E7EB] bg-white p-2 shadow-lg">
                    <div className="mb-1 border-b border-[#E5E7EB] px-3 py-2">
                      <div className="truncate text-xs font-bold text-ink">{user.name}</div>
                      <div className="truncate text-[11px] text-muted">{user.email}</div>
                    </div>
                    <Link
                      to="/profile"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-ink hover:bg-canvas"
                    >
                      <FiUser className="h-3.5 w-3.5 text-primary" /> My Profile & Addresses
                    </Link>
                    <Link
                      to="/orders"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-ink hover:bg-canvas"
                    >
                      <FiShoppingBag className="h-3.5 w-3.5 text-primary" /> My Orders
                    </Link>
                    <Link
                      to="/profile?tab=favorites"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-ink hover:bg-canvas"
                    >
                      <FiHeart className="h-3.5 w-3.5 text-primary" /> Favorites
                    </Link>
                    <Link
                      to="/impact"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-ink hover:bg-canvas"
                    >
                      <LuLeaf className="h-3.5 w-3.5 text-primary" /> My Impact
                    </Link>
                    <Link
                      to="/support"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-ink hover:bg-canvas"
                    >
                      <FiHeadphones className="h-3.5 w-3.5 text-primary" /> Help & Support
                    </Link>
                    {dashboardRoute && (
                      <Link
                        to={dashboardRoute}
                        onClick={() => setProfileOpen(false)}
                        className="mt-1 flex items-center gap-2 rounded-xl bg-primary-light px-3 py-2 text-xs font-bold text-primary-dark"
                      >
                        <LuLayoutDashboard className="h-3.5 w-3.5" /> Partner Dashboard
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        dispatch(logout());
                        navigate('/');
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
              aria-label="Open mobile menu"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-ink md:hidden"
            >
              {mobileMenuOpen ? <FiX className="h-4 w-4" /> : <FiMenu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Slide-down Menu */}
        {mobileMenuOpen && (
          <div className="border-t border-[#E5E7EB] bg-white px-4 py-3 md:hidden">
            <div className="mb-3 flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-canvas px-3 py-2 text-xs">
              <FiMapPin className="h-4 w-4 text-secondary" />
              <select
                value={selectedArea}
                onChange={(e) => dispatch(setSelectedArea(e.target.value))}
                className="w-full bg-transparent font-medium focus:outline-none"
              >
                {PUNE_AREAS.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
              <Link to="/marketplace" onClick={() => setMobileMenuOpen(false)} className="rounded-xl bg-canvas p-2.5">
                Rescue Food
              </Link>
              <Link to="/regular-food" onClick={() => setMobileMenuOpen(false)} className="rounded-xl bg-canvas p-2.5">
                Regular Food
              </Link>
              <Link to="/festivals" onClick={() => setMobileMenuOpen(false)} className="rounded-xl bg-canvas p-2.5">
                Festivals
              </Link>
              <Link to="/support" onClick={() => setMobileMenuOpen(false)} className="rounded-xl bg-canvas p-2.5">
                Help & Support
              </Link>
              {dashboardRoute && (
                <Link
                  to={dashboardRoute}
                  onClick={() => setMobileMenuOpen(false)}
                  className="col-span-2 rounded-xl bg-primary-light p-2.5 text-primary-dark"
                >
                  Open Role Dashboard
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile bottom navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-[#E5E7EB] bg-white py-1.5 text-[10px] font-semibold md:hidden"
      >
        <Link to="/" className="flex flex-col items-center gap-0.5 py-1 text-ink/80 hover:text-primary">
          <FiHome className="h-4 w-4" />
          Home
        </Link>
        <Link to="/marketplace" className="flex flex-col items-center gap-0.5 py-1 text-ink/80 hover:text-primary">
          <LuLeaf className="h-4 w-4" />
          Rescue
        </Link>
        <Link to="/orders" className="flex flex-col items-center gap-0.5 py-1 text-ink/80 hover:text-primary">
          <FiShoppingBag className="h-4 w-4" />
          Orders
        </Link>
        <Link to="/cart" className="relative flex flex-col items-center gap-0.5 py-1 text-ink/80 hover:text-primary">
          <FiShoppingCart className="h-4 w-4" />
          Cart{cartCount > 0 ? ` (${cartCount})` : ''}
        </Link>
        <Link
          to={user ? '/profile' : '/login'}
          className="flex flex-col items-center gap-0.5 py-1 text-ink/80 hover:text-primary"
        >
          <FiUser className="h-4 w-4" />
          {user ? 'Profile' : 'Sign In'}
        </Link>
      </nav>
    </>
  );
};
