import type { NotificationItem } from '../../api/client.js';

export type RawSocketNotification = Partial<NotificationItem> & {
  _id?: string;
  message?: string;
};

export function normalizeNotification(raw: RawSocketNotification): NotificationItem {
  const normalizedId = raw.id || raw._id || crypto.randomUUID();
  return {
    id: normalizedId,
    type: raw.type || 'SYSTEM',
    title: raw.title || 'Notification',
    body: raw.body || raw.message || '',
    data: raw.data,
    readAt: raw.readAt ?? null,
    createdAt: raw.createdAt || new Date().toISOString(),
  };
}
