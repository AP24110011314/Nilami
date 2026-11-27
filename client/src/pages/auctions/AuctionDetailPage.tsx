import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { apiClient, ApiError } from '../../api/client.js';
import { formatINR } from '../../lib/money.js';
import { getCategoryFallbackImage, resolveImageUrl } from '../../lib/media.js';
import { startAuctionCheckout } from '../../lib/razorpay.js';
import { getSocket } from '../../lib/socket.js';
import { useAuthStore } from '../../store/auth.js';
import { useAuctionSocket } from '../../hooks/useAuctionSocket.js';
import { useCountdown } from '../../hooks/useCountdown.js';
import { BidForm } from '../../components/bids/BidForm.js';
import { BidHistory } from '../../components/bids/BidHistory.js';
import { WatchlistButton } from '../../components/watchlist/WatchlistButton.js';
import { AuctionPriceChart } from '../../components/analytics/AuctionPriceChart.js';
import {
  Gavel,
  ShieldCheck,
  ShieldAlert,
  Clock,
  Star,
  Loader2,
  Edit,
  Info,
  Users,
  Zap,
  Radio,
  Wifi,
  WifiOff,
  Trophy,
  AlertCircle,
  ZoomIn,
  X,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  CheckCircle2,
} from 'lucide-react';

