import React, { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { apiClient, type NotificationItem } from '../../api/client.js';
import { Bell, CheckCheck, ExternalLink, Loader2 } from 'lucide-react';

export const NotificationsPage: React.FC = () => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await apiClient.getNotifications(1, 40);
      setNotifications(Array.isArray(res.notifications) ? res.notifications : []);
      setUnreadCount(typeof res.unreadCount === 'number' ? res.unreadCount : 0);
    } catch {
      // handled cleanly via empty state
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadNotifications();
  }, []);

  const handleMarkRead = async (id: string) => {
    try {
      await apiClient.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n)),
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await apiClient.markAllNotificationsRead();
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })),
      );
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-nilami-sand-surface border border-nilami-border text-nilami-green-dark">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display font-black text-2xl text-nilami-text">Notifications</h1>
            <p className="text-xs text-nilami-text-muted">
              {unreadCount} unread updates across your bids, wins, and watchlists
            </p>
          </div>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-nilami-green-dark hover:bg-nilami-green-pressed text-white text-xs font-bold transition cursor-pointer"
          >
            <CheckCheck className="w-4 h-4" />
            <span>Mark all read</span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="py-16 text-center space-y-2">
          <Loader2 className="w-7 h-7 text-nilami-green-dark animate-spin mx-auto motion-reduce:animate-none" />
          <p className="text-xs text-nilami-text-muted">Loading notification center...</p>
        </div>
      ) : notifications.length === 0 ? (
        <div className="p-12 bg-nilami-sand-surface rounded-3xl border border-nilami-border text-center space-y-2">
          <p className="font-bold text-sm text-nilami-text">All caught up</p>
          <p className="text-xs text-nilami-text-muted">
            No notifications yet. Watch or bid on an active auction lot to receive live alerts.
          </p>
        </div>
      ) : (
        <div className="bg-nilami-sand-surface rounded-3xl border border-nilami-border divide-y divide-nilami-border/60 overflow-hidden shadow-sm">
          {notifications.map((n) => {
            const isRead = Boolean(n.readAt);
            return (
              <div
                key={n.id}
                className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                  !isRead ? 'bg-nilami-green-subtle/60' : ''
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-nilami-text">{n.title}</span>
                    {!isRead && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-nilami-green-dark text-white">
                        New
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-nilami-text-secondary leading-relaxed">{n.body}</p>
                  <span className="block text-[11px] text-nilami-text-muted">
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {n.data?.auctionId && (
                    <Link
                      to={`/auctions/${n.data.auctionId}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-nilami-ivory-surface border border-nilami-border text-xs font-bold text-nilami-green-dark hover:bg-nilami-sand/40"
                    >
                      <span>View Lot</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  )}
                  {!isRead && (
                    <button
                      type="button"
                      onClick={() => void handleMarkRead(n.id)}
                      className="px-3 py-1.5 rounded-lg bg-nilami-tan text-nilami-text text-xs font-bold border border-nilami-border-strong cursor-pointer"
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
