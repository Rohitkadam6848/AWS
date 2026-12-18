import React, { useEffect, useState } from 'react';
import { AlertOctagon, ShieldAlert, UserCheck } from 'lucide-react';
import { useSelector } from 'react-redux';
import { apiRequest } from '../services/api';
import { RootState } from '../store/store';
import { FoodListingView } from '../types/api';

export const AdminDashboardPage: React.FC = () => {
  const { token } = useSelector((s: RootState) => s.auth);
  const [overview, setOverview] = useState<{
    counts: Record<string, number>;
    complaints: { id: string; listingId: string; severity: string; description: string }[];
    auditLogs: { id: string; action: string; actorRole: string; resourceId: string; timestamp: string }[];
  } | null>(null);
  const [pending, setPending] = useState<{
    users: { id: string; name: string; email: string; role: string }[];
  } | null>(null);
  const [listings, setListings] = useState<FoodListingView[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const load = () => {
    if (!token) return;
    Promise.all([
      apiRequest<NonNullable<typeof overview>>('/admin/overview', { token }),
      apiRequest<NonNullable<typeof pending>>('/admin/verifications', { token }),
      apiRequest<{ listings: FoodListingView[] }>('/listings?includeInactive=true', { token }),
    ]).then(([o, p, l]) => {
      setOverview(o);
      setPending(p);
      setListings(l.listings);
    });
  };

  useEffect(() => {
    load();
  }, [token]);

  const handleVerifyUser = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    if (!token) return;
    await apiRequest(`/admin/verifications/USER/${id}`, {
      method: 'PATCH',
      token,
      body: JSON.stringify({ status }),
    });
    setMsg(`Partner ${id} marked ${status}`);
    load();
  };

  const handleRecall = async (listingId: string) => {
    if (!token) return;
    await apiRequest(`/listings/${listingId}/recall`, {
      method: 'POST',
      token,
      body: JSON.stringify({ reason: 'Admin safety precaution recall' }),
    });
    setMsg(`Listing ${listingId} RECALLED — orders & donations blocked immediately.`);
    load();
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8">
      <div>
        <h1 className="font-display text-3xl font-extrabold text-ink">
          FeastSave Admin Governance & Food Safety Console
        </h1>
        <p className="text-sm text-ink/65">
          Partner approvals, instant food recalls, safety complaints & immutable audit logs
        </p>
      </div>

      {msg && <div className="rounded-xl bg-amber-100 p-3 text-sm font-semibold text-amber-950">{msg}</div>}

      {overview && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {Object.entries(overview.counts).map(([k, v]) => (
            <div key={k} className="rounded-2xl border bg-white p-4 text-center shadow-sm">
              <div className="text-[11px] font-bold uppercase text-ink/55">{k}</div>
              <div className="mt-1 font-display text-2xl font-extrabold text-primary-dark">{v}</div>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Partner Verification Queue */}
        <div className="space-y-3 rounded-2xl border bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <UserCheck className="h-5 w-5 text-primary" /> Partner Verification Queue
          </h2>
          {pending?.users.length === 0 ? (
            <p className="text-xs text-ink/60">All registered partners verified.</p>
          ) : (
            pending?.users.map((u) => (
              <div key={u.id} className="flex items-center justify-between rounded-xl border p-3 text-xs">
                <div>
                  <div className="font-bold">{u.name}</div>
                  <div className="text-ink/60">
                    {u.email} • {u.role}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleVerifyUser(u.id, 'APPROVED')}
                    className="rounded-lg bg-primary px-3 py-1 font-semibold text-white"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleVerifyUser(u.id, 'REJECTED')}
                    className="rounded-lg bg-red-600 px-3 py-1 font-semibold text-white"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Food Recall Moderation */}
        <div className="space-y-3 rounded-2xl border bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <AlertOctagon className="h-5 w-5 text-red-600" /> Listing Safety & Instant Recall
          </h2>
          {listings.map((l) => (
            <div key={l.id} className="flex items-center justify-between rounded-xl border p-3 text-xs">
              <div>
                <div className="font-bold">{l.title}</div>
                <div className="text-ink/60">
                  Batch {l.batchId} • Status: <strong>{l.status}</strong>
                </div>
              </div>
              {l.status !== 'RECALLED' && (
                <button
                  type="button"
                  onClick={() => handleRecall(l.id)}
                  className="rounded-lg bg-red-600 px-3 py-1.5 font-semibold text-white hover:bg-red-700"
                >
                  Recall Batch
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Audit Logs */}
      {overview && (
        <div className="space-y-3 rounded-2xl border bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <ShieldAlert className="h-5 w-5 text-secondary" /> Recent Audit Logs
          </h2>
          <div className="max-h-60 space-y-1.5 overflow-y-auto text-xs">
            {overview.auditLogs.map((log) => (
              <div key={log.id} className="flex justify-between rounded-lg bg-canvas px-3 py-2">
                <span>
                  <strong>{log.action}</strong> ({log.actorRole}) → {log.resourceId}
                </span>
                <span className="text-ink/55">{new Date(log.timestamp).toLocaleTimeString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
