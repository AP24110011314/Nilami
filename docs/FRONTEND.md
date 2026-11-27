# FRONTEND.md — React 19 + Vite + TypeScript + Tailwind

## 1. Routes
| Route | Page | Access |
|---|---|---|
| `/` | Home: ending soon, trending, categories | public |
| `/auctions` | Browse/search/filter (slide-up sheet on mobile) | public |
| `/auctions/:id` | **Live auction page** (swipe gallery + mobile bid bottom sheet) | public (bid requires login) |
| `/login` `/register` `/verify-email` `/forgot-password` `/reset-password` | Auth | public |
| `/dashboard` | Buyer: overview, active bids (`?tab=bids`), watchlist (`?tab=watchlist`), wins + Pay Now, seller analytics | user |
| `/dashboard/notifications` | Notification center list | user |
| `/seller` | Seller console + analytics | seller |
| `/seller/new` `/seller/auctions/:id/edit` | Create/edit auction | seller (verified) |
| `/payments/success` | Polls payment status | user |
| `/settings/payments` | Save card + auto-charge consent | user |
| `/users/:id` | Public seller profile + reviews & reputation tier | public |
| `/admin` | Fraud queue, audit logs, platform analytics | admin |

All page routes are lazy-loaded via `React.lazy` + `Suspense`.

## 2. State strategy
- **Server state:** TanStack Query (`auctions`, `auction/:id`, `auction-bids/:id`, `notifications`, ...).
- **Socket → cache:** `useAuctionSocket(auctionId)` patches `old.auction` inside `queryClient.setQueryData(['auction', auctionId])` on `bid-updated`, `auction-extended`, and `auction-ended` (plus invalidating `['auction', auctionId]` on end so `winnerId` populates live), and handles `auction-ending`. Rejects stale updates by `bidCount`.
- **Client state:** Zustand for auth (access token in memory + non-sensitive `nilami_session` indicator cookie to prevent anonymous boot 401s), socket instance, toasts, server clock offset.
- **Mobile resilience:** `useAuctionSocket` listens to `visibilitychange` and `online` events to force reconnect & snapshot resync; `useCountdown` recalculates immediately when returning from background.

## 3. Live auction page layout
1. Swipeable image gallery (`snap-x snap-mandatory`, prev/next arrows, dot indicators, thumbnails, zoom lightbox).
2. Seller card with rating, review count, and link to `/users/:id`.
3. Price panel: current price (`aria-live="polite"`), next minimum, bid count, viewer count, reserve met/not met chip.
4. Countdown (`useCountdown(targetDate)` targeting `startsAt` when `scheduled` and `endsAt` when `active`): amber <60s, red <10s, "Anti-Snipe +30s" banner.
5. Desktop sticky bid form + Mobile sticky bottom bid bar (`safe-area-bottom`) opening a slide-up **Mobile Bid Bottom Sheet** (`inputMode="numeric"`, >=16px font, prefilled with `minNextBid`, `+min`/`+2×min`/`+5×min` buttons, fat-finger confirmation if > 2× current).
6. Bid history list (masked names) and Recharts price-progression chart.
7. Status panels: `scheduled` (starts soon), `active`, `closing`, `payment_pending`/`completed` ("You Won — Pay now"), `unsold`, `cancelled`.
8. Watch button (bell/bookmark) with reminder selector & Offline/Reconnecting banner with Retry Connection CTA.

## 4. Navigation & Responsive Layout
- **Mobile (<768px):** Sticky top header with compact mobile search trigger, hamburger drawer, notification bell dropdown (`fixed inset-x-3`), and fixed `MobileBottomNav` (`Home`, `Browse`, `Watchlist`, `Bids`, `Account`) hidden on `/auctions/:id` so the sticky bid bar takes focus.
- **Tap Targets & Forms:** Interactive controls >= 44×44px, `100dvh` (`min-h-dvh`), `env(safe-area-inset-bottom)`, `>= 16px` (`text-base`) inputs on mobile to prevent iOS auto-zoom, explicit `width`/`height` + `loading="lazy"` on cards/lists to eliminate CLS.

## 5. Design tokens (Tailwind)
- **Palette:** Sage Green primary (`#5D866C`, dark accessible interactive green `#3F5F4B` / pressed `#314B3B`), Warm Tan accent (`#C2A68C`), Parchment Sand surfaces (`#E6D8C3` / `#EDE3D4`), Ivory background (`#F5F5F0`), Dark Green-Black text (`#1F2A24`). See `docs/DESIGN_SYSTEM.md` for full contrast ratios.
- **Typography:** Fraunces (`font-serif`), Inter (`font-sans`), JetBrains Mono (`font-mono`).
- **Motion:** Global `@media (prefers-reduced-motion: reduce)` + `motion-reduce:animate-none`.

## 6. Client tests
Vitest: countdown phases, server clock RTT sync, money utils, media helpers, socket cache mutators (`useAuctionSocket.test.ts`), notification normalizer (`notificationUtils.test.ts`). Playwright: multi-context live bidding and multi-device journeys (`360x640`, `iPhone 14`, `Pixel 7`, `iPad`).
