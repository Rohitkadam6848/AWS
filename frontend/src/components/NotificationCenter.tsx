import React, { useEffect, useRef, useState } from 'react';
import {
  FiBell,
  FiCheck,
  FiCheckCircle,
  FiSliders,
  FiTrash2,
  FiX,
} from 'react-icons/fi';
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
        className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-ink/80 transition hover:border-primary hover:text-primary"
      >
        <FiBell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-secondary px-1 text-[10px] font-bold text-white">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-xl sm:w-96">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-canvas px-4 py-3">
            <div>
              <div className="text-xs font-extrabold text-ink">Notifications</div>
              <div className="text-[10px] text-muted">
                Personalized for {user.name.split(' ')[0]} ({unreadCount} unread)
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1 rounded-lg bg-primary-light px-2 py-1 text-[10px] font-bold text-primary-dark hover:bg-emerald-200"
                >
                  <FiCheckCircle className="h-3 w-3" /> Read All
                </button>
              )}
              <button
                type="button"
                aria-label="Notification preferences"
                onClick={openPrefs}
                className="rounded-lg p-1.5 text-muted hover:bg-white hover:text-primary"
              >
                <FiSliders className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Close notifications"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-muted hover:bg-white"
              >
                <FiX className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {showPrefs && prefs ? (
            <div className="space-y-2 border-b border-[#E5E7EB] bg-emerald-50/40 p-3 text-xs">
              <div className="font-bold text-ink">Notification Preferences</div>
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
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(prefs[k])}
                    onChange={() => togglePref(k)}
                    className="accent-primary"
                  />
                </label>
              ))}
              <div className="text-[10px] font-medium text-primary-dark">
                Food safety & recall alerts are mandatory and always delivered.
              </div>
            </div>
          ) : null}

          <div className="flex items-center justify-between border-b border-[#E5E7EB] px-3 py-2">
            <div className="flex gap-1">
              {(['ALL', 'UNREAD'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    tab === t ? 'bg-primary text-white' : 'text-muted hover:bg-canvas'
                  }`}
                >
                  {t === 'ALL' ? 'All' : `Unread (${unreadCount})`}
                </button>
              ))}
            </div>
            <select
              aria-label="Filter notification category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg border border-[#E5E7EB] bg-white px-2 py-1 text-[10px] font-semibold"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="max-h-80 space-y-1.5 overflow-y-auto p-2.5">
            {loading && items.length === 0 ? (
              <div className="space-y-2 p-2">
                {[1, 2, 3].map((k) => (
                  <div key={k} className="h-14 animate-pulse rounded-xl bg-slate-100" />
                ))}
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted">
                No {tab === 'UNREAD' ? 'unread ' : ''}notifications right now.
              </div>
            ) : (
              visibleItems.map((n) => {
                const isRead = n.isRead ?? n.read;
                const isCritical = n.priority === 'CRITICAL' || n.type.includes('RECALL');
                return (
                  <div
                    key={n.id}
                    onClick={() => handleMarkRead(n)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && handleMarkRead(n)}
                    className={`group flex cursor-pointer items-start justify-between gap-2 rounded-xl border p-2.5 text-left text-xs transition ${
                      isCritical
                        ? 'border-red-200 bg-red-50/80'
                        : isRead
                          ? 'border-transparent bg-white text-muted hover:bg-canvas'
                          : 'border-emerald-200 bg-emerald-50/70 text-ink'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {isCritical && (
                          <span className="rounded bg-red-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                            CRITICAL
                          </span>
                        )}
                        <span className="truncate font-bold text-ink">{n.title}</span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11px]">{n.message}</p>
                      <div className="mt-1 text-[10px] text-muted">
                        {new Date(n.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {!isRead && <FiCheck className="h-3.5 w-3.5 text-primary" />}
                      <button
                        type="button"
                        aria-label="Delete notification"
                        onClick={(e) => handleDelete(e, n.id)}
                        className="rounded p-1 text-muted opacity-70 hover:bg-red-50 hover:text-red-600 group-hover:opacity-100"
                      >
                        <FiTrash2 className="h-3 w-3" />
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
