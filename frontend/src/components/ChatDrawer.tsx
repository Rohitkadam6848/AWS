import React, { useEffect, useRef, useState } from 'react';
import { FiCheck, FiCheckCircle, FiImage, FiMessageCircle, FiSend, FiX } from 'react-icons/fi';
import { useSelector } from 'react-redux';
import { useSocket } from '../hooks/useSocket';
import { apiRequest } from '../services/api';
import { RootState } from '../store/store';
import { ChatMessage, ConversationSummary } from '../types/api';

interface Props {
  conversationId: string;
  isOpen: boolean;
  onClose: () => void;
  title?: string;
}

const CUSTOMER_QUICK_REPLIES = [
  'Please call when you arrive.',
  'I am waiting at the gate.',
  'Please leave the order at reception.',
  'Please follow the delivery instructions.',
  'Where are you now?',
];

const PARTNER_QUICK_REPLIES = [
  'I have reached the restaurant.',
  'I have picked up your order.',
  'I am on my way.',
  'I have reached your location.',
  'Please share a nearby landmark.',
];

export const ChatDrawer: React.FC<Props> = ({ conversationId, isOpen, onClose, title }) => {
  const { user, token } = useSelector((s: RootState) => s.auth);
  const { socket, connected } = useSocket(token);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversation, setConversation] = useState<ConversationSummary | null>(null);
  const [input, setInput] = useState('');
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const quickReplies =
    user?.role === 'DELIVERY_PARTNER' ? PARTNER_QUICK_REPLIES : CUSTOMER_QUICK_REPLIES;

  useEffect(() => {
    if (!isOpen || !token || !conversationId) return;
    setError(null);
    apiRequest<{ conversation: ConversationSummary; messages: ChatMessage[] }>(
      `/conversations/${conversationId}/messages`,
      { token }
    )
      .then((res) => {
        setConversation(res.conversation);
        setMessages(res.messages);
        return apiRequest(`/conversations/${conversationId}/read`, { method: 'PATCH', token });
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load chat'));
  }, [isOpen, token, conversationId]);

  useEffect(() => {
    if (!isOpen || !socket || !conversationId) return;
    socket.emit('conversation:join', { conversationId });

    const onReceived = (payload: { message: ChatMessage }) => {
      if (payload.message.conversationId !== conversationId) return;
      setMessages((prev) =>
        prev.some((m) => m.id === payload.message.id) ? prev : [...prev, payload.message]
      );
      if (payload.message.senderId !== user?.id) {
        socket.emit('message:read', { conversationId });
      }
    };

    const onRead = (payload: { conversationId: string; readIds: string[]; readAt: string }) => {
      if (payload.conversationId !== conversationId) return;
      setMessages((prev) =>
        prev.map((m) => (payload.readIds.includes(m.id) ? { ...m, readAt: payload.readAt } : m))
      );
    };

    const onTypingStart = (payload: { conversationId: string; userId: string; userName: string }) => {
      if (payload.conversationId === conversationId && payload.userId !== user?.id) {
        setTypingUser(payload.userName);
      }
    };

    const onTypingStop = (payload: { conversationId: string }) => {
      if (payload.conversationId === conversationId) setTypingUser(null);
    };

    socket.on('message:received', onReceived);
    socket.on('message:read', onRead);
    socket.on('typing:start', onTypingStart);
    socket.on('typing:stop', onTypingStop);

    return () => {
      socket.emit('conversation:leave', { conversationId });
      socket.off('message:received', onReceived);
      socket.off('message:read', onRead);
      socket.off('typing:start', onTypingStart);
      socket.off('typing:stop', onTypingStop);
    };
  }, [isOpen, socket, conversationId, user?.id]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, typingUser]);

  if (!isOpen) return null;

  const sendMessage = async (
    text: string,
    messageType: 'TEXT' | 'IMAGE' | 'QUICK_REPLY' = 'TEXT',
    attachmentUrl?: string
  ) => {
    if (!token) return;
    if (!text.trim() && !attachmentUrl) return;
    setError(null);
    const clientMessageId = `cmsg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    try {
      const res = await apiRequest<{ message: ChatMessage }>(
        `/conversations/${conversationId}/messages`,
        {
          method: 'POST',
          token,
          body: JSON.stringify({
            content: text.trim(),
            messageType,
            attachmentUrl,
            clientMessageId,
          }),
        }
      );
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
      setInput('');
      socket?.emit('typing:stop', { conversationId });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Message failed');
    }
  };

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('Image attachment must be under 2 MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        sendMessage('Shared location/delivery photo', 'IMAGE', reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-primary-dark px-4 py-3 text-white">
          <div className="flex items-center gap-2.5">
            <FiMessageCircle className="h-5 w-5 text-emerald-300" />
            <div>
              <div className="text-sm font-bold">
                {title ||
                  (user?.role === 'DELIVERY_PARTNER'
                    ? conversation?.customerName
                    : conversation?.deliveryPartnerName) ||
                  'Order Chat'}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-200">
                <span
                  className={`h-2 w-2 rounded-full ${connected ? 'bg-emerald-400' : 'bg-amber-400'}`}
                />
                {connected ? 'Live connected' : 'Reconnecting / REST sync'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat"
            className="rounded-lg p-1.5 hover:bg-white/10"
          >
            <FiX className="h-5 w-5" />
          </button>
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 space-y-2.5 overflow-y-auto bg-canvas p-4">
          {messages.length === 0 ? (
            <div className="py-10 text-center text-xs text-muted">
              Start a conversation regarding pickup or drop-off instructions.
            </div>
          ) : (
            messages.map((m) => {
              const mine = m.senderId === user?.id;
              return (
                <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs shadow-sm ${
                      mine
                        ? 'rounded-br-sm bg-primary text-white'
                        : 'rounded-bl-sm border border-[#E5E7EB] bg-white text-ink'
                    }`}
                  >
                    {m.attachmentUrl && (
                      <img
                        src={m.attachmentUrl}
                        alt="Chat attachment"
                        className="mb-1.5 max-h-40 rounded-xl object-cover"
                      />
                    )}
                    <div>{m.content}</div>
                    <div
                      className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                        mine ? 'text-emerald-100' : 'text-muted'
                      }`}
                    >
                      <span>
                        {new Date(m.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      {mine &&
                        (m.readAt ? (
                          <FiCheckCircle className="h-3 w-3 text-emerald-200" title="Read" />
                        ) : (
                          <FiCheck className="h-3 w-3" title="Delivered" />
                        ))}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          {typingUser && (
            <div className="text-[11px] italic text-muted">{typingUser} is typing...</div>
          )}
        </div>

        {/* Quick Replies */}
        <div className="flex gap-1.5 overflow-x-auto border-t border-[#E5E7EB] bg-white px-3 py-2">
          {quickReplies.map((qr) => (
            <button
              key={qr}
              type="button"
              onClick={() => sendMessage(qr, 'QUICK_REPLY')}
              className="shrink-0 rounded-full border border-[#E5E7EB] bg-canvas px-3 py-1 text-[11px] font-medium text-ink hover:border-primary hover:text-primary"
            >
              {qr}
            </button>
          ))}
        </div>

        {error && <div className="bg-red-50 px-3 py-1.5 text-[11px] text-red-700">{error}</div>}

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input, 'TEXT');
          }}
          className="flex items-center gap-2 border-t border-[#E5E7EB] bg-white p-3"
        >
          <label className="cursor-pointer rounded-xl border border-[#E5E7EB] p-2 text-muted hover:border-primary hover:text-primary">
            <FiImage className="h-4 w-4" />
            <input type="file" accept="image/*" className="hidden" onChange={handleImagePick} />
          </label>
          <input
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              socket?.emit('typing:start', { conversationId });
            }}
            placeholder="Message about delivery..."
            className="flex-1 rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs focus:border-primary focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Send message"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white hover:bg-primary-dark"
          >
            <FiSend className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
