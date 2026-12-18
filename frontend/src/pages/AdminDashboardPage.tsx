import React, { useEffect, useState } from 'react';
import {
  FiAlertOctagon,
  FiCheckCircle,
  FiHeadphones,
  FiShield,
  FiUserCheck,
} from 'react-icons/fi';
import { LuHeartHandshake } from 'react-icons/lu';
import { useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { apiRequest } from '../services/api';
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
    auditLogs: { id: string; action: string; actorRole: string; resourceId: string; timestamp: string }[];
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
    ]).then(([o, p, l, t, nr, dof, ds]) => {
      setOverview(o);
      setPending(p);
      setListings(l.listings);
      setTickets(t.tickets);
      setNgoRequests(nr.requests);
      setDonationOffers(dof.offers);
      setDonationStats(ds);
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-ink md:text-3xl">
          FeastSave Admin Governance & Safety Console
        </h1>
        <p className="text-xs text-muted">
          Partner verification, NGO demand/donation monitoring, support adjudication & food safety recalls
        </p>
      </div>

      {msg && (
        <div className="rounded-xl bg-amber-100 p-3 text-xs font-semibold text-amber-950">{msg}</div>
      )}

      {overview && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {Object.entries(overview.counts).map(([k, v]) => (
            <div key={k} className="rounded-2xl border border-[#E5E7EB] bg-white p-4 text-center shadow-sm">
              <div className="text-[10px] font-bold uppercase text-muted">{k}</div>
              <div className="mt-1 font-display text-2xl font-extrabold text-primary-dark">{v}</div>
            </div>
          ))}
        </div>
      )}

      {/* NGO Requests & Donations Monitoring */}
      {(section === 'overview' || section === 'donations') && (
        <div className="space-y-4 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <LuHeartHandshake className="h-5 w-5 text-primary" /> NGO Requests & Donation Monitoring
            </h2>
            {donationStats && (
              <div className="flex gap-3 text-xs font-semibold">
                <span>Fulfilled Donated Meals: {String(donationStats.measured.totalFulfilledDonatedMeals)}</span>
                <span>Unfulfilled Demand: {String(donationStats.measured.unfulfilledMealDemand)}</span>
                <span>Completion Rate: {String(donationStats.measured.donationCompletionRatePercent)}%</span>
              </div>
            )}
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <div className="mb-2 text-xs font-bold uppercase text-muted">
                NGO Food Requests ({ngoRequests.length})
              </div>
              {ngoRequests.length === 0 ? (
                <p className="text-xs text-muted">No NGO requests yet.</p>
              ) : (
                ngoRequests.map((r) => (
                  <div key={r.id} className="mb-2 rounded-xl border border-[#E5E7EB] p-3 text-xs">
                    <div className="flex justify-between font-bold">
                      <span>{r.ngoName}</span>
                      <span className="text-primary">{r.status}</span>
                    </div>
                    <div className="text-muted">
                      {r.title} • Committed {r.committedMealQuantity}/{r.requestedMealQuantity} • Received{' '}
                      {r.receivedMealQuantity}
                    </div>
                  </div>
                ))
              )}
            </div>
            <div>
              <div className="mb-2 text-xs font-bold uppercase text-muted">
                Donation Offers ({donationOffers.length})
              </div>
              {donationOffers.length === 0 ? (
                <p className="text-xs text-muted">No donation offers yet.</p>
              ) : (
                donationOffers.map((o) => (
                  <div key={o.id} className="mb-2 rounded-xl border border-[#E5E7EB] p-3 text-xs">
                    <div className="flex justify-between font-bold">
                      <span>
                        {o.sellerName} → {o.ngoName}
                      </span>
                      <span className="text-secondary">{o.status}</span>
                    </div>
                    <div className="text-muted">
                      Qty: {o.acceptedQuantity || o.offeredQuantity} • {o.fulfillmentMethod}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Support Ticket & Refund Queue */}
      {(section === 'overview' || section === 'support') && (
        <div className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <FiHeadphones className="h-5 w-5 text-primary" /> Customer Support Tickets & Refund Queue ({tickets.length})
          </h2>
          {tickets.length === 0 ? (
            <p className="text-xs text-muted">No customer support tickets open.</p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {tickets.map((t) => (
                <div key={t.id} className="space-y-2 rounded-xl border border-[#E5E7EB] p-4 text-xs">
                  <div className="flex items-center justify-between font-bold">
                    <span>
                      #{t.id} • {t.customerName}
                    </span>
                    <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] text-amber-900">
                      {t.priority} • {t.status}
                    </span>
                  </div>
                  <div className="font-semibold text-primary-dark">
                    {t.complaintCategory} {t.orderId ? `• Order ${t.orderId}` : ''}
                  </div>
                  <p className="text-ink/80">{t.description}</p>
                  {t.aiSummary && (
                    <div className="rounded-lg bg-canvas p-2 text-[11px] text-muted">
                      <strong>AI Summary:</strong> {t.aiSummary}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {t.evidenceIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => inspectEvidence(t.id)}
                        className="rounded-lg border border-[#E5E7EB] px-2.5 py-1 font-semibold hover:border-primary"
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
                              className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 font-semibold text-white"
                            >
                              <FiCheckCircle className="h-3 w-3" /> Approve Full Refund
                            </button>
                            <button
                              type="button"
                              onClick={() => handleResolveTicket(t.id, 'PARTIAL_REFUND')}
                              className="rounded-lg bg-secondary px-2.5 py-1 font-semibold text-white"
                            >
                              50% Partial Refund
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => handleResolveTicket(t.id, 'FOOD_SAFETY_ESCALATION')}
                          className="rounded-lg bg-red-600 px-2.5 py-1 font-semibold text-white"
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
            <div className="flex flex-wrap gap-3 rounded-xl bg-canvas p-3">
              {selectedEvidence.map((ev) => (
                <div key={ev.id} className="rounded-lg border bg-white p-2 text-[10px]">
                  {ev.dataUrl && <img src={ev.dataUrl} alt={ev.fileName} className="h-24 w-24 rounded object-cover" />}
                  <div className="mt-1 font-bold">{ev.fileName}</div>
                  <div className="max-w-[180px] text-muted">{ev.aiObservation}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {(section === 'overview' || section === 'verifications' || section === 'safety') && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <FiUserCheck className="h-5 w-5 text-primary" /> Partner Verification Queue
            </h2>
            {pending?.users.length === 0 ? (
              <p className="text-xs text-muted">All registered partners verified.</p>
            ) : (
              pending?.users.map((u) => (
                <div key={u.id} className="flex items-center justify-between rounded-xl border p-3 text-xs">
                  <div>
                    <div className="font-bold">{u.name}</div>
                    <div className="text-muted">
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

          <div className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <FiAlertOctagon className="h-5 w-5 text-red-600" /> Listing Safety & Instant Recall
            </h2>
            {listings.map((l) => (
              <div key={l.id} className="flex items-center justify-between rounded-xl border p-3 text-xs">
                <div>
                  <div className="font-bold">{l.title}</div>
                  <div className="text-muted">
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
      )}

      {(section === 'overview' || section === 'audit') && overview && (
        <div className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <FiShield className="h-5 w-5 text-secondary" /> Recent Audit Logs
          </h2>
          <div className="max-h-60 space-y-1.5 overflow-y-auto text-xs">
            {overview.auditLogs.map((log) => (
              <div key={log.id} className="flex justify-between rounded-lg bg-canvas px-3 py-2">
                <span>
                  <strong>{log.action}</strong> ({log.actorRole}) → {log.resourceId}
                </span>
                <span className="text-muted">{new Date(log.timestamp).toLocaleTimeString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
