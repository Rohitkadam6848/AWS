import React, { useEffect, useState } from 'react';
import { Award, Heart, Leaf, MapPin, Plus, ShoppingBag, User as UserIcon } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { StatCard } from '../components/ui';
import { apiRequest } from '../services/api';
import { RootState, setSession } from '../store/store';
import { Order, User } from '../types/api';

export const ProfilePage: React.FC = () => {
  const dispatch = useDispatch();
  const { user, token } = useSelector((s: RootState) => s.auth);
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [area, setArea] = useState('Koregaon Park');
  const [addressLine, setAddressLine] = useState('');
  const [pincode, setPincode] = useState('411001');
  const [orders, setOrders] = useState<Order[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    apiRequest<{ orders: Order[] }>('/orders', { token })
      .then((res) => setOrders(res.orders))
      .catch(() => {});
  }, [token]);

  if (!user || !token) {
    return (
      <div className="p-8 text-center text-sm text-[#696969]">
        Please sign in to view your profile.
      </div>
    );
  }

  const totalSaved = orders.reduce((s, o) => s + (o.discountSavings || 0), 0);
  const mealsRescued = orders
    .filter((o) => o.orderType !== 'REGULAR' && o.status !== 'CANCELLED')
    .reduce((s, o) => s + o.items.reduce((q, i) => q + i.quantity, 0), 0);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiRequest<{ user: User }>('/users/profile', {
      method: 'PUT',
      token,
      body: JSON.stringify({ name, phone }),
    });
    dispatch(setSession({ user: res.user, token }));
    setMsg('Profile updated.');
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addressLine.trim()) return;
    const res = await apiRequest<{ addresses: User['addresses'] }>('/users/addresses', {
      method: 'POST',
      token,
      body: JSON.stringify({
        label: area,
        addressLine,
        area,
        city: 'Pune',
        pincode,
        lat: area === 'Baner' ? 18.559 : 18.5362,
        lng: area === 'Baner' ? 73.7868 : 73.894,
      }),
    });
    dispatch(setSession({ user: { ...user, addresses: res.addresses }, token }));
    setAddressLine('');
    setMsg('Saved new delivery address.');
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#1C1C1C]">
            My FeastSave Dashboard
          </h1>
          <p className="text-sm text-[#696969]">
            Manage your profile, saved addresses, favorites, and personal rescue impact
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/orders"
            className="rounded-xl border border-[#E8E8E8] bg-white px-4 py-2 text-xs font-bold text-[#1C1C1C] hover:border-[#E23744]"
          >
            All Orders &amp; QR
          </Link>
          <Link
            to="/support"
            className="rounded-xl border border-[#E8E8E8] bg-white px-4 py-2 text-xs font-bold text-[#1C1C1C] hover:border-[#E23744]"
          >
            Support Tickets
          </Link>
          <Link
            to="/impact"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#24963F] px-4 py-2 text-xs font-bold text-white"
          >
            <Leaf className="h-3.5 w-3.5" /> Platform Impact
          </Link>
        </div>
      </div>

      {msg && (
        <div className="rounded-xl border border-[#24963F]/25 bg-[#EAF7EE] p-3 text-xs font-semibold text-[#24963F]">
          {msg}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Money Saved"
          value={`₹${totalSaved}`}
          subtitle="Across surplus & festival orders"
          icon={<Award className="h-5 w-5" />}
          accent="green"
        />
        <StatCard
          title="Meals Rescued"
          value={mealsRescued}
          subtitle={`Est. ${(mealsRescued * 0.45).toFixed(1)} kg food saved`}
          icon={<Leaf className="h-5 w-5" />}
          accent="green"
        />
        <StatCard
          title="Orders Placed"
          value={orders.length}
          subtitle="Regular & rescue food"
          icon={<ShoppingBag className="h-5 w-5" />}
          accent="red"
        />
        <StatCard
          title="Loyalty Points"
          value={`${user.loyaltyPoints} pts`}
          subtitle={`${user.favorites.length} saved favorites`}
          icon={<Heart className="h-5 w-5" />}
          accent="amber"
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <form
          onSubmit={handleSaveProfile}
          className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card"
        >
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
            <UserIcon className="h-5 w-5 text-[#E23744]" /> Profile Details
          </h2>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-[#E8E8E8] px-3 py-2 text-sm focus:border-[#E23744] focus:outline-none"
          />
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-xl border border-[#E8E8E8] px-3 py-2 text-sm focus:border-[#E23744] focus:outline-none"
          />
          <div className="text-xs text-[#696969]">Email: {user.email}</div>
          <button
            type="submit"
            className="rounded-xl bg-[#E23744] px-5 py-2 text-xs font-bold text-white transition hover:bg-[#CB202D]"
          >
            Save Changes
          </button>
        </form>

        <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
            <MapPin className="h-5 w-5 text-[#E23744]" /> Saved Pune Delivery Addresses
          </h2>
          <div className="space-y-2">
            {user.addresses.map((a) => (
              <div key={a.id} className="rounded-xl bg-[#F8F8F8] p-3 text-xs">
                <div className="font-bold text-[#1C1C1C]">{a.label}</div>
                <div className="text-[#696969]">
                  {a.addressLine}, {a.area} &mdash; {a.pincode}
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddAddress} className="space-y-2 border-t border-[#E8E8E8] pt-3">
            <div className="grid grid-cols-2 gap-2">
              <select
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="rounded-xl border border-[#E8E8E8] px-3 py-2 text-xs"
              >
                <option value="Koregaon Park">Koregaon Park</option>
                <option value="Baner">Baner</option>
                <option value="Viman Nagar">Viman Nagar</option>
                <option value="Shivajinagar">Shivajinagar</option>
              </select>
              <input
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="Pincode"
                className="rounded-xl border border-[#E8E8E8] px-3 py-2 text-xs"
              />
            </div>
            <input
              value={addressLine}
              onChange={(e) => setAddressLine(e.target.value)}
              placeholder="Flat / Building / Street..."
              className="w-full rounded-xl border border-[#E8E8E8] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-[#E23744] px-4 py-2 text-xs font-bold text-white hover:bg-[#CB202D]"
            >
              <Plus className="h-3.5 w-3.5" /> Save Address
            </button>
          </form>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
            <Heart className="h-5 w-5 text-[#E23744]" /> Saved Favorites ({user.favorites.length})
          </h2>
          <Link to="/marketplace" className="text-xs font-semibold text-[#E23744] hover:underline">
            Browse Favorites &rarr;
          </Link>
        </div>
        <p className="mt-1 text-xs text-[#696969]">
          Favorite kitchens and surplus items are highlighted across your FeastSave discovery feed.
        </p>
      </div>
    </div>
  );
};
