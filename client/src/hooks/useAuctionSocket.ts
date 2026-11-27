import { useEffect, useState, useRef, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getSocket } from '../lib/socket';
import { useClockStore } from '../store/clock';
import type { AuctionItem } from '../api/client';

export interface CachedAuctionData {
  auction?: AuctionItem & { winnerMasked?: string };
  [key: string]: unknown;
}

export interface BidUpdatedEvent {
  auctionId: string;
  currentPrice: number;
  minNextBid: number;
  bidCount: number;
  highestBidderMasked?: string;
  bid: {
    id: string;
    amount: number;
    amountMasked?: string;
    at: string;
    bidderMasked: string;
  };
  endsAt: string;
  serverTime: string;
}

export interface AuctionExtendedEvent {
  auctionId: string;
  endsAt: string;
  extensionCount: number;
  serverTime: string;
}

export interface AuctionEndingEvent {
  auctionId: string;
  endsAt: string;
  secondsLeft: number;
  serverTime: string;
}

export interface AuctionEndedEvent {
  auctionId: string;
  status: 'ended' | 'sold' | 'unsold' | 'cancelled' | 'payment_pending' | 'completed';
  winnerMasked?: string;
  finalPrice?: number;
  serverTime: string;
}

export function applyAuctionExtendedToCache(
  old: CachedAuctionData | undefined,
  payload: AuctionExtendedEvent,
): CachedAuctionData | undefined {
  if (!old) return old;
  if (old.auction) {
    return {
      ...old,
      auction: {
        ...old.auction,
        endsAt: payload.endsAt,
        extensionCount: payload.extensionCount,
      },
    };
  }
  return {
    ...old,
    endsAt: payload.endsAt,
    extensionCount: payload.extensionCount,
  };
}

export function applyAuctionEndedToCache(
  old: CachedAuctionData | undefined,
  payload: AuctionEndedEvent,
): CachedAuctionData | undefined {
  if (!old) return old;
  const mappedStatus: AuctionItem['status'] =
    payload.status === 'sold' || payload.status === 'ended'
      ? 'payment_pending'
      : payload.status;

  if (old.auction) {
    return {
      ...old,
      auction: {
        ...old.auction,
        status: mappedStatus,
        finalPrice: payload.finalPrice ?? old.auction.finalPrice,
        winnerMasked: payload.winnerMasked ?? old.auction.winnerMasked,
      },
    };
  }
  return {
    ...old,
    status: mappedStatus,
    finalPrice: payload.finalPrice,
    winnerMasked: payload.winnerMasked,
  };
}

export interface UseAuctionSocketResult {
  isConnected: boolean;
  viewerCount: number;
  extensionFlash: boolean;
  endingSoonAlert: boolean;
}

