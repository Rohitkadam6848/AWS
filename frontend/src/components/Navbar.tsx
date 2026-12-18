import React from 'react';
import {
  Leaf,
  MapPin,
  ShoppingBag,
  Sparkles,
  User as UserIcon,
  LogOut,
  LayoutDashboard,
} from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { logout, RootState, setSelectedArea } from '../store/store';

const PUNE_AREAS = ['All Pune', 'Koregaon Park', 'Baner', 'Viman Nagar', 'Shivajinagar'];

export const Navbar: React.FC = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, selectedArea } = useSelector((s: RootState) => s.auth);
  const cartItems = useSelector((s: RootState) => s.cart.items);
  const cartCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);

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
    `px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
      isActive ? 'bg-primary-light text-primary-dark' : 'text-ink/80 hover:text-primary hover:bg-white'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-emerald-900/10 bg-[#F8FAF5]/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-4">
          <Link to="/" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
              <Leaf className="h-5 w-5" />
            </span>
            <div>
              <span className="font-display text-lg font-extrabold tracking-tight text-primary-dark">
                FeastSave
              </span>
              <span className="hidden block text-[10px] font-medium text-ink/60 sm:block">
                Save Food. Save Money.
              </span>
            </div>
          </Link>

          <div className="hidden items-center gap-1.5 rounded-full border border-emerald-900/15 bg-white px-3 py-1.5 text-xs sm:flex">
            <MapPin className="h-3.5 w-3.5 text-secondary" />
            <select
              aria-label="Select Pune area"
              value={selectedArea}
              onChange={(e) => dispatch(setSelectedArea(e.target.value))}
              className="bg-transparent font-medium text-ink focus:outline-none"
            >
              {PUNE_AREAS.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-1">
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
              <Sparkles className="h-3.5 w-3.5 text-secondary" />
              Festivals
            </span>
          </NavLink>
          <NavLink to="/impact" className={navLinkClass}>
            Impact
          </NavLink>
          {user && (
            <NavLink to="/orders" className={navLinkClass}>
              Orders
            </NavLink>
          )}
          {dashboardRoute && (
            <NavLink to={dashboardRoute} className={navLinkClass}>
              <span className="inline-flex items-center gap-1 font-semibold text-primary">
                <LayoutDashboard className="h-3.5 w-3.5" />
                Dashboard
              </span>
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            to="/cart"
            className="relative flex items-center gap-1.5 rounded-xl border border-emerald-900/15 bg-white px-3 py-2 text-sm font-semibold text-ink hover:border-primary"
          >
            <ShoppingBag className="h-4 w-4 text-primary" />
            <span>Cart</span>
            {cartCount > 0 && (
              <span className="ml-0.5 rounded-full bg-secondary px-1.5 py-0.5 text-xs font-bold text-white">
                {cartCount}
              </span>
            )}
          </Link>

          {user ? (
            <div className="flex items-center gap-2">
              <div className="hidden text-right md:block">
                <div className="text-xs font-semibold text-ink">{user.name}</div>
                <div className="text-[10px] font-medium uppercase tracking-wide text-primary">
                  {user.role.replace('_', ' ')}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  dispatch(logout());
                  navigate('/');
                }}
                title="Sign out"
                className="flex items-center gap-1 rounded-xl border border-emerald-900/15 bg-white px-2.5 py-2 text-xs font-medium text-ink/80 hover:bg-red-50 hover:text-red-700"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary-dark"
            >
              <UserIcon className="h-4 w-4" />
              Sign In
            </Link>
          )}
        </div>
      </div>
    </header>
  );
};
