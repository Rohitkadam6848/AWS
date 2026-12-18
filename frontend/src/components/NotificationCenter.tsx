import React, { useEffect, useRef, useState } from 'react';
import { Bell, Check, CheckCheck, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useSocket } from '../hooks/useSocket';
import { apiRequest } from '../services/api';
import {
  markAllReadLocal,
  markReadLocal,
  prependNotification,
  removeNotificationLocal,
  RootState,
  setNotificationsData,
  syncUnreadCount,
} from '../store/store';
import { NotificationItem, NotificationPreferences } from '../types/api';

const CATEGORIES = ['ALL', 'ORDER', 'DONATION', 'DELIVERY', 'SUPPORT', 'SAFETY'];

export const NotificationCenter: React.FC = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, token } = useSelector((s: RootState) => s.auth);
  const { items, unreadCount } = useSelector((s: RootState) => s.notifications);
  const { socket } = useSocket(token);

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'ALL' | 'UNREAD'>('ALL');
  const [category, setCategory] = useState('ALL');
  const [showPrefs, setShowPrefs] = useState(false);
  const [loading, setLoading] = useState(false);
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!token || !user) return;
    let active = true;
    setLoading(true);
    apiRequest<{ notifications: NotificationItem[]; unreadCount: number }>(
      '/notifications?limit=40',
      { token }
    )
      .then((res) => {
        if (active) {
          dispatch(
            setNotificationsData({
              ownerUserId: user.id,
              items: res.notifications,
              unreadCount: res.unreadCount,
            })
          );
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, user?.id, dispatch]);

  useEffect(() => {
    if (!socket || !user) return;
    const onNew = (payload: { notification: NotificationItem; unreadCount?: number }) => {
      if (payload?.notification) {
        dispatch(
          prependNotification({
            ownerUserId: user.id,
            item: payload.notification,
            unreadCount: payload.unreadCount,
          })
        );
      }
    };
    const onSync = (payload: { unreadCount: number }) => {
      if (typeof payload?.unreadCount === 'number') {
        dispatch(syncUnreadCount(payload.unreadCount));
      }
    };
    socket.on('notification:new', onNew);
    socket.on('notification:sync', onSync);
    return () => {
      socket.off('notification:new', onNew);
      socket.off('notification:sync', onSync);
    };
  }, [socket, user?.id, dispatch]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  if (!user || !token) return null;

  const openPrefs = async () => {
    setShowPrefs((v) => !v);
    if (!prefs) {
      const res = await apiRequest<{ preferences: NotificationPreferences }>(
        '/notifications/preferences',
        { token }
      ).catch(() => null);
      if (res) setPrefs(res.preferences);
    }
  };

  const togglePref = async (key: keyof NotificationPreferences) => {
    if (!prefs || key === 'safetyAlertsMandatory') return;
    const nextVal = !prefs[key];
    setPrefs({ ...prefs, [key]: nextVal });
    await apiRequest('/notifications/preferences', {
      method: 'PATCH',
      token,
      body: JSON.stringify({ [key]: nextVal }),
    }).catch(() => {});
  };

  const handleMarkRead = async (n: NotificationItem) => {
    if (!(n.isRead ?? n.read)) {
      dispatch(markReadLocal(n.id));
      await apiRequest(`/notifications/${n.id}/read`, { method: 'PATCH', token }).catch(() => {});
    }
    if (n.actionUrl) {
      setOpen(false);
      navigate(n.actionUrl);
    }
  };

  const handleMarkAllRead = async () => {
    dispatch(markAllReadLocal());
    await apiRequest('/notifications/read-all', { method: 'PATCH', token }).catch(() => {});
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    dispatch(removeNotificationLocal(id));
    await apiRequest(`/notifications/${id}`, { method: 'DELETE', token }).catch(() => {});
  };

  const visibleItems = items.filter((n) => {
    const isRead = n.isRead ?? n.read;
    if (tab === 'UNREAD' && isRead) return false;
    if (category !== 'ALL' && !n.type.toUpperCase().includes(category)) return false;
    return true;
  });

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label="Notifications"
        onClick={() => setOpen((v) => !v)}
        className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#E8E8E8] bg-white text-[#1C1C1C] transition hover:border-[#E23744]/50 hover:text-[#E23744]"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E23744] px-1 text-[10px] font-bold text-white">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-[#E8E8E8] bg-white shadow-elevated sm:w-96">
          <div className="flex items-center justify-between border-b border-[#E8E8E8] bg-[#F8F8F8] px-4 py-3">
            <div>
              <div className="text-xs font-bold text-[#1C1C1C]">Notifications</div>
              <div className="text-[11px] text-[#696969]">
                Personalized for {user.name.split(' ')[0]} ({unreadCount} unread)
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#FFF0F1] px-2 py-1 text-[10px] font-bold text-[#E23744] hover:bg-[#E23744] hover:text-white"
                >
                  <CheckCheck className="h-3 w-3" /> Read All
                </button>
              )}
              <button
                type="button"
                aria-label="Notification preferences"
                onClick={openPrefs}
                className="rounded-lg p-1.5 text-[#696969] hover:bg-white hover:text-[#E23744]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Close notifications"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-[#696969] hover:bg-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {showPrefs && prefs ? (
            <div className="space-y-2 border-b border-[#E8E8E8] bg-[#FFF0F1]/40 p-3 text-xs">
              <div className="font-bold text-[#1C1C1C]">Notification Preferences</div>
              {(
                [
                  ['inApp', 'In-App Alerts'],
                  ['orderUpdates', 'Order & Delivery Updates'],
                  ['donationAlerts', 'NGO & Donation Alerts'],
                  ['priceDrops', 'Surplus Price Drops'],
                  ['chatMessages', 'Chat Messages'],
                ] as const
              ).map(([k, label]) => (
                <label key={k} className="flex cursor-pointer items-center justify-between">
                  <span className="text-[#1C1C1C]">{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(prefs[k])}
                    onChange={() => togglePref(k)}
                    className="accent-[#E23744]"
                  />
                </label>
              ))}
              <div className="text-[10px] font-medium text-[#24963F]">
                Food safety &amp; recall alerts are mandatory and always delivered.
              </div>
            </div>
          ) : null}

          <div className="flex items-center justify-between border-b border-[#E8E8E8] px-3 py-2">
            <div className="flex gap-1">
              {(['ALL', 'UNREAD'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    tab === t ? 'bg-[#E23744] text-white' : 'text-[#696969] hover:bg-[#F8F8F8]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <select
              aria-label="Filter notification category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg border border-[#E8E8E8] bg-white px-2 py-1 text-[11px] font-semibold text-[#1C1C1C]"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="max-h-80 divide-y divide-[#F0F0F0] overflow-y-auto">
            {loading && items.length === 0 ? (
              <div className="space-y-2 p-4">
                <div className="h-12 animate-pulse rounded-xl bg-[#F8F8F8]" />
                <div className="h-12 animate-pulse rounded-xl bg-[#F8F8F8]" />
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-[#696969]">
                No notifications match this filter.
              </div>
            ) : (
              visibleItems.map((n) => {
                const isRead = n.isRead ?? n.read;
                return (
                  <div
                    key={n.id}
                    onClick={() => handleMarkRead(n)}
                    className={`group flex cursor-pointer items-start gap-2.5 px-4 py-3 text-left transition hover:bg-[#F8F8F8] ${
                      !isRead ? 'bg-[#FFF0F1]/40' : 'bg-white'
                    }`}
                  >
                    <div
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        n.priority === 'CRITICAL'
                          ? 'bg-[#DC2626]'
                          : !isRead
                            ? 'bg-[#E23744]'
                            : 'bg-[#E8E8E8]'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold text-[#1C1C1C]">
                          {n.title}
                        </span>
                        <span className="shrink-0 text-[10px] text-[#696969]">
                          {new Date(n.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[#696969]">
                        {n.message}
                      </p>
                      <div className="mt-1 flex items-center gap-2 text-[10px]">
                        <span className="rounded bg-[#F8F8F8] px-1.5 py-0.5 font-semibold text-[#696969]">
                          {n.type}
                        </span>
                        {n.actionUrl && (
                          <span className="font-semibold text-[#E23744]">Open &rarr;</span>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1 opacity-80 group-hover:opacity-100">
                      {!isRead && (
                        <button
                          type="button"
                          aria-label="Mark as read"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMarkRead(n);
                          }}
                          className="rounded p-1 text-[#24963F] hover:bg-white"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label="Delete notification"
                        onClick={(e) => handleDelete(e, n.id)}
                        className="rounded p-1 text-[#696969] hover:bg-white hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const NotificationDropdown = NotificationCenter;
