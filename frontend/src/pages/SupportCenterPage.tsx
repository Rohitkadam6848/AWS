import React, { useEffect, useState } from 'react';
import {
  FiAlertCircle,
  FiCamera,
  FiCheckCircle,
  FiHeadphones,
  FiSend,
  FiShield,
} from 'react-icons/fi';
import { LuBot } from 'react-icons/lu';
import { useSelector } from 'react-redux';
import { apiRequest } from '../services/api';
import { RootState } from '../store/store';
import {
  ComplaintEvidence,
  Order,
  RefundRequest,
  SupportTicket,
} from '../types/api';

export const SupportCenterPage: React.FC = () => {
  const { token } = useSelector((s: RootState) => s.auth);
  const [orders, setOrders] = useState<Order[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<{
    ticket: SupportTicket;
    evidence: ComplaintEvidence[];
    refund?: RefundRequest;
  } | null>(null);

  const [orderId, setOrderId] = useState('');
  const [category, setCategory] = useState('DAMAGED_PACKAGING');
  const [description, setDescription] = useState('');
  const [aiReply, setAiReply] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const loadAll = () => {
    if (!token) return;
    Promise.all([
      apiRequest<{ orders: Order[] }>('/support/orders', { token }),
      apiRequest<{ tickets: SupportTicket[] }>('/support/tickets', { token }),
    ]).then(([o, t]) => {
      setOrders(o.orders);
      setTickets(t.tickets);
      if (o.orders[0] && !orderId) setOrderId(o.orders[0].id);
      if (t.tickets[0] && !selectedTicket) {
        loadTicketDetail(t.tickets[0].id);
      }
    });
  };

  const loadTicketDetail = (ticketId: string) => {
    if (!token) return;
    apiRequest<{ ticket: SupportTicket; evidence: ComplaintEvidence[]; refund?: RefundRequest }>(
      `/support/tickets/${ticketId}`,
      { token }
    ).then(setSelectedTicket);
  };

  useEffect(() => {
    loadAll();
  }, [token]);

  const handleAskAssist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !description.trim()) return;
    const res = await apiRequest<{
      reply: { content: string };
      ticketId?: string;
      providerNote: string;
    }>('/support/assistant/chat', {
      method: 'POST',
      token,
      body: JSON.stringify({
        message: description,
        orderId: orderId || undefined,
        autoCreateTicket: true,
      }),
    });
    setAiReply(`${res.reply.content}\n\n(${res.providerNote})`);
    setDescription('');
    loadAll();
    if (res.ticketId) loadTicketDetail(res.ticketId);
  };

  const handleCreateDirectTicket = async () => {
    if (!token || !description.trim()) return;
    const res = await apiRequest<{ ticket: SupportTicket }>('/support/tickets', {
      method: 'POST',
      token,
      body: JSON.stringify({
        orderId: orderId || undefined,
        complaintCategory: category,
        description,
      }),
    });
    setMsg(`Support ticket #${res.ticket.id} created.`);
    setDescription('');
    loadAll();
    loadTicketDetail(res.ticket.id);
  };

  const handleEvidenceUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedTicket || !token) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await apiRequest(`/support/tickets/${selectedTicket.ticket.id}/evidence`, {
          method: 'POST',
          token,
          body: JSON.stringify({
            fileName: file.name,
            fileType: file.type || 'image/jpeg',
            sizeBytes: file.size,
            dataUrl: typeof reader.result === 'string' ? reader.result : undefined,
          }),
        });
        setMsg(`Evidence "${file.name}" attached privately.`);
        loadTicketDetail(selectedTicket.ticket.id);
      } catch (err) {
        setMsg(err instanceof Error ? err.message : 'Upload failed');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRequestRefund = async (ticketId: string) => {
    if (!token) return;
    try {
      const res = await apiRequest<{ refund: RefundRequest }>(
        `/support/tickets/${ticketId}/refund-request`,
        {
          method: 'POST',
          token,
          body: JSON.stringify({ reason: 'Customer requested policy-eligible refund' }),
        }
      );
      setMsg(`Refund request #${res.refund.id} for ₹${res.refund.amount} submitted (pending Admin approval).`);
      loadTicketDetail(ticketId);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Refund ineligible');
    }
  };

  const handleEscalate = async (ticketId: string) => {
    if (!token) return;
    await apiRequest(`/support/tickets/${ticketId}/escalate`, {
      method: 'POST',
      token,
      body: JSON.stringify({ reason: 'Customer requested human agent review' }),
    });
    setMsg(`Ticket #${ticketId} escalated to human support team.`);
    loadTicketDetail(ticketId);
  };

  if (!token) {
    return (
      <div className="mx-auto max-w-3xl p-8 text-center text-sm text-muted">
        Please sign in to access FeastSave Assist & Support Tickets.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8">
      <div>
        <h1 className="flex items-center gap-2 font-display text-3xl font-extrabold text-ink">
          <FiHeadphones className="h-7 w-7 text-primary" /> Help & Support Center
        </h1>
        <p className="text-sm text-muted">
          FeastSave Assist AI guidance (connected to your orders) and human support ticket tracking
        </p>
      </div>

      {msg && (
        <div className="rounded-xl bg-primary-light px-4 py-3 text-xs font-semibold text-primary-dark">
          {msg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: Report Issue / Ask FeastSave Assist */}
        <form
          onSubmit={handleAskAssist}
          className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm"
        >
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-primary-dark">
            <LuBot className="h-5 w-5" /> FeastSave Assist
          </h2>
          <div>
            <label className="text-[11px] font-bold uppercase text-muted">Affected Order</label>
            <select
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs"
            >
              <option value="">General Inquiry</option>
              {orders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.id} — {o.sellerName} (₹{o.totalAmount})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase text-muted">Issue Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs"
            >
              <option value="WRONG_FOOD">Wrong food received</option>
              <option value="DAMAGED_PACKAGING">Damaged / leaking packaging</option>
              <option value="MISSING_ITEM">Missing item</option>
              <option value="INCORRECT_DIETARY">Incorrect dietary item (Veg/Non-Veg)</option>
              <option value="SPOILED_OR_UNSAFE">Food safety / spoiled concern</option>
              <option value="LATE_DELIVERY">Late delivery</option>
              <option value="PAYMENT_ISSUE">Payment / refund issue</option>
            </select>
          </div>

          <textarea
            required
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Example: I ordered paneer biryani but received chicken biryani, or packaging arrived leaking..."
            className="w-full rounded-xl border border-[#E5E7EB] p-3 text-xs focus:border-primary focus:outline-none"
          />

          <div className="flex gap-2">
            <button
              type="submit"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-white hover:bg-primary-dark"
            >
              <FiSend className="h-3.5 w-3.5" /> Ask AI & Create Ticket
            </button>
            <button
              type="button"
              onClick={handleCreateDirectTicket}
              className="rounded-xl border border-[#E5E7EB] px-3 py-2.5 text-xs font-semibold text-ink hover:border-primary"
            >
              Direct Ticket
            </button>
          </div>

          {aiReply && (
            <div className="whitespace-pre-line rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-ink">
              {aiReply}
            </div>
          )}
        </form>

        {/* Middle: Ticket List */}
        <div className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
          <h2 className="font-display text-lg font-bold text-ink">
            My Support Tickets ({tickets.length})
          </h2>
          {tickets.length === 0 ? (
            <p className="text-xs text-muted">No support tickets filed yet.</p>
          ) : (
            <div className="space-y-2">
              {tickets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => loadTicketDetail(t.id)}
                  className={`w-full rounded-xl border p-3 text-left text-xs transition ${
                    selectedTicket?.ticket.id === t.id
                      ? 'border-primary bg-primary-light/40'
                      : 'border-[#E5E7EB] hover:border-primary'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>#{t.id}</span>
                    <span className="rounded-md bg-white px-2 py-0.5 text-[10px] text-primary-dark">
                      {t.status}
                    </span>
                  </div>
                  <div className="mt-1 font-semibold text-ink">{t.complaintCategory}</div>
                  <div className="mt-0.5 line-clamp-1 text-muted">{t.description}</div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Ticket Detail, Evidence & Policy Actions */}
        <div className="space-y-4 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
          {!selectedTicket ? (
            <div className="py-12 text-center text-xs text-muted">
              Select a ticket to view resolution details and upload evidence.
            </div>
          ) : (
            <>
              <div className="border-b border-[#E5E7EB] pb-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-primary">
                    Ticket #{selectedTicket.ticket.id}
                  </span>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                    {selectedTicket.ticket.priority} • {selectedTicket.ticket.status}
                  </span>
                </div>
                <p className="mt-2 text-xs text-ink">{selectedTicket.ticket.description}</p>
                {selectedTicket.ticket.aiSummary && (
                  <div className="mt-2 rounded-xl bg-canvas p-2.5 text-[11px] text-muted">
                    <strong>AI Summary:</strong> {selectedTicket.ticket.aiSummary}
                  </div>
                )}
                {selectedTicket.ticket.restaurantResponse && (
                  <div className="mt-2 rounded-xl bg-emerald-50 p-2.5 text-[11px] text-primary-dark">
                    <strong>Restaurant Response:</strong> {selectedTicket.ticket.restaurantResponse}
                  </div>
                )}
              </div>

              {/* Evidence Upload */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-ink">
                    Private Complaint Evidence ({selectedTicket.evidence.length})
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E5E7EB] px-2.5 py-1 text-[11px] font-semibold hover:border-primary">
                    <FiCamera className="h-3.5 w-3.5 text-primary" /> Upload Photo
                    <input type="file" accept="image/*" className="hidden" onChange={handleEvidenceUpload} />
                  </label>
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedTicket.evidence.map((ev) => (
                    <div key={ev.id} className="rounded-xl border border-[#E5E7EB] p-1.5 text-[10px]">
                      {ev.dataUrl && (
                        <img
                          src={ev.dataUrl}
                          alt={ev.fileName}
                          className="h-16 w-16 rounded-lg object-cover"
                        />
                      )}
                      <div className="mt-1 max-w-[68px] truncate">{ev.fileName}</div>
                    </div>
                  ))}
                </div>
              </div>

              {selectedTicket.refund && (
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs text-primary-dark">
                  <FiCheckCircle className="h-4 w-4 shrink-0" />
                  <div>
                    Refund #{selectedTicket.refund.id}: ₹{selectedTicket.refund.amount} —{' '}
                    <strong>{selectedTicket.refund.status}</strong>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2 border-t border-[#E5E7EB] pt-3">
                {selectedTicket.ticket.orderId && !selectedTicket.refund && (
                  <button
                    type="button"
                    onClick={() => handleRequestRefund(selectedTicket.ticket.id)}
                    className="rounded-xl bg-primary px-3 py-2 text-xs font-bold text-white hover:bg-primary-dark"
                  >
                    Request Policy Refund
                  </button>
                )}
                {selectedTicket.ticket.status !== 'ESCALATED' && (
                  <button
                    type="button"
                    onClick={() => handleEscalate(selectedTicket.ticket.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-amber-300 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-50"
                  >
                    <FiAlertCircle className="h-3.5 w-3.5" /> Escalate to Human Agent
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-[10px] text-muted">
                <FiShield className="h-3.5 w-3.5 text-primary" />
                Evidence & financial refunds are validated by backend policy and Admin approval.
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
