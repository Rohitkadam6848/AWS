import React, { useState } from 'react';
import { FiShield } from 'react-icons/fi';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { getHomeRouteForRole } from '../components/ProtectedRoute';
import { getSharedSocket } from '../hooks/useSocket';
import { apiRequest } from '../services/api';
import { resetNotifications, setSession } from '../store/store';
import { User, UserRole } from '../types/api';

const DEMO_ACCOUNTS: { label: string; email: string; role: UserRole }[] = [
  { label: 'Customer (Aarav)', email: 'aarav@feastsave.in', role: 'CUSTOMER' },
  { label: 'Restaurant A — Deccan Spice (Meera)', email: 'seller@feastsave.in', role: 'RESTAURANT_PARTNER' },
  { label: 'Restaurant B — Sahyadri Veg (Kabir)', email: 'seller2@feastsave.in', role: 'RESTAURANT_PARTNER' },
  { label: 'Christmas Organizer (Rohan)', email: 'christmas@feastsave.in', role: 'FESTIVAL_ORGANIZER' },
  { label: 'Delivery Partner (Vikram)', email: 'driver@feastsave.in', role: 'DELIVERY_PARTNER' },
  { label: 'NGO Partner (Hope Foundation)', email: 'ngo@feastsave.in', role: 'NGO_PARTNER' },
  { label: 'Admin (Safety & Ops)', email: 'admin@feastsave.in', role: 'ADMIN' },
];

export const LoginRegisterPage: React.FC = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('aarav@feastsave.in');
  const [password, setPassword] = useState('FeastSave@2026');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+91 98230 00000');
  const [role, setRole] = useState<UserRole>('CUSTOMER');
  const [orgName, setOrgName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const activateSession = (res: { user: User; token: string }) => {
    const oldSock = getSharedSocket(null);
    oldSock?.disconnect();
    dispatch(resetNotifications());
    dispatch(setSession(res));
    navigate(getHomeRouteForRole(res.user.role));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const payload =
        mode === 'login'
          ? { email, password }
          : { email, password, name, phone, role, organizationName: orgName || undefined };

      const res = await apiRequest<{ user: User; token: string }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      activateSession(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    }
  };

  const quickDemoLogin = async (demoEmail: string) => {
    setError(null);
    try {
      const res = await apiRequest<{ user: User; token: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: demoEmail, password: 'FeastSave@2026' }),
      });
      activateSession(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Demo login failed');
    }
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 py-10 md:grid-cols-2">
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-sm"
      >
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`flex-1 rounded-xl py-2 text-sm font-bold ${
              mode === 'login' ? 'bg-primary text-white' : 'bg-canvas text-ink'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`flex-1 rounded-xl py-2 text-sm font-bold ${
              mode === 'register' ? 'bg-primary text-white' : 'bg-canvas text-ink'
            }`}
          >
            Register
          </button>
        </div>

        {error && <div className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{error}</div>}

        {mode === 'register' && (
          <>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full Name"
              className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2.5 text-sm"
            />
            <input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone Number"
              className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2.5 text-sm"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2.5 text-sm"
            >
              <option value="CUSTOMER">Customer</option>
              <option value="RESTAURANT_PARTNER">Restaurant Partner (Requires Admin Approval)</option>
              <option value="FESTIVAL_ORGANIZER">Festival Organizer (Requires Admin Approval)</option>
              <option value="DELIVERY_PARTNER">Delivery Partner (Requires Admin Approval)</option>
              <option value="NGO_PARTNER">NGO Partner (Requires Admin Approval)</option>
            </select>
            {(role === 'RESTAURANT_PARTNER' || role === 'NGO_PARTNER') && (
              <input
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="Restaurant / NGO Organization Name"
                className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2.5 text-sm"
              />
            )}
          </>
        )}

        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email address"
          className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2.5 text-sm"
        />
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2.5 text-sm"
        />

        <button
          type="submit"
          className="w-full rounded-xl bg-primary py-3 text-sm font-bold text-white hover:bg-primary-dark"
        >
          {mode === 'login' ? 'Sign In to FeastSave' : 'Create Account'}
        </button>
      </form>

      <div className="space-y-4 rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 text-primary-dark">
          <FiShield className="h-5 w-5" />
          <h2 className="font-display text-lg font-bold">Demo Accounts (Password: FeastSave@2026)</h2>
        </div>
        <p className="text-xs text-muted">
          Signing in automatically switches layouts, clears previous session notifications, and
          routes to the appropriate workspace:
        </p>
        <div className="grid gap-2">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              onClick={() => quickDemoLogin(acc.email)}
              className="flex items-center justify-between rounded-xl border border-[#E5E7EB] px-4 py-2.5 text-left text-xs hover:border-primary hover:bg-emerald-50/60"
            >
              <div>
                <div className="font-bold text-ink">{acc.label}</div>
                <div className="text-muted">{acc.email}</div>
              </div>
              <span className="rounded-lg bg-primary-light px-2.5 py-1 font-bold text-primary-dark">
                Sign In →
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
