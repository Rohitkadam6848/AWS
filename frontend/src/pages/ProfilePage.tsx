import React, { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Heart,
  Leaf,
  MapPin,
  Plus,
  ShoppingBag,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { LocationPicker } from '../components/map';
import { StatCard } from '../components/ui';
import { apiRequest } from '../services/api';
import { RootState, setActiveLocation, setSession } from '../store/store';
import { Order, User } from '../types/api';

export const ProfilePage: React.FC = () => {
  const dispatch = useDispatch();
  const { user, token } = useSelector((s: RootState) => s.auth);
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [label, setLabel] = useState('Home');
  const [area, setArea] = useState('Koregaon Park');
  const [addressLine, setAddressLine] = useState('');
  const [pincode, setPincode] = useState('411001');
  const [latLng, setLatLng] = useState({ lat: 18.5362, lng: 73.894 });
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
        label: `${label} (${area})`,
        addressLine,
        area,
        locality: area,
        city: 'Pune',
        state: 'Maharashtra',
        country: 'India',
        pincode,
        postalCode: pincode,
        formattedAddress: `${addressLine}, ${area}, Pune`,
        lat: latLng.lat,
        lng: latLng.lng,
        isDefault: user.addresses.length === 0,
      }),
    });
    dispatch(setSession({ user: { ...user, addresses: res.addresses }, token }));
    setAddressLine('');
    setMsg('Saved new Mapbox-pinned delivery address.');
  };

  const handleSetDefaultAddress = async (addressId: string) => {
    const res = await apiRequest<{ addresses: User['addresses'] }>(
      `/users/addresses/${addressId}/default`,
      { method: 'PATCH', token }
    );
    dispatch(setSession({ user: { ...user, addresses: res.addresses }, token }));
    const def = res.addresses.find((a) => a.id === addressId);
    if (def) {
      dispatch(
        setActiveLocation({
          label: def.label,
          formattedAddress: def.formattedAddress || def.addressLine,
          locality: def.locality || def.area,
          area: def.area,
          city: def.city,
          state: def.state || 'Maharashtra',
          country: def.country || 'India',
          postalCode: def.postalCode || def.pincode,
          lat: def.lat,
          lng: def.lng,
          source: 'SAVED',
        })
      );
    }
    setMsg('Default delivery address updated.');
  };

  const handleDeleteAddress = async (addressId: string) => {
    const res = await apiRequest<{ addresses: User['addresses'] }>(
      `/users/addresses/${addressId}`,
      { method: 'DELETE', token }
    );
    dispatch(setSession({ user: { ...user, addresses: res.addresses }, token }));
    setMsg('Address removed.');
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#1C1C1C]">
            My FeastSave Dashboard
          </h1>
          <p className="text-sm text-[#696969]">
            Manage your profile, Mapbox-pinned delivery addresses, favorites, and rescue impact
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
          className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card h-fit"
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

        <div className="space-y-4 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
            <MapPin className="h-5 w-5 text-[#E23744]" /> Saved Pune Delivery Addresses
          </h2>
          <div className="space-y-2">
            {user.addresses.map((a) => (
              <div
                key={a.id}
                className="flex items-start justify-between gap-2 rounded-xl bg-[#F8F8F8] p-3 text-xs"
              >
                <div>
                  <div className="font-bold text-[#1C1C1C]">
                    {a.label}
                    {a.isDefault && (
                      <span className="ml-2 inline-flex items-center gap-0.5 rounded-full bg-[#EAF7EE] px-2 py-0.5 text-[10px] font-bold text-[#24963F]">
                        <CheckCircle2 className="h-2.5 w-2.5" /> Default
                      </span>
                    )}
                  </div>
                  <div className="text-[#696969]">
                    {a.addressLine}, {a.area} &mdash; {a.pincode}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {!a.isDefault && (
                    <button
                      type="button"
                      onClick={() => handleSetDefaultAddress(a.id)}
                      className="rounded-lg border border-[#E8E8E8] bg-white px-2 py-1 text-[11px] font-semibold text-[#1C1C1C] hover:border-[#24963F] hover:text-[#24963F]"
                    >
                      Set Default
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Delete saved address"
                    onClick={() => handleDeleteAddress(a.id)}
                    className="rounded-lg p-1 text-[#696969] hover:text-[#DC2626]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddAddress} className="space-y-3 border-t border-[#E8E8E8] pt-3">
            <div className="text-xs font-bold text-[#1C1C1C]">
              Pin New Address with Mapbox
            </div>
            <LocationPicker
              initialLat={latLng.lat}
              initialLng={latLng.lng}
              heightClassName="h-44"
              onChange={(loc) => {
                setLatLng({ lat: loc.lat, lng: loc.lng });
                setArea(loc.locality);
                setAddressLine(loc.formattedAddress);
                setPincode(loc.postalCode || '411001');
              }}
            />

            <div className="grid grid-cols-3 gap-2">
              <select
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="rounded-xl border border-[#E8E8E8] px-3 py-2 text-xs"
              >
                <option value="Home">Home</option>
                <option value="Work">Work</option>
                <option value="Other">Other</option>
              </select>
              <input
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="Locality"
                className="rounded-xl border border-[#E8E8E8] px-3 py-2 text-xs"
              />
              <input
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="Postal Code"
                className="rounded-xl border border-[#E8E8E8] px-3 py-2 text-xs"
              />
            </div>
            <input
              required
              value={addressLine}
              onChange={(e) => setAddressLine(e.target.value)}
              placeholder="Flat / Building / Street / Landmark..."
              className="w-full rounded-xl border border-[#E8E8E8] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-[#E23744] px-4 py-2 text-xs font-bold text-white hover:bg-[#CB202D]"
            >
              <Plus className="h-3.5 w-3.5" /> Save Pinned Address
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
