import React, { useEffect, useState } from 'react';
import { FiCamera, FiHeadphones, FiSend, FiX } from 'react-icons/fi';
import { LuBot } from 'react-icons/lu';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { apiRequest } from '../services/api';
import { RootState } from '../store/store';
import { AssistantChatEntry, Order } from '../types/api';

const QUICK_PROMPTS = [
  'I received the wrong food.',
  'My food arrived damaged.',
  'An item is missing.',
  'My order is late.',
  'I want a refund.',
  'I have a food safety concern.',
  'Track my order.',
  'Talk to a support agent.',
];

export const SupportAssistDrawer: React.FC = () => {
  const { user, token } = useSelector((s: RootState) => s.auth);
  const [open, setOpen] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [history, setHistory] = useState<AssistantChatEntry[]>([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [lastTicketId, setLastTicketId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !token) return;
    Promise.all([
      apiRequest<{ orders: Order[] }>('/support/orders', { token }),
      apiRequest<{ history: AssistantChatEntry[] }>('/support/assistant/history', { token }),
    ])
      .then(([o, h]) => {
        setOrders(o.orders);
        if (o.orders.length > 0 && !selectedOrderId) setSelectedOrderId(o.orders[0].id);
        setHistory(h.history);
      })
      .catch(() => {});
  }, [open, token]);

  const sendToAssistant = async (text: string) => {
    if (!token || !text.trim()) return;
    setLoading(true);
    setStatusMsg(null);
    try {
      const res = await apiRequest<{
        reply: AssistantChatEntry;
        ticketId?: string;
        providerNote: string;
      }>('/support/assistant/chat', {
        method: 'POST',
        token,
        body: JSON.stringify({
          message: text.trim(),
          orderId: selectedOrderId || undefined,
        }),
      });
      const userTurn: AssistantChatEntry = {
        id: `local_${Date.now()}`,
        userId: user?.id || '',
        orderId: selectedOrderId || undefined,
        role: 'USER',
        content: text.trim(),
        provider: res.reply.provider,
        createdAt: new Date().toISOString(),
      };
      setHistory((prev) => [...prev, userTurn, res.reply]);
      if (res.ticketId) setLastTicketId(res.ticketId);
      setStatusMsg(res.providerNote);
      setMessage('');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to contact FeastSave Assist');
    } finally {
      setLoading(false);
    }
  };

  const handleUploadEvidence = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !lastTicketId || !token) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await apiRequest(`/support/tickets/${lastTicketId}/evidence`, {
          method: 'POST',
          token,
          body: JSON.stringify({
            fileName: file.name,
            fileType: file.type || 'image/jpeg',
            sizeBytes: file.size,
            dataUrl: typeof reader.result === 'string' ? reader.result : undefined,
          }),
        });
        setStatusMsg(`Evidence "${file.name}" attached privately to Ticket #${lastTicketId}.`);
      } catch (err) {
        setStatusMsg(err instanceof Error ? err.message : 'Evidence upload failed');
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open FeastSave Assist"
        className="fixed bottom-20 right-4 z-40 inline-flex items-center gap-2 rounded-full bg-primary-dark px-4 py-3 text-xs font-bold text-white shadow-lg transition hover:bg-primary md:bottom-6"
      >
        <LuBot className="h-5 w-5 text-emerald-300" />
        <span className="hidden sm:inline">FeastSave Assist</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-end bg-black/30 p-0 sm:p-4">
          <div className="flex h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-[#E5E7EB] bg-white shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between bg-primary-dark px-4 py-3 text-white">
              <div className="flex items-center gap-2">
                <LuBot className="h-5 w-5 text-emerald-300" />
                <div>
                  <div className="text-sm font-bold">FeastSave Assist (AI Support)</div>
                  <div className="text-[10px] text-emerald-200">
                    Connected to your real orders, tickets & policies
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to="/support"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-semibold hover:bg-white/25"
                >
                  <FiHeadphones className="h-3 w-3" /> Help Center
                </Link>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg p-1 hover:bg-white/10"
                >
                  <FiX className="h-4 w-4" />
                </button>
              </div>
            </div>

            {!token ? (
              <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
                <LuBot className="h-10 w-10 text-primary" />
                <p className="mt-2 text-sm font-semibold">Sign in to access order-linked AI support</p>
                <Link
                  to="/login"
                  onClick={() => setOpen(false)}
                  className="mt-4 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-white"
                >
                  Sign In
                </Link>
              </div>
            ) : (
              <>
                {/* Order Selector */}
                <div className="border-b border-[#E5E7EB] bg-canvas px-4 py-2.5">
                  <label className="block text-[10px] font-bold uppercase text-muted">
                    Select Affected Order
                  </label>
                  <select
                    value={selectedOrderId}
                    onChange={(e) => setSelectedOrderId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="">General Inquiry / Latest Order</option>
                    {orders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.id} — {o.sellerName} (₹{o.totalAmount}, {o.status})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Chat Thread */}
                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  {history.length === 0 && (
                    <div className="rounded-2xl border border-[#E5E7EB] bg-canvas p-3 text-xs text-ink/80">
                      Hi {user?.name?.split(' ')[0]}! I am <strong>FeastSave Assist</strong>. Tell me
                      what went wrong with your order, or tap a quick issue below.
                    </div>
                  )}

                  {history.map((turn) => (
                    <div
                      key={turn.id}
                      className={`flex ${turn.role === 'USER' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-xs ${
                          turn.role === 'USER'
                            ? 'bg-primary text-white'
                            : 'border border-[#E5E7EB] bg-canvas text-ink'
                        }`}
                      >
                        {turn.content}
                        {turn.ticketId && (
                          <div className="mt-2 border-t border-emerald-900/10 pt-1.5 text-[11px] font-bold text-primary-dark">
                            Ticket Created: #{turn.ticketId}{' '}
                            <Link
                              to="/support"
                              onClick={() => setOpen(false)}
                              className="underline"
                            >
                              View Status
                            </Link>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {loading && <div className="text-xs italic text-muted">FeastSave Assist is checking policies...</div>}
                </div>

                {/* Quick Issue Chips */}
                <div className="flex gap-1.5 overflow-x-auto border-t border-[#E5E7EB] px-3 py-2">
                  {QUICK_PROMPTS.map((qp) => (
                    <button
                      key={qp}
                      type="button"
                      onClick={() => sendToAssistant(qp)}
                      className="shrink-0 rounded-full border border-[#E5E7EB] bg-white px-3 py-1 text-[11px] font-medium hover:border-primary hover:text-primary"
                    >
                      {qp}
                    </button>
                  ))}
                </div>

                {statusMsg && (
                  <div className="bg-emerald-50 px-3 py-1.5 text-[10px] font-medium text-primary-dark">
                    {statusMsg}
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendToAssistant(message);
                  }}
                  className="flex items-center gap-2 border-t border-[#E5E7EB] p-3"
                >
                  {lastTicketId && (
                    <label
                      title="Upload complaint evidence"
                      className="cursor-pointer rounded-xl border border-[#E5E7EB] p-2 text-muted hover:border-primary hover:text-primary"
                    >
                      <FiCamera className="h-4 w-4" />
                      <input type="file" accept="image/*" className="hidden" onChange={handleUploadEvidence} />
                    </label>
                  )}
                  <input
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Describe your order issue..."
                    className="flex-1 rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs focus:border-primary focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white hover:bg-primary-dark disabled:opacity-50"
                  >
                    <FiSend className="h-4 w-4" />
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
};
