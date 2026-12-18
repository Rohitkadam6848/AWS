import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Camera,
  CheckCircle2,
  Headphones,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useSelector } from 'react-redux';
import { apiRequest } from '../services/api';
import { RootState } from '../store/store';
import { ComplaintEvidence, Order, RefundRequest, SupportTicket } from '../types/api';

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
      setMsg(
        `Refund request #${res.refund.id} for ₹${res.refund.amount} submitted (pending Admin approval).`
      );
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
      <div className="mx-auto max-w-3xl p-8 text-center text-sm text-[#696969]">
        Please sign in to access FeastSave Assist &amp; Support Tickets.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8">
      <div>
        <h1 className="flex items-center gap-2 font-display text-3xl font-bold text-[#1C1C1C]">
          <Headphones className="h-7 w-7 text-[#E23744]" /> Help &amp; Support Center
        </h1>
        <p className="text-sm text-[#696969]">
          FeastSave Assist AI guidance (connected to your orders) and human support ticket tracking
        </p>
      </div>

      {msg && (
        <div className="rounded-xl border border-[#24963F]/25 bg-[#EAF7EE] px-4 py-3 text-xs font-semibold text-[#24963F]">
          {msg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleAskAssist}
          className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card"
        >
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
            <Bot className="h-5 w-5 text-[#E23744]" /> FeastSave Assist
          </h2>
          <div>
            <label className="text-[11px] font-bold uppercase text-[#696969]">Affected Order</label>
            <select
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E8E8E8] px-3 py-2 text-xs"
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
            <label className="text-[11px] font-bold uppercase text-[#696969]">Issue Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E8E8E8] px-3 py-2 text-xs"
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
            placeholder="Describe what happened with your order..."
            className="w-full rounded-xl border border-[#E8E8E8] p-3 text-xs focus:border-[#E23744] focus:outline-none"
          />

          <div className="flex gap-2">
            <button
              type="submit"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#E23744] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#CB202D]"
            >
              <Send className="h-3.5 w-3.5" /> Ask AI &amp; Create Ticket
            </button>
            <button
              type="button"
              onClick={handleCreateDirectTicket}
              className="rounded-xl border border-[#E8E8E8] px-3 py-2.5 text-xs font-semibold text-[#1C1C1C] hover:border-[#E23744]"
            >
              Direct Ticket
            </button>
          </div>

          {aiReply && (
            <div className="whitespace-pre-line rounded-xl border border-[#24963F]/25 bg-[#EAF7EE] p-3 text-xs text-[#1C1C1C]">
              {aiReply}
            </div>
          )}
        </form>

        <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
          <h2 className="font-display text-lg font-bold text-[#1C1C1C]">
            My Support Tickets ({tickets.length})
          </h2>
          {tickets.length === 0 ? (
            <p className="text-xs text-[#696969]">No support tickets filed yet.</p>
          ) : (
            <div className="space-y-2">
              {tickets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => loadTicketDetail(t.id)}
                  className={`w-full rounded-xl border p-3 text-left text-xs transition ${
                    selectedTicket?.ticket.id === t.id
                      ? 'border-[#E23744] bg-[#FFF0F1]/40'
                      : 'border-[#E8E8E8] hover:border-[#E23744]/50'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>#{t.id}</span>
                    <span className="rounded-md bg-white px-2 py-0.5 text-[10px] text-[#E23744]">
                      {t.status}
                    </span>
                  </div>
                  <div className="mt-1 font-semibold text-[#1C1C1C]">{t.complaintCategory}</div>
                  <div className="mt-0.5 line-clamp-1 text-[#696969]">{t.description}</div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
          {!selectedTicket ? (
            <div className="py-12 text-center text-xs text-[#696969]">
              Select a ticket to view resolution details and upload evidence.
            </div>
          ) : (
            <>
              <div className="border-b border-[#E8E8E8] pb-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#E23744]">
                    Ticket #{selectedTicket.ticket.id}
                  </span>
                  <span className="rounded-full bg-[#FEF6E7] px-2.5 py-0.5 text-[10px] font-bold text-[#1C1C1C]">
                    {selectedTicket.ticket.priority} • {selectedTicket.ticket.status}
                  </span>
                </div>
                <p className="mt-2 text-xs text-[#1C1C1C]">{selectedTicket.ticket.description}</p>
                {selectedTicket.ticket.aiSummary && (
                  <div className="mt-2 rounded-xl bg-[#F8F8F8] p-2.5 text-[11px] text-[#696969]">
                    <strong>AI Summary:</strong> {selectedTicket.ticket.aiSummary}
                  </div>
                )}
                {selectedTicket.ticket.restaurantResponse && (
                  <div className="mt-2 rounded-xl bg-[#EAF7EE] p-2.5 text-[11px] text-[#24963F]">
                    <strong>Restaurant Response:</strong>{' '}
                    {selectedTicket.ticket.restaurantResponse}
                  </div>
                )}
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-[#1C1C1C]">
                    Private Complaint Evidence ({selectedTicket.evidence.length})
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E8E8E8] px-2.5 py-1 text-[11px] font-semibold hover:border-[#E23744]">
                    <Camera className="h-3.5 w-3.5 text-[#E23744]" /> Upload Photo
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleEvidenceUpload}
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedTicket.evidence.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-xl border border-[#E8E8E8] p-1.5 text-[10px]"
                    >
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
                <div className="flex items-center gap-2 rounded-xl bg-[#EAF7EE] p-3 text-xs text-[#24963F]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <div>
                    Refund #{selectedTicket.refund.id}: ₹{selectedTicket.refund.amount} &mdash;{' '}
                    <strong>{selectedTicket.refund.status}</strong>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2 border-t border-[#E8E8E8] pt-3">
                {selectedTicket.ticket.orderId && !selectedTicket.refund && (
                  <button
                    type="button"
                    onClick={() => handleRequestRefund(selectedTicket.ticket.id)}
                    className="rounded-xl bg-[#E23744] px-3 py-2 text-xs font-bold text-white hover:bg-[#CB202D]"
                  >
                    Request Policy Refund
                  </button>
                )}
                {selectedTicket.ticket.status !== 'ESCALATED' && (
                  <button
                    type="button"
                    onClick={() => handleEscalate(selectedTicket.ticket.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#F5A623] px-3 py-2 text-xs font-semibold text-[#1C1C1C] hover:bg-[#FEF6E7]"
                  >
                    <AlertCircle className="h-3.5 w-3.5 text-[#F5A623]" /> Escalate to Human Agent
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-[10px] text-[#696969]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#24963F]" />
                Evidence &amp; financial refunds are validated by backend policy and Admin approval.
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