export const AuctionDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [selectedImage, setSelectedImage] = useState<string>('');
  const [activeSlideIndex, setActiveSlideIndex] = useState<number>(0);
  const [detailImgError, setDetailImgError] = useState<boolean>(false);
  const [zoomModalOpen, setZoomModalOpen] = useState(false);
  const [mobileBidSheetOpen, setMobileBidSheetOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [priceFlash, setPriceFlash] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const galleryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSelectedImage('');
    setActiveSlideIndex(0);
    setDetailImgError(false);
    setMobileBidSheetOpen(false);
  }, [id]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Realtime Socket.IO synchronization
  const { isConnected, viewerCount, extensionFlash, endingSoonAlert } = useAuctionSocket(id);

  // TanStack Query for initial fetch & caching
  const {
    data,
    isLoading,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: ['auction', id],
    queryFn: () => apiClient.getAuction(id!),
    enabled: !!id,
    staleTime: Infinity, // Realtime socket keeps it updated
  });

  const auction = data?.auction;
  const serverTime = data?.serverTime;

  // Flash animation on socket price update
  useEffect(() => {
    if (auction?.currentPrice) {
      setPriceFlash(true);
      const timer = setTimeout(() => setPriceFlash(false), 800);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [auction?.currentPrice]);

  // Authoritative countdown synced with DB clock offset (targets startsAt when scheduled)
  const countdownTarget = auction?.status === 'scheduled' ? auction.startsAt : auction?.endsAt;
  const countdown = useCountdown(countdownTarget);

  // Poll briefly once countdown hits zero so winner sees Pay Now immediately after close
  useEffect(() => {
    if (!auction || auction.status !== 'active' || !countdown.isEnded) {
      return undefined;
    }
    const interval = setInterval(() => {
      void refetch();
    }, 2000);
    return () => clearInterval(interval);
  }, [auction, countdown.isEnded, refetch]);

  if (isLoading) {
    return (
      <div className="py-24 text-center space-y-4">
        <Loader2 className="w-10 h-10 text-nilami-green-dark animate-spin mx-auto" />
        <p className="text-sm font-semibold text-nilami-text-muted">
          Connecting to live lot synchronization...
        </p>
      </div>
    );
  }

  if (queryError || !auction) {
    const errorMsg =
      queryError instanceof ApiError ? queryError.message : 'This lot does not exist or was removed.';
    return (
      <div className="max-w-md mx-auto my-16 p-8 bg-nilami-sand-surface rounded-3xl border border-nilami-border text-center space-y-4 shadow-sm">
        <h2 className="font-display font-bold text-xl text-nilami-text">
          Auction Lot Not Found
        </h2>
        <p className="text-xs text-nilami-text-muted">{errorMsg}</p>
        <Link
          to="/auctions"
          className="inline-block px-5 py-2.5 rounded-xl bg-nilami-green-dark hover:bg-nilami-green-pressed text-white font-bold text-xs transition"
        >
          Return to Catalog
        </Link>
      </div>
    );
  }

  const isOwner = user && user.id === auction.sellerId;
  const canEdit =
    isOwner && auction.bidCount === 0 && (auction.status === 'scheduled' || auction.status === 'active');

  const galleryImages =
    auction.images.length > 0
      ? auction.images.map((img) => resolveImageUrl(img.url) || getCategoryFallbackImage(auction.category))
      : [getCategoryFallbackImage(auction.category)];

  const activeImage =
    selectedImage || galleryImages[activeSlideIndex] || galleryImages[0]!;

  const scrollToSlide = (index: number) => {
    const clamped = Math.max(0, Math.min(galleryImages.length - 1, index));
    setActiveSlideIndex(clamped);
    setSelectedImage(galleryImages[clamped]!);
    if (galleryRef.current) {
      galleryRef.current.scrollTo({
        left: clamped * galleryRef.current.clientWidth,
        behavior: 'smooth',
      });
    }
  };

  const getUrgencyBadge = () => {
    if (auction.status === 'cancelled') {
      return (
        <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-nilami-danger-surface text-nilami-danger-dark border border-nilami-danger-border">
          Cancelled
        </span>
      );
    }
    if (auction.status === 'scheduled') {
      return (
        <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-nilami-tan text-nilami-text border border-nilami-border-strong shadow-sm flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-nilami-warning-dark" />
          Starts in {countdown.formatted}
        </span>
      );
    }
    if (
      countdown.isEnded ||
      auction.status === 'completed' ||
      auction.status === 'unsold' ||
      auction.status === 'payment_pending' ||
      auction.status === 'payment_failed'
    ) {
      return (
        <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-nilami-sand text-nilami-text-secondary border border-nilami-border/80">
          {auction.status === 'active' ? 'Closing...' : 'Closed'}
        </span>
      );
    }
    if (countdown.phase === 'red') {
      return (
        <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-nilami-danger-dark text-white shadow-md animate-pulse motion-reduce:animate-none flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-white animate-ping motion-reduce:animate-none" />
          Final Seconds: {countdown.formatted}
        </span>
      );
    }
    if (countdown.phase === 'amber' || endingSoonAlert) {
      return (
        <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-nilami-tan text-nilami-text border border-nilami-border-strong shadow-md flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-nilami-warning-dark" />
          Ending Soon: {countdown.formatted}
        </span>
      );
    }
    return (
      <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-nilami-green-dark text-white shadow-sm flex items-center gap-1.5">
        <Clock className="w-3.5 h-3.5 text-nilami-sand" />
        {countdown.formatted} left
      </span>
    );
  };

  return (
    <div className="space-y-8 pb-24 lg:pb-16">
      {/* Offline / Reconnecting Banner */}
      {(!isOnline || !isConnected) && (
        <div
          role="status"
          className="bg-nilami-danger-surface border border-nilami-danger-border text-nilami-danger-dark px-4 py-3 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs font-semibold shadow-sm"
        >
          <div className="flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              {!isOnline
                ? 'You are offline. Live bidding and price updates will resume automatically when reconnected.'
                : 'Live real-time stream disconnected. Attempting to reconnect...'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => getSocket().connect()}
            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-nilami-danger-dark text-white text-xs font-bold cursor-pointer"
          >
            Retry Connection
          </button>
        </div>
      )}

      {/* Anti-snipe Extension Banner */}
      {extensionFlash && (
        <div
          role="status"
          className="bg-nilami-tan text-nilami-text font-bold px-5 py-3.5 rounded-2xl shadow-xl flex items-center justify-center gap-2 animate-bounce motion-reduce:animate-none border-2 border-nilami-border-strong"
        >
          <Zap className="w-5 h-5 fill-current text-nilami-warning-dark" />
          <span>Anti-Snipe Protection Triggered! Bidding extended by +30 seconds.</span>
        </div>
      )}

      {/* Breadcrumb & Live Stream Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 text-xs text-nilami-text-muted">
        <div className="flex items-center gap-2 min-w-0 max-w-full">
          <Link to="/auctions" className="hover:text-nilami-green-dark transition shrink-0">
            Auctions
          </Link>
          <ChevronRight className="w-3 h-3 text-nilami-tan-dark shrink-0" />
          <span className="capitalize shrink-0">{auction.category}</span>
          <ChevronRight className="w-3 h-3 text-nilami-tan-dark shrink-0" />
          <span className="font-bold text-nilami-text truncate">
            {auction.title}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {/* Socket status */}
          <div
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full font-semibold text-[11px] border shadow-sm ${
              isConnected
                ? 'bg-nilami-green-subtle/70 text-nilami-green-dark border-nilami-green/40'
                : 'bg-nilami-danger-subtle text-nilami-danger-dark border-nilami-danger/30'
            }`}
          >
            {isConnected ? (
              <>
                <Radio className="w-3.5 h-3.5 text-nilami-green animate-pulse" />
                <span>Live Socket</span>
                <Wifi className="w-3 h-3 text-nilami-green" />
              </>
            ) : (
              <>
                <WifiOff className="w-3.5 h-3.5 text-nilami-danger-dark" />
                <span>Reconnecting...</span>
              </>
            )}
          </div>

          {/* Active Viewers Count */}
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-nilami-sand/50 text-nilami-text text-[11px] font-semibold border border-nilami-border">
            <Users className="w-3.5 h-3.5 text-nilami-tan-dark" />
            <span>{viewerCount} {viewerCount === 1 ? 'viewer' : 'viewers'}</span>
          </div>

          <WatchlistButton auctionId={auction.id} />

          {canEdit && (
            <Link
              to={`/seller/auctions/${auction.id}/edit`}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-nilami-sand hover:bg-nilami-sand/80 text-nilami-text font-bold text-xs transition border border-nilami-border"
            >
              <Edit className="w-3.5 h-3.5" />
              <span>Edit Lot</span>
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Gallery, Specs & Analytics (7 Cols) */}
        <div className="lg:col-span-7 space-y-6">
          <div className="space-y-4">
            {/* Main Swipeable Image Gallery with Zoom Trigger */}
            <div className="group relative aspect-4/3 bg-nilami-sand/30 rounded-3xl overflow-hidden border border-nilami-border shadow-sm">
              {detailImgError ? (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-nilami-sand/40 to-nilami-ivory-surface text-nilami-text-muted p-8 select-none">
                  <Gavel className="w-16 h-16 text-nilami-green-dark/40 mb-3" />
                  <span className="text-base font-bold text-nilami-text text-center line-clamp-2 max-w-md">
                    {auction.title}
                  </span>
                  <span className="text-xs font-bold text-nilami-tan-dark uppercase tracking-widest mt-2">
                    {auction.category} Lot
                  </span>
                </div>
              ) : (
                <div
                  ref={galleryRef}
                  onScroll={(e) => {
                    const el = e.currentTarget;
                    if (el.clientWidth > 0) {
                      const idx = Math.round(el.scrollLeft / el.clientWidth);
                      if (idx !== activeSlideIndex && idx >= 0 && idx < galleryImages.length) {
                        setActiveSlideIndex(idx);
                        setSelectedImage(galleryImages[idx]!);
                      }
                    }
                  }}
                  className="flex w-full h-full overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden scroll-smooth"
                >
                  {galleryImages.map((imgUrl, idx) => (
                    <div key={idx} className="w-full h-full shrink-0 snap-center">
                      <img
                        src={imgUrl}
                        alt={`${auction.title} - view ${idx + 1}`}
                        width={800}
                        height={600}
                        loading={idx === 0 ? 'eager' : 'lazy'}
                        decoding="async"
                        onError={() => {
                          const fallback = getCategoryFallbackImage(auction.category);
                          if (imgUrl !== fallback) {
                            setSelectedImage(fallback);
                          } else if (idx === activeSlideIndex) {
                            setDetailImgError(true);
                          }
                        }}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="absolute top-4 left-4 z-10">{getUrgencyBadge()}</div>

              {/* Prev / Next arrows for multi-image lots */}
              {galleryImages.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={() => scrollToSlide(activeSlideIndex - 1)}
                    disabled={activeSlideIndex === 0}
                    className="absolute left-3 top-1/2 -translate-y-1/2 z-10 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-black/50 hover:bg-black/75 text-white backdrop-blur-md transition disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={() => scrollToSlide(activeSlideIndex + 1)}
                    disabled={activeSlideIndex === galleryImages.length - 1}
                    className="absolute right-3 top-1/2 -translate-y-1/2 z-10 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-black/50 hover:bg-black/75 text-white backdrop-blur-md transition disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}

              {/* Slide indicator dots */}
              {galleryImages.length > 1 && (
                <div className="absolute bottom-4 left-4 z-10 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-black/50 backdrop-blur-md">
                  {galleryImages.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      aria-label={`View image ${idx + 1}`}
                      onClick={() => scrollToSlide(idx)}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        idx === activeSlideIndex ? 'w-5 bg-white' : 'w-2 bg-white/50'
                      }`}
                    />
                  ))}
                </div>
              )}

              {/* Click to Zoom Pill */}
              <button
                type="button"
                onClick={() => setZoomModalOpen(true)}
                className="absolute bottom-4 right-4 z-10 min-h-[44px] flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/60 hover:bg-black/80 text-white text-xs font-semibold backdrop-blur-md transition cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
                <span>Zoom</span>
              </button>
            </div>

            {/* Thumbnail Strip */}
            {galleryImages.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {galleryImages.map((resolvedThumb, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => scrollToSlide(i)}
                    className={`w-20 h-20 rounded-2xl overflow-hidden border-2 transition flex-shrink-0 cursor-pointer ${
                      activeSlideIndex === i
                        ? 'border-nilami-green-dark shadow-md scale-105'
                        : 'border-nilami-border opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={resolvedThumb}
                      alt={`Thumbnail ${i + 1}`}
                      width={80}
                      height={80}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = getCategoryFallbackImage(
                          auction.category,
                        );
                      }}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Description & Specs */}
          <div className="bg-nilami-sand-surface rounded-3xl p-6 sm:p-8 border border-nilami-border shadow-sm space-y-4">
            <h2 className="font-display font-bold text-lg text-nilami-text">
              Lot Description
            </h2>
            <div className="text-sm text-nilami-text-secondary leading-relaxed whitespace-pre-line">
              {auction.description}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 border-t border-nilami-border/60 text-xs">
              <div>
                <span className="text-nilami-text-muted block font-medium">
                  Condition
                </span>
                <span className="font-bold text-nilami-text capitalize">
                  {auction.condition.replace('_', ' ')}
                </span>
              </div>
              <div>
                <span className="text-nilami-text-muted block font-medium">
                  Category
                </span>
                <span className="font-bold text-nilami-text capitalize">
                  {auction.category}
                </span>
              </div>
              <div>
                <span className="text-nilami-text-muted block font-medium">
                  Financial Precision
                </span>
                <span className="font-bold text-nilami-text">
                  INR (Integer Paise)
                </span>
              </div>
            </div>
          </div>

          {/* Price Progression Chart */}
          <AuctionPriceChart auctionId={auction.id} />

          {/* Real-time Bid History */}
          <BidHistory auctionId={auction.id} />
        </div>

        {/* Right Column: Sticky Bid Panel & Seller Info (5 Cols) */}
        <div id="bid-panel" className="lg:col-span-5 space-y-6 lg:sticky lg:top-24 scroll-mt-24">
          <div className="bg-nilami-sand-surface rounded-3xl p-6 sm:p-8 border border-nilami-border shadow-lg space-y-6">
            {/* Status & Title */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-nilami-green-subtle/80 text-nilami-green-dark border border-nilami-green/30">
                  {auction.status}
                </span>
                <div className="flex items-center gap-1.5 text-xs text-nilami-text-muted font-mono">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Ends: {new Date(auction.endsAt).toLocaleTimeString()}</span>
                </div>
              </div>
              <h1 className="font-display font-black text-2xl text-nilami-text leading-snug">
                {auction.title}
              </h1>
            </div>

            {/* Price Panel with Live Tick Flash */}
            <div
              className={`p-5 rounded-2xl bg-nilami-ivory/80 border border-nilami-border space-y-3 transition-colors duration-300 ${
                priceFlash ? 'bg-nilami-green-subtle/70 ring-2 ring-nilami-green' : ''
              }`}
            >
              <div className="flex items-baseline justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold tracking-wider text-nilami-text-muted block">
                    Current High Bid
                  </span>
                  <span
                    className="text-3xl font-black text-nilami-text font-mono tracking-tight"
                    aria-live="polite"
                    aria-atomic="true"
                  >
                    {formatINR(auction.currentPrice)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-nilami-text-muted block">
                    Next Minimum
                  </span>
                  <span className="text-sm font-bold text-nilami-green-dark font-mono">
                    {formatINR(auction.minNextBid)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-nilami-border/60 text-xs">
                <span className="flex items-center gap-1.5 font-bold text-nilami-text">
                  <Gavel className="w-4 h-4 text-nilami-tan-dark" />
                  {auction.bidCount} {auction.bidCount === 1 ? 'bid' : 'bids'} placed
                </span>

                {auction.reserveMet ? (
                  <span className="flex items-center gap-1 text-nilami-green-dark font-bold">
                    <ShieldCheck className="w-4 h-4" />
                    Reserve met
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-nilami-warning-dark font-bold">
                    <ShieldAlert className="w-4 h-4" />
                    Reserve pending
                  </span>
                )}
              </div>
            </div>

            {/* Bidding Actions / Win Banner / Closed State */}
            {user &&
            auction.status === 'payment_pending' &&
            auction.winnerId === user.id ? (
              <div className="p-6 rounded-2xl bg-nilami-green-subtle/90 border-2 border-nilami-green/50 text-nilami-green-dark space-y-3 shadow-md">
                <div className="flex items-center gap-2 font-display font-black text-base">
                  <Trophy className="w-5 h-5 text-nilami-green" />
                  <span>You Won This Auction!</span>
                </div>
                <p className="text-xs leading-relaxed opacity-90">
                  Congratulations! Your winning bid of{' '}
                  <strong className="font-bold">
                    {formatINR(auction.finalPrice || auction.currentPrice)}
                  </strong>{' '}
                  secured this lot. Complete verified Razorpay checkout (UPI, Cards, NetBanking, or Wallets) to initiate delivery.
                </p>
                {checkoutError && (
                  <div className="p-3 rounded-xl bg-nilami-danger-subtle border border-nilami-danger-border text-nilami-danger-dark text-xs font-semibold">
                    {checkoutError}
                  </div>
                )}
                <button
                  type="button"
                  disabled={checkingOut}
                  onClick={() => {
                    setCheckoutError(null);
                    setCheckingOut(true);
                    void startAuctionCheckout(auction.id, {
                      onSuccessPath: (path) => navigate(path),
                      onError: (msg) => setCheckoutError(msg),
                      onSettled: () => setCheckingOut(false),
                    });
                  }}
                  className="flex items-center justify-center gap-2 w-full min-h-[44px] py-3.5 px-4 rounded-xl bg-nilami-green-dark hover:bg-nilami-green-pressed disabled:opacity-60 text-white font-bold text-xs text-center shadow-md transition cursor-pointer"
                >
                  {checkingOut ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CreditCard className="w-4 h-4 text-nilami-sand" />
                  )}
                  <span>
                    {checkingOut
                      ? 'Opening Razorpay Checkout...'
                      : `Pay ${formatINR(auction.finalPrice || auction.currentPrice)} with Razorpay`}
                  </span>
                </button>
              </div>
            ) : user &&
              auction.status === 'completed' &&
              auction.winnerId === user.id ? (
              <div className="p-6 rounded-2xl bg-nilami-green-subtle/90 border-2 border-nilami-green/50 text-nilami-green-dark space-y-3 shadow-md">
                <div className="flex items-center gap-2 font-display font-black text-base">
                  <CheckCircle2 className="w-5 h-5 text-nilami-green-dark" />
                  <span>Payment Completed — Lot Secured</span>
                </div>
                <p className="text-xs leading-relaxed opacity-90">
                  Your payment of{' '}
                  <strong className="font-bold">
                    {formatINR(auction.finalPrice || auction.currentPrice)}
                  </strong>{' '}
                  is verified. Check your dashboard to track dispatch or review the seller.
                </p>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Link
                    to={`/payments/success?auction=${auction.id}`}
                    className="flex items-center justify-center min-h-[44px] py-2.5 px-3 rounded-xl bg-nilami-green-dark hover:bg-nilami-green-pressed text-white font-bold text-xs text-center transition"
                  >
                    View Receipt
                  </Link>
                  <Link
                    to="/dashboard?tab=wins"
                    className="flex items-center justify-center min-h-[44px] py-2.5 px-3 rounded-xl bg-nilami-ivory border border-nilami-border-strong text-nilami-text font-bold text-xs text-center transition"
                  >
                    My Wins
                  </Link>
                </div>
              </div>
            ) : auction.status === 'unsold' ? (
              <div className="p-6 rounded-2xl bg-nilami-sand/40 border border-nilami-border text-center space-y-2">
                <AlertCircle className="w-6 h-6 text-nilami-text-muted mx-auto" />
                <h3 className="font-bold text-sm text-nilami-text">
                  Auction Ended Unsold
                </h3>
                <p className="text-xs text-nilami-text-muted">
                  This lot ended without meeting the reserve price or receiving qualifying bids.
                </p>
              </div>
            ) : auction.status === 'cancelled' ? (
              <div className="p-6 rounded-2xl bg-nilami-danger-surface/70 border border-nilami-danger-border text-center space-y-2">
                <AlertCircle className="w-6 h-6 text-nilami-danger-dark mx-auto" />
                <h3 className="font-bold text-sm text-nilami-danger-dark">
                  Auction Cancelled
                </h3>
                <p className="text-xs text-nilami-text-secondary">
                  This lot was cancelled before closing and is no longer accepting bids.
                </p>
              </div>
            ) : auction.status === 'scheduled' && !countdown.isEnded ? (
              <div className="p-6 rounded-2xl bg-nilami-tan-light border border-nilami-border-strong text-center space-y-2">
                <Clock className="w-6 h-6 text-nilami-warning-dark mx-auto" />
                <h3 className="font-bold text-sm text-nilami-text">
                  Scheduled Lot — Bidding Opens Soon
                </h3>
                <p className="text-xs text-nilami-text-secondary">
                  Starts on {new Date(auction.startsAt).toLocaleString()} ({countdown.formatted} remaining).
                </p>
              </div>
            ) : auction.status === 'active' && countdown.isEnded ? (
              <div className="p-6 rounded-2xl bg-nilami-sand/40 border border-nilami-border text-center space-y-2">
                <Loader2 className="w-6 h-6 text-nilami-green-dark animate-spin mx-auto motion-reduce:animate-none" />
                <h3 className="font-bold text-sm text-nilami-text">
                  Closing Auction Lot...
                </h3>
                <p className="text-xs text-nilami-text-secondary">
                  Bidding window has ended. Authoritative settlement is finalizing.
                </p>
              </div>
            ) : auction.status === 'payment_pending' ||
              auction.status === 'completed' ||
              auction.status === 'payment_failed' ? (
              <div className="p-6 rounded-2xl bg-nilami-sand/40 border border-nilami-border text-center space-y-2">
                <h3 className="font-bold text-sm text-nilami-text">
                  Auction Closed
                </h3>
                <p className="text-xs text-nilami-text-muted">
                  Winning Bid:{' '}
                  <strong className="font-bold text-nilami-text">
                    {formatINR(auction.finalPrice || auction.currentPrice)}
                  </strong>
                </p>
              </div>
            ) : user ? (
              <BidForm auction={auction} />
            ) : (
              <div className="space-y-3">
                <Link
                  to="/login"
                  className="block w-full py-3.5 px-4 rounded-2xl bg-nilami-green-dark hover:bg-nilami-green-pressed text-white font-bold text-sm text-center shadow-md transition"
                >
                  Sign In to Place a Bid
                </Link>
                <p className="text-center text-xs text-nilami-text-muted">
                  New to Nilami?{' '}
                  <Link to="/register" className="text-nilami-green-dark font-bold hover:underline">
                    Create free account
                  </Link>
                </p>
              </div>
            )}

            {serverTime && (
              <div className="flex items-center justify-between text-[11px] font-mono text-nilami-text-muted pt-2 border-t border-nilami-border/60">
                <span>Cluster Server Clock:</span>
                <span>{new Date(serverTime).toLocaleTimeString()}</span>
              </div>
            )}
          </div>

          {/* Seller Card */}
          {auction.seller && (
            <Link
              to={`/users/${auction.seller.id}`}
              className="block bg-nilami-sand-surface rounded-3xl p-6 border border-nilami-border hover:border-nilami-border-strong shadow-sm space-y-3 transition"
            >
              <h3 className="text-xs font-bold uppercase tracking-wider text-nilami-text-muted">
                Seller Information
              </h3>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-nilami-green-dark text-white flex items-center justify-center font-bold text-sm">
                    {auction.seller.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h4 className="font-display font-bold text-sm text-nilami-text hover:text-nilami-green-dark">
                      {auction.seller.name}
                    </h4>
                    <div className="flex items-center gap-1 text-xs text-nilami-warning-dark">
                      <Star className="w-3.5 h-3.5 fill-current" />
                      <span className="font-bold">
                        {auction.seller.ratingAvg > 0 ? auction.seller.ratingAvg.toFixed(1) : 'New Seller'}
                      </span>
                      {auction.seller.ratingCount > 0 && (
                        <span className="text-nilami-text-muted">({auction.seller.ratingCount})</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-nilami-sand/50 border border-nilami-border text-nilami-text-secondary text-[11px] font-semibold">
                  <Info className="w-3.5 h-3.5 text-nilami-tan-dark" />
                  <span>Profile &amp; Reviews</span>
                </div>
              </div>
            </Link>
          )}
        </div>
      </div>

      {/* Image Zoom Lightbox Modal */}
      {zoomModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setZoomModalOpen(false)}
        >
          <div className="relative max-w-4xl max-h-[90vh] w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setZoomModalOpen(false)}
              className="absolute -top-12 right-0 p-2 text-white/80 hover:text-white cursor-pointer"
              aria-label="Close image zoom"
            >
              <X className="w-6 h-6" />
            </button>
            <img
              src={activeImage}
              alt={auction.title}
              className="w-full max-h-[85vh] object-contain rounded-2xl shadow-2xl"
            />
          </div>
        </div>
      )}

      {/* Mobile Sticky Bottom Pay Now Bar (Won Lot) */}
      {user && auction.status === 'payment_pending' && auction.winnerId === user.id && (
        <div className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-nilami-ivory/95 backdrop-blur-md border-t border-nilami-green/40 px-4 py-3 shadow-lg safe-area-bottom">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="block text-[10px] uppercase font-bold tracking-wider text-nilami-green-dark">
                You Won This Lot
              </span>
              <span className="font-mono font-black text-base text-nilami-text truncate block">
                {formatINR(auction.finalPrice || auction.currentPrice)}
              </span>
            </div>
            <button
              type="button"
              disabled={checkingOut}
              onClick={() => {
                setCheckoutError(null);
                setCheckingOut(true);
                void startAuctionCheckout(auction.id, {
                  onSuccessPath: (path) => navigate(path),
                  onError: (msg) => setCheckoutError(msg),
                  onSettled: () => setCheckingOut(false),
                });
              }}
              className="shrink-0 min-h-[44px] px-5 py-2.5 rounded-xl bg-nilami-green-dark hover:bg-nilami-green-pressed disabled:opacity-60 text-white text-xs font-bold shadow-sm transition cursor-pointer flex items-center gap-1.5"
            >
              {checkingOut ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CreditCard className="w-3.5 h-3.5 text-nilami-sand" />
              )}
              <span>{checkingOut ? 'Opening...' : 'Pay Now'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Mobile Sticky Bottom Bid Bar */}
      {auction.status === 'active' && !countdown.isEnded && (
        <div className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-nilami-ivory/95 backdrop-blur-md border-t border-nilami-border-strong px-4 py-3 shadow-lg safe-area-bottom">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="block text-[10px] uppercase font-bold tracking-wider text-nilami-text-muted">
                Current Bid • {countdown.formatted}
              </span>
              <span className="font-mono font-black text-base text-nilami-text truncate block">
                {formatINR(auction.currentPrice)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMobileBidSheetOpen(true)}
              className="shrink-0 min-h-[44px] px-5 py-2.5 rounded-xl bg-nilami-green-dark hover:bg-nilami-green-pressed text-white text-xs font-bold shadow-sm transition cursor-pointer flex items-center gap-1.5"
            >
              <Gavel className="w-3.5 h-3.5 text-nilami-sand" />
              <span>
                {user && auction.highestBidderId === user.id
                  ? 'You Lead'
                  : `Bid ${formatINR(auction.minNextBid)}`}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Mobile Slide-Up Bid Bottom Sheet */}
      {mobileBidSheetOpen && auction.status === 'active' && !countdown.isEnded && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex items-end justify-center bg-black/50 backdrop-blur-xs"
          onClick={() => setMobileBidSheetOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Place bid"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[90dvh] overflow-y-auto bg-nilami-sand-surface rounded-t-3xl border-t border-nilami-border-strong p-5 pb-7 shadow-2xl space-y-4 safe-area-bottom"
          >
            <div className="w-10 h-1 rounded-full bg-nilami-border-strong mx-auto" />
            <div className="flex items-center justify-between gap-3 border-b border-nilami-border/60 pb-3">
              <div className="min-w-0">
                <h2 className="font-display font-bold text-base text-nilami-text truncate">
                  {auction.title}
                </h2>
                <p className="text-xs text-nilami-text-muted font-mono">
                  Current: {formatINR(auction.currentPrice)} • {countdown.formatted} left
                </p>
              </div>
              <button
                type="button"
                aria-label="Close bid sheet"
                onClick={() => setMobileBidSheetOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-nilami-sand/60 text-nilami-text cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {user ? (
              <BidForm
                auction={auction}
                inputId="mobile-bid-amount-input"
                onBidSuccess={() => setMobileBidSheetOpen(false)}
              />
            ) : (
              <div className="space-y-3 py-2">
                <Link
                  to="/login"
                  className="flex items-center justify-center w-full min-h-[48px] py-3.5 px-4 rounded-2xl bg-nilami-green-dark hover:bg-nilami-green-pressed text-white font-bold text-sm shadow-md transition"
                >
                  Sign In to Place a Bid
                </Link>
                <p className="text-center text-xs text-nilami-text-muted">
                  New to Nilami?{' '}
                  <Link to="/register" className="text-nilami-green-dark font-bold hover:underline">
                    Create free account
                  </Link>
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
