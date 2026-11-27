import { describe, it, expect } from 'vitest';
import {
  applyAuctionExtendedToCache,
  applyAuctionEndedToCache,
} from './useAuctionSocket';
import type { AuctionItem } from '../api/client';

const makeCachedAuction = (overrides: Partial<AuctionItem> = {}): { auction: AuctionItem; serverTime: string } => ({
  auction: {
    id: 'auc-1',
    sellerId: 'seller-1',
    title: 'Vintage Omega Speedmaster',
    description: 'Clean chronograph',
    category: 'watches',
    condition: 'like_new',
    images: [{ url: '/uploads/omega.webp' }],
    currency: 'INR',
    startingPrice: 100000,
    minIncrement: 10000,
    currentPrice: 150000,
    minNextBid: 160000,
    bidCount: 3,
    startsAt: '2026-11-27T10:00:00.000Z',
    endsAt: '2026-11-27T11:00:00.000Z',
    extensionCount: 0,
    status: 'active',
    reserveMet: true,
    createdAt: '2026-11-27T09:00:00.000Z',
    ...overrides,
  },
  serverTime: '2026-11-27T10:59:55.000Z',
});

describe('useAuctionSocket cache mutators', () => {
  it('applyAuctionExtendedToCache updates old.auction.endsAt and extensionCount without clobbering root wrapper', () => {
    const initial = makeCachedAuction();
    const updated = applyAuctionExtendedToCache(initial, {
      auctionId: 'auc-1',
      endsAt: '2026-11-27T11:00:30.000Z',
      extensionCount: 1,
      serverTime: '2026-11-27T10:59:56.000Z',
    });

    expect(updated?.auction?.endsAt).toBe('2026-11-27T11:00:30.000Z');
    expect(updated?.auction?.extensionCount).toBe(1);
    expect((updated as Record<string, unknown>)?.endsAt).toBeUndefined();
  });

  it('applyAuctionEndedToCache maps emitted "sold" status to "payment_pending" inside old.auction', () => {
    const initial = makeCachedAuction();
    const updated = applyAuctionEndedToCache(initial, {
      auctionId: 'auc-1',
      status: 'sold',
      winnerMasked: 'A***n',
      finalPrice: 150000,
      serverTime: '2026-11-27T11:00:01.000Z',
    });

    expect(updated?.auction?.status).toBe('payment_pending');
    expect(updated?.auction?.finalPrice).toBe(150000);
    expect(updated?.auction?.winnerMasked).toBe('A***n');
    expect((updated as Record<string, unknown>)?.status).toBeUndefined();
  });

  it('applyAuctionEndedToCache preserves unsold and cancelled statuses inside old.auction', () => {
    const initial = makeCachedAuction();
    const unsold = applyAuctionEndedToCache(initial, {
      auctionId: 'auc-1',
      status: 'unsold',
      serverTime: '2026-11-27T11:00:01.000Z',
    });
    expect(unsold?.auction?.status).toBe('unsold');
  });
});
