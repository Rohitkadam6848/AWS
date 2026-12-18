import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  HandHeart,
  Headphones,
  Search,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { GeographicalAnalyticsMap } from '../components/map';
import { ConfirmationModal, StatCard } from '../components/ui';
import { apiRequest } from '../services/api';
import { fetchAdminGeoAnalytics } from '../services/geospatialService';
import { RootState } from '../store/store';
import {
  ComplaintEvidence,
  DonationOffer,
  FoodListingView,
  FoodRequest,
  SupportTicket,
} from '../types/api';

export const AdminDashboardPage: React.FC = () => {
  const { token } = useSelector((s: RootState) => s.auth);
  const location = useLocation();
  const [overview, setOverview] = useState<{
    counts: Record<string, number>;
    complaints: { id: string; listingId: string; severity: string; description: string }[];
    auditLogs: {
      id: string;
      action: string;
      actorRole: string;
      resourceId: string;
      timestamp: string;
    }[];
  } | null>(null);
  const [pending, setPending] = useState<{
    users: { id: string; name: string; email: string; role: string }[];
  } | null>(null);
  const [listings, setListings] = useState<FoodListingView[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ngoRequests, setNgoRequests] = useState<FoodRequest[]>([]);
  const [donationOffers, setDonationOffers] = useState<DonationOffer[]>([]);
  const [donationStats, setDonationStats] = useState<{
    measured: Record<string, unknown>;
    estimated: Record<string, unknown>;
  } | null>(null);
  const [selectedEvidence, setSelectedEvidence] = useState<ComplaintEvidence[]>([]);
  const [geoAnalytics, setGeoAnalytics] = useState<Awaited<
    ReturnType<typeof fetchAdminGeoAnalytics>
  > | null>(null);
  const [geoStatusFilter, setGeoStatusFilter] = useState('');
  const [listingSearch, setListingSearch] = useState('');
  const [recallTargetId, setRecallTargetId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const path = location.pathname;
  const section = path.endsWith('/verifications')
    ? 'verifications'
    : path.endsWith('/donations')
      ? 'donations'
      : path.endsWith('/safety')
        ? 'safety'
        : path.endsWith('/support')
          ? 'support'
          : path.endsWith('/audit')
            ? 'audit'
            : 'overview';

  const load = () => {
    if (!token) return;
    Promise.all([
      apiRequest<NonNullable<typeof overview>>('/admin/overview', { token }),
      apiRequest<NonNullable<typeof pending>>('/admin/verifications', { token }),
      apiRequest<{ listings: FoodListingView[] }>('/listings?includeInactive=true', { token }),
      apiRequest<{ tickets: SupportTicket[] }>('/support/tickets', { token }),
      apiRequest<{ requests: FoodRequest[] }>('/admin/ngo-requests', { token }),
      apiRequest<{ offers: DonationOffer[] }>('/admin/donation-offers', { token }),
      apiRequest<NonNullable<typeof donationStats>>('/admin/donation-analytics', { token }),
      fetchAdminGeoAnalytics(token, { activityStatus: geoStatusFilter || undefined }).catch(() => null),
    ]).then(([o, p, l, t, nr, dof, ds, ga]) => {
      setOverview(o);
      setPending(p);
      setListings(l.listings ?? []);
      setTickets(t.tickets ?? []);
      setNgoRequests(nr.requests ?? []);
      setDonationOffers(dof.offers ?? []);
      setDonationStats(ds);
      if (ga) setGeoAnalytics(ga);
    });
  };

  useEffect(() => {
    load();
  }, [token, geoStatusFilter]);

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

  const confirmRecall = async () => {
    if (!token || !recallTargetId) return;
    await apiRequest(`/listings/${recallTargetId}/recall`, {
      method: 'POST',
      token,
      body: JSON.stringify({ reason: 'Admin safety precaution recall' }),
    });
    setMsg(`Listing ${recallTargetId} RECALLED — orders & donations blocked immediately.`);
    setRecallTargetId(null);
    load();
  };

  const inspectEvidence = async (ticketId: string) => {
    if (!token) return;
    const res = await apiRequest<{ evidence: ComplaintEvidence[] }>(`/support/tickets/${ticketId}`, {
      token,
    });
    setSelectedEvidence(res.evidence);
  };

  const handleResolveTicket = async (
    ticketId: string,
    resolutionType: 'FULL_REFUND' | 'PARTIAL_REFUND' | 'FOOD_SAFETY_ESCALATION'
  ) => {
    if (!token) return;
    try {
      await apiRequest(`/admin/support/tickets/${ticketId}/resolve`, {
        method: 'POST',
        token,
        body: JSON.stringify({
          resolutionType,
          note: `Admin approved ${resolutionType} after reviewing order & evidence`,
        }),
      });
      setMsg(`Support Ticket #${ticketId} resolved with ${resolutionType}.`);
      load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to resolve ticket');
    }
  };

  const filteredListings = listings.filter((l) =>
    listingSearch.trim()
      ? l.title.toLowerCase().includes(listingSearch.toLowerCase()) ||
        l.batchId.toLowerCase().includes(listingSearch.toLowerCase())
      : true
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#1C1C1C] md:text-3xl">
          FeastSave Admin Governance &amp; Safety Console
        </h2>
        <p className="text-xs text-[#696969]">
          Partner verification, NGO demand/donation monitoring, support adjudication &amp; food
          safety recalls
        </p>
      </div>

      {msg && (
        <div className="rounded-xl border border-[#F5A623]/30 bg-[#FEF6E7] p-3 text-xs font-semibold text-[#1C1C1C]">
          {msg}
        </div>
      )}

      <ConfirmationModal
        open={Boolean(recallTargetId)}
        title="Trigger Immediate Food Safety Recall?"
        description="Recalling this batch blocks all customer orders and NGO donations immediately and notifies affected participants."
        confirmLabel="Recall Batch Now"
        variant="danger"
        onConfirm={confirmRecall}
        onCancel={() => setRecallTargetId(null)}
      />

      {overview && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {Object.entries(overview.counts).map(([k, v]) => (
            <StatCard key={k} title={k} value={v} accent="red" />
          ))}
        </div>
      )}

      {(section === 'overview' || section === 'donations') && (
        <div className="space-y-4 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
              <HandHeart className="h-5 w-5 text-[#24963F]" /> NGO Requests &amp; Donation
              Monitoring
            </h3>
            {donationStats && (
              <div className="flex flex-wrap gap-3 text-xs font-semibold text-[#696969]">
                <span>
                  Fulfilled Donated Meals: {String(donationStats.measured.totalFulfilledDonatedMeals)}
                </span>
                <span>
                  Unfulfilled Demand: {String(donationStats.measured.unfulfilledMealDemand)}
                </span>
                <span className="text-[#24963F]">
                  Completion Rate: {String(donationStats.measured.donationCompletionRatePercent)}%
                </span>
              </div>
            )}
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <div className="mb-2 text-xs font-bold uppercase text-[#696969]">
                NGO Food Requests ({ngoRequests.length})
              </div>
              {ngoRequests.length === 0 ? (
                <p className="text-xs text-[#696969]">No NGO requests yet.</p>
              ) : (
                ngoRequests.map((r) => (
                  <div key={r.id} className="mb-2 rounded-xl border border-[#E8E8E8] p-3 text-xs">
                    <div className="flex justify-between font-bold">
                      <span>{r.ngoName}</span>
                      <span className="text-[#24963F]">{r.status}</span>
                    </div>
                    <div className="text-[#696969]">
                      {r.title} • Committed {r.committedMealQuantity}/{r.requestedMealQuantity} •
                      Received {r.receivedMealQuantity}
                    </div>
                  </div>
                ))
              )}
            </div>
            <div>
              <div className="mb-2 text-xs font-bold uppercase text-[#696969]">
                Donation Offers ({donationOffers.length})
              </div>
              {donationOffers.length === 0 ? (
                <p className="text-xs text-[#696969]">No donation offers yet.</p>
              ) : (
                donationOffers.map((o) => (
                  <div key={o.id} className="mb-2 rounded-xl border border-[#E8E8E8] p-3 text-xs">
                    <div className="flex justify-between font-bold">
                      <span>
                        {o.sellerName} &rarr; {o.ngoName}
                      </span>
                      <span className="text-[#E23744]">{o.status}</span>
                    </div>
                    <div className="text-[#696969]">
                      Qty: {o.acceptedQuantity || o.offeredQuantity} • {o.fulfillmentMethod}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {(section === 'overview' || section === 'support') && (
        <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
            <Headphones className="h-5 w-5 text-[#E23744]" /> Customer Support Tickets &amp; Refund
            Queue ({tickets.length})
          </h3>
          {tickets.length === 0 ? (
            <p className="text-xs text-[#696969]">No customer support tickets open.</p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {tickets.map((t) => (
                <div
                  key={t.id}
                  className="space-y-2 rounded-xl border border-[#E8E8E8] p-4 text-xs"
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>
                      #{t.id} • {t.customerName}
                    </span>
                    <span className="rounded-md bg-[#FEF6E7] px-2 py-0.5 text-[10px] text-[#1C1C1C]">
                      {t.priority} • {t.status}
                    </span>
                  </div>
                  <div className="font-semibold text-[#E23744]">
                    {t.complaintCategory} {t.orderId ? `• Order ${t.orderId}` : ''}
                  </div>
                  <p className="text-[#696969]">{t.description}</p>
                  {t.aiSummary && (
                    <div className="rounded-lg bg-[#F8F8F8] p-2 text-[11px] text-[#696969]">
                      <strong>AI Summary:</strong> {t.aiSummary}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {t.evidenceIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => inspectEvidence(t.id)}
                        className="rounded-lg border border-[#E8E8E8] px-2.5 py-1 font-semibold hover:border-[#E23744]"
                      >
                        View Evidence ({t.evidenceIds.length})
                      </button>
                    )}
                    {t.status !== 'RESOLVED' && (
                      <>
                        {t.orderId && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleResolveTicket(t.id, 'FULL_REFUND')}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#24963F] px-2.5 py-1 font-semibold text-white"
                            >
                              <CheckCircle2 className="h-3 w-3" /> Approve Full Refund
                            </button>
                            <button
                              type="button"
                              onClick={() => handleResolveTicket(t.id, 'PARTIAL_REFUND')}
                              className="rounded-lg bg-[#F5A623] px-2.5 py-1 font-semibold text-white"
                            >
                              50% Partial Refund
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => handleResolveTicket(t.id, 'FOOD_SAFETY_ESCALATION')}
                          className="rounded-lg bg-[#DC2626] px-2.5 py-1 font-semibold text-white"
                        >
                          Safety Escalate
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {selectedEvidence.length > 0 && (
            <div className="flex flex-wrap gap-3 rounded-xl bg-[#F8F8F8] p-3">
              {selectedEvidence.map((ev) => (
                <div key={ev.id} className="rounded-lg border border-[#E8E8E8] bg-white p-2 text-[10px]">
                  {ev.dataUrl && (
                    <img
                      src={ev.dataUrl}
                      alt={ev.fileName}
                      className="h-24 w-24 rounded object-cover"
                    />
                  )}
                  <div className="mt-1 font-bold">{ev.fileName}</div>
                  <div className="max-w-[180px] text-[#696969]">{ev.aiObservation}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {(section === 'overview' || section === 'verifications' || section === 'safety') && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
              <UserCheck className="h-5 w-5 text-[#24963F]" /> Partner Verification Queue
            </h3>
            {pending?.users.length === 0 ? (
              <p className="text-xs text-[#696969]">All registered partners verified.</p>
            ) : (
              pending?.users.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between rounded-xl border border-[#E8E8E8] p-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#1C1C1C]">{u.name}</div>
                    <div className="text-[#696969]">
                      {u.email} • {u.role}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleVerifyUser(u.id, 'APPROVED')}
                      className="rounded-lg bg-[#24963F] px-3 py-1 font-semibold text-white"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVerifyUser(u.id, 'REJECTED')}
                      className="rounded-lg bg-[#DC2626] px-3 py-1 font-semibold text-white"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
                <AlertOctagon className="h-5 w-5 text-[#DC2626]" /> Listing Safety &amp; Instant
                Recall
              </h3>
              <div className="relative">
                <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-[#696969]" />
                <input
                  value={listingSearch}
                  onChange={(e) => setListingSearch(e.target.value)}
                  placeholder="Filter batches..."
                  className="rounded-lg border border-[#E8E8E8] py-1 pl-7 pr-2.5 text-xs"
                />
              </div>
            </div>
            {filteredListings.map((l) => (
              <div
                key={l.id}
                className="flex items-center justify-between rounded-xl border border-[#E8E8E8] p-3 text-xs"
              >
                <div>
                  <div className="font-bold text-[#1C1C1C]">{l.title}</div>
                  <div className="text-[#696969]">
                    Batch {l.batchId} • Status: <strong>{l.status}</strong>
                  </div>
                </div>
                {l.status !== 'RECALLED' && (
                  <button
                    type="button"
                    onClick={() => setRecallTargetId(l.id)}
                    className="rounded-lg bg-[#DC2626] px-3 py-1.5 font-semibold text-white hover:bg-[#B91C1C]"
                  >
                    Recall Batch
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {(section === 'overview' || section === 'audit') && overview && (
        <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
            <ShieldCheck className="h-5 w-5 text-[#E23744]" /> Recent Audit Logs
          </h3>
          <div className="max-h-60 space-y-1.5 overflow-y-auto text-xs">
            {overview.auditLogs.map((log) => (
              <div
                key={log.id}
                className="flex justify-between rounded-lg bg-[#F8F8F8] px-3 py-2"
              >
                <span>
                  <strong>{log.action}</strong> ({log.actorRole}) &rarr; {log.resourceId}
                </span>
                <span className="text-[#696969]">
                  {new Date(log.timestamp).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {(section === 'overview' || section === 'audit' || section === 'donations') &&
        geoAnalytics?.featureCollection && (
          <div className="space-y-4 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-[#1C1C1C]">
                Geographical Platform Coverage &amp; Heatmap Analytics
              </h3>
              <select
                value={geoStatusFilter}
                onChange={(e) => setGeoStatusFilter(e.target.value)}
                className="rounded-xl border border-[#E8E8E8] px-3 py-1.5 text-xs"
              >
                <option value="">All Activity Statuses</option>
                <option value="ACTIVE">Active Surplus Only</option>
                <option value="SOLD_OUT">Sold Out</option>
              </select>
            </div>
            <GeographicalAnalyticsMap
              featureCollection={geoAnalytics.featureCollection}
              localityMetrics={geoAnalytics.localityMetrics}
              privacyNote={geoAnalytics.privacyNote}
            />
          </div>
        )}
    </div>
  );
};
