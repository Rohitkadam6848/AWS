import React, { useState } from 'react';
import { FiHeart, FiMapPin, FiPlus, FiUser } from 'react-icons/fi';
import { LuLeaf } from 'react-icons/lu';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { apiRequest } from '../services/api';
import { RootState, setSession } from '../store/store';
import { User } from '../types/api';

export const ProfilePage: React.FC = () => {
  const dispatch = useDispatch();
  const { user, token } = useSelector((s: RootState) => s.auth);
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [area, setArea] = useState('Koregaon Park');
  const [addressLine, setAddressLine] = useState('');
  const [pincode, setPincode] = useState('411001');
  const [msg, setMsg] = useState<string | null>(null);

  if (!user || !token) {
    return <div className="p-8 text-center text-sm">Please sign in to view your profile.</div>;
  }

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
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-ink">My FeastSave Account</h1>
          <p className="text-sm text-muted">
            Loyalty Points: <strong className="text-primary">{user.loyaltyPoints} pts</strong>
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/orders"
            className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-bold hover:border-primary"
          >
            Orders & QR
          </Link>
          <Link
            to="/support"
            className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-bold hover:border-primary"
          >
            Support Tickets
          </Link>
          <Link
            to="/impact"
            className="inline-flex items-center gap-1 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white"
          >
            <LuLeaf className="h-3.5 w-3.5" /> Personal Impact
          </Link>
        </div>
      </div>

      {msg && <div className="rounded-xl bg-primary-light p-3 text-xs font-semibold text-primary-dark">{msg}</div>}

      <div className="grid gap-6 md:grid-cols-2">
        <form onSubmit={handleSaveProfile} className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <FiUser className="h-5 w-5 text-primary" /> Profile Details
          </h2>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm"
          />
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm"
          />
          <div className="text-xs text-muted">Email: {user.email}</div>
          <button type="submit" className="rounded-xl bg-primary px-5 py-2 text-xs font-bold text-white">
            Save Changes
          </button>
        </form>

        <div className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <FiMapPin className="h-5 w-5 text-secondary" /> Saved Pune Delivery Addresses
          </h2>
          <div className="space-y-2">
            {user.addresses.map((a) => (
              <div key={a.id} className="rounded-xl bg-canvas p-3 text-xs">
                <div className="font-bold text-ink">{a.label}</div>
                <div className="text-muted">
                  {a.addressLine}, {a.area} — {a.pincode}
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddAddress} className="space-y-2 border-t border-[#E5E7EB] pt-3">
            <div className="grid grid-cols-2 gap-2">
              <select
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs"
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
                className="rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs"
              />
            </div>
            <input
              value={addressLine}
              onChange={(e) => setAddressLine(e.target.value)}
              placeholder="Flat / Building / Street..."
              className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-secondary px-4 py-2 text-xs font-bold text-white"
            >
              <FiPlus className="h-3.5 w-3.5" /> Save Address
            </button>
          </form>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          <FiHeart className="h-5 w-5 text-red-500" /> Saved Favorites ({user.favorites.length})
        </h2>
        <p className="mt-1 text-xs text-muted">
          Favorite kitchens and surplus items are highlighted across the marketplace.
        </p>
      </div>
    </div>
  );
};
