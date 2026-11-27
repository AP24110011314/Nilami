import { describe, it, expect } from 'vitest';
import { normalizeNotification } from './notificationUtils';

describe('Notification normalizer (socket payload vs REST payload)', () => {
  it('normalizes socket-emitted notifications containing _id and message instead of id and body', () => {
    const normalized = normalizeNotification({
      _id: 'notif-socket-123',
      type: 'OUTBID',
      title: 'You have been outbid',
      message: 'Higher bid placed on Vintage Rolex',
      createdAt: '2026-11-27T10:00:00.000Z',
    });

    expect(normalized.id).toBe('notif-socket-123');
    expect(normalized.body).toBe('Higher bid placed on Vintage Rolex');
    expect(normalized.type).toBe('OUTBID');
  });

  it('preserves REST notifications that already provide id and body', () => {
    const normalized = normalizeNotification({
      id: 'notif-rest-456',
      type: 'WON',
      title: 'Auction Won',
      body: 'Complete payment now',
      readAt: '2026-11-27T10:05:00.000Z',
      createdAt: '2026-11-27T10:00:00.000Z',
    });

    expect(normalized.id).toBe('notif-rest-456');
    expect(normalized.body).toBe('Complete payment now');
    expect(normalized.readAt).toBe('2026-11-27T10:05:00.000Z');
  });
});