export function useAuctionSocket(auctionId: string | undefined): UseAuctionSocketResult {
  const queryClient = useQueryClient();
  const syncTime = useClockStore((state) => state.syncTime);

  const [isConnected, setIsConnected] = useState(false);
  const [viewerCount, setViewerCount] = useState(1);
  const [extensionFlash, setExtensionFlash] = useState(false);
  const [endingSoonAlert, setEndingSoonAlert] = useState(false);
  const extensionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const joinAuctionRoom = useCallback(() => {
    if (!auctionId) return;
    const socket = getSocket();

    const t0 = performance.now();
    socket.emit(
      'join-auction',
      { auctionId },
      (res: {
        ok: boolean;
        snapshot?: {
          auction: {
            id: string;
            title: string;
            currentPrice: number;
            minNextBid: number;
            bidCount: number;
            endsAt: string;
            status: string;
            reserveMet: boolean;
            extensionCount: number;
          };
          bids: Array<{
            id: string;
            amount: number;
            bidderMasked: string;
            createdAt: string;
          }>;
          viewerCount: number;
        };
        serverTime?: string;
      }) => {
        const rtt = Math.round(performance.now() - t0);
        if (res?.ok && res.snapshot) {
          queryClient.setQueryData(
            ['auction', auctionId],
            (old: CachedAuctionData | undefined) => {
              if (!old) return old;
              if (old.auction) {
                return {
                  ...old,
                  auction: {
                    ...old.auction,
                    ...res.snapshot?.auction,
                  },
                };
              }
              return {
                ...old,
                ...res.snapshot?.auction,
              };
            },
          );

          queryClient.setQueryData(['auction-bids', auctionId], res.snapshot.bids);

          if (typeof res.snapshot.viewerCount === 'number') {
            setViewerCount(res.snapshot.viewerCount);
          }

          if (res.serverTime) {
            syncTime(res.serverTime, rtt);
          }
        }
      },
    );
  }, [auctionId, queryClient, syncTime]);

  useEffect(() => {
    if (!auctionId) return;

    const socket = getSocket();
    setIsConnected(socket.connected);

    const onConnect = () => {
      setIsConnected(true);
      joinAuctionRoom();
    };

    const onDisconnect = () => {
      setIsConnected(false);
    };

    const onBidUpdated = (payload: BidUpdatedEvent) => {
      if (payload.auctionId !== auctionId) return;

      queryClient.setQueryData(
        ['auction', auctionId],
        (old: CachedAuctionData | undefined) => {
          if (!old) return old;
          const currentAuction = (old.auction || old) as unknown as AuctionItem;
          if (typeof currentAuction.bidCount === 'number' && currentAuction.bidCount >= payload.bidCount) {
            return old;
          }
          const updatedAuction = {
            ...currentAuction,
            currentPrice: payload.currentPrice,
            minNextBid: payload.minNextBid,
            bidCount: payload.bidCount,
            highestBidderMasked: payload.highestBidderMasked,
            endsAt: payload.endsAt,
          };
          return old.auction ? { ...old, auction: updatedAuction } : updatedAuction;
        },
      );

      queryClient.setQueryData(
        ['auction-bids', auctionId],
        (oldBids: Array<{ id: string }> = []) => {
          if (oldBids.some((b) => b.id === payload.bid.id)) {
            return oldBids;
          }
          return [
            {
              id: payload.bid.id,
              amount: payload.bid.amount,
              bidderMasked: payload.bid.bidderMasked,
              createdAt: payload.bid.at,
            },
            ...oldBids,
          ];
        },
      );

      if (payload.serverTime) {
        syncTime(payload.serverTime);
      }
    };

    const onAuctionExtended = (payload: AuctionExtendedEvent) => {
      if (payload.auctionId !== auctionId) return;

      queryClient.setQueryData(
        ['auction', auctionId],
        (old: CachedAuctionData | undefined) => applyAuctionExtendedToCache(old, payload),
      );

      setExtensionFlash(true);
      if (extensionTimerRef.current) clearTimeout(extensionTimerRef.current);
      extensionTimerRef.current = setTimeout(() => {
        setExtensionFlash(false);
      }, 4000);

      if (payload.serverTime) {
        syncTime(payload.serverTime);
      }
    };

    const onAuctionEnding = (payload: AuctionEndingEvent) => {
      if (payload.auctionId !== auctionId) return;
      setEndingSoonAlert(true);
      if (payload.serverTime) {
        syncTime(payload.serverTime);
      }
    };

    const onAuctionEnded = (payload: AuctionEndedEvent) => {
      if (payload.auctionId !== auctionId) return;

      queryClient.setQueryData(
        ['auction', auctionId],
        (old: CachedAuctionData | undefined) => applyAuctionEndedToCache(old, payload),
      );

      // Refetch full auction object so winnerId & payment state update cleanly for winner/seller UI
      void queryClient.invalidateQueries({ queryKey: ['auction', auctionId] });
    };

    const onViewerCount = (payload: { auctionId: string; count: number }) => {
      if (payload.auctionId === auctionId && typeof payload.count === 'number') {
        setViewerCount(payload.count);
      }
    };

    const handleResume = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (socket.connected) {
        joinAuctionRoom();
        void queryClient.invalidateQueries({ queryKey: ['auction', auctionId] });
      } else {
        socket.connect();
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('bid-updated', onBidUpdated);
    socket.on('auction-extended', onAuctionExtended);
    socket.on('auction-ending', onAuctionEnding);
    socket.on('auction-ended', onAuctionEnded);
    socket.on('viewer-count', onViewerCount);
    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('online', handleResume);

    if (socket.connected) {
      joinAuctionRoom();
    }

    return () => {
      if (extensionTimerRef.current) clearTimeout(extensionTimerRef.current);
      socket.emit('leave-auction', { auctionId });
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('bid-updated', onBidUpdated);
      socket.off('auction-extended', onAuctionExtended);
      socket.off('auction-ending', onAuctionEnding);
      socket.off('auction-ended', onAuctionEnded);
      socket.off('viewer-count', onViewerCount);
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('online', handleResume);
    };
  }, [auctionId, joinAuctionRoom, queryClient, syncTime]);

  return {
    isConnected,
    viewerCount,
    extensionFlash,
    endingSoonAlert,
  };
}
