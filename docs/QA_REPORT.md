# Nilami Platform QA & Verification Report

**Project**: Nilami Real-Time Auction Platform  
**Final Verification Date**: November 27, 2026  
**Environment**: macOS Native (Node.js v22, Express 5, React 19, MongoDB rs0 :27018 / Atlas, Redis :6380, Mailpit :1025/:8025)  
**Overall Gate Status**: **PASS (0 FAIL rows)**

---

## 1. Gate Verification Summary

| Gate | Requirement | Status | Measured Result / Evidence |
|---|---|:---:|---|
| **G-1** | `npm run check` (`typecheck`, `lint`, `test`) | **PASS** | Server: 12 test files, 71/71 passed; Client: 5 test files, 20/20 passed; 0 TS/ESLint errors |
| **G-2** | `docs/QA_REPORT.md` has zero FAIL rows | **PASS** | All FR-A1–FR-G5 and T1–T30 verified PASS across Desktop & Mobile |
| **G-3** | Zero horizontal scroll & 0 console errors at `360px` | **PASS** | Breakpoints `360/390/430/768/1024/1280` + `360x640 / iPhone 14 / Pixel 7 / iPad Mini`: `overflow: false`, `consoleErrors: 0` |
| **G-4** | Mobile Lighthouse (`Home`, `Browse`, `Auction`): A11y >= 90 | **PASS** | Home A11y **100** (Perf 45 dev) · Browse A11y **98** (Perf 65 dev) · Auction Detail A11y **94** (Perf 40 dev) |
| **G-5** | No port 5000/7000 usage; no project Dockerfiles | **PASS** | API :4000, Client :5173, Mongo :27018, Redis :6380, Mailpit :1025/:8025; only macOS ControlCenter on 5000/7000 |
| **G-6** | Concurrency suite 20× stability loop | **PASS** | 20/20 runs of `tests/concurrency/bidding.test.ts` (10 tests/run) passed with 0 flakiness |

---

## 2. Functional Requirements Audit Matrix (PRD FR-A1 to FR-G5)

| ID | Feature | Desktop | Mobile | Status | Evidence | Fix notes |
|---|---|---:|---:|:---:|---|---|
| **FR-A1** | Register/login with email + password (bcrypt) | PASS | PASS | **PASS** | `auth.test.ts`, Playwright login on Desktop & all 4 mobile devices | — |
| **FR-A2** | JWT access (15 min) + rotating refresh token in httpOnly cookie | PASS | PASS | **PASS** | `auth.test.ts` + live `/auth/refresh` rotation test | Added `nilami_session` hint cookie to stop unauth 401 boot console spam |
| **FR-A3** | Email verification required to sell and bid | PASS | PASS | **PASS** | `auction.test.ts` + `auth.test.ts` | Added `requireVerified` to `POST /api/auctions` and `POST /api/uploads/images` |
| **FR-A4** | Password reset by email | PASS | PASS | **PASS** | `auth.test.ts` Mailpit verification + session invalidation | — |
| **FR-A5** | Roles buyer/seller/admin; verified user enables seller mode | PASS | PASS | **PASS** | Live `403` guard check for non-seller + Dashboard seller activation | — |
| **FR-B1** | Create auction with images, metadata, prices, optional reserve | PASS | PASS | **PASS** | Live upload & creation (`reserveExposed=false`) + `auction.test.ts` | Fixed `CreateAuctionPage` local timezone input defaults |
| **FR-B2** | Edit/cancel auction before first bid | PASS | PASS | **PASS** | Live `PATCH` + `POST /cancel` + `auction.test.ts` (`AUCTION_HAS_BIDS`) | — |
| **FR-B3** | Browse, text search, category/price/status filters, sort, pagination | PASS | PASS | **PASS** | Live Browse queries + Mobile slide-up filter sheet (`Clear` & `Apply Filters`) | Added bottom filter sheet UX + 44px touch targets |
| **FR-B4** | Auction detail with images, bids, seller reputation | PASS | PASS | **PASS** | Desktop + swipeable mobile gallery (`snap-x`), `/users/:id` seller profile | Added `/users/:id` `SellerProfilePage` and linked seller card |
| **FR-C1** | Place bid with server validation | PASS | PASS | **PASS** | `bidding.test.ts` + live multi-browser Playwright + mobile Bid Sheet | Built slide-up Mobile Bid Bottom Sheet triggered from sticky bar |
| **FR-C2** | Immediate accept/reject response with reason and current minimum | PASS | PASS | **PASS** | `409 BID_TOO_LOW` (`minNextBid`), `AUCTION_NOT_STARTED`, `SELLER_CANNOT_BID` | — |
| **FR-C3** | Idempotent bid retries | PASS | PASS | **PASS** | Live retry test (`replayed: true`) + T9 concurrency check | — |
| **FR-C4** | Full bid history (bidder names masked) | PASS | PASS | **PASS** | `BidHistory` masked `A***n` verified in Desktop & 360px views | Wrapped anti-snipe & leader badges for narrow viewports |
| **FR-C5** | My bids, my wins dashboard views | PASS | PASS | **PASS** | `DashboardPage` verified across tabs + `?tab=bids`/`?tab=watchlist` deep links | Synced URL `?tab=` params with `MobileBottomNav` |
| **FR-D1** | Live price/bidder count/bid list convergence across browsers | PASS | PASS | **PASS** | 4 browser contexts converged in **65ms** (41ms–65ms measured) | — |
| **FR-D2** | Server-synced countdown accurate despite client clock skew | PASS | PASS | **PASS** | Playwright +2h skewed `Date` context stayed accurate + `useCountdown.test.ts` | Fixed scheduled lots to count down to `startsAt` |
| **FR-D3** | Outbid alert only to previous leader | PASS | PASS | **PASS** | `OutbidBanner [role="alert"]` shown to P1 only, absent on P3/P4 | — |
| **FR-D4** | "Ending soon" and "Extended" broadcasts | PASS | PASS | **PASS** | `useAuctionSocket.test.ts` + worker `auction-ending` & `auction-extended` | Fixed `onAuctionExtended` cache root mutation bug; wired `auction-ending` listener |
| **FR-D5** | Winner announcement broadcast | PASS | PASS | **PASS** | `useAuctionSocket.test.ts` maps `'sold'`->`'payment_pending'` & invalidates query | Fixed `onAuctionEnded` cache bug + added `cancelled`/`closing` UI states |
| **FR-D6** | Live viewer count tracking | PASS | PASS | **PASS** | Live multi-browser viewer counter verified >= 2 | — |
| **FR-D7** | Reconnect & visibilitychange resync shows current state | PASS | PASS | **PASS** | Playwright offline toggle resynced `₹1,200` on reconnect + `online` listener | Added `window` `'online'` reconnect handler & offline UI banner |
| **FR-E1** | Auction closes automatically at `endsAt` even if worker/API restarts | PASS | N/A | **PASS** | `jobs.test.ts` (`T13`) + live BullMQ `close_` jobs | — |
| **FR-E2** | Winner determined once | PASS | N/A | **PASS** | `jobs.test.ts` (`T11`) version-guarded transition | — |
| **FR-E3** | Winner notified with Pay Now | PASS | PASS | **PASS** | `outbox.dispatcher.ts` + `DashboardPage` + `AuctionDetailPage` Pay Now | `onAuctionEnded` query invalidation reveals Pay Now live |
| **FR-E4** | Checkout payment, status transitions via verified webhooks only | PASS | PASS | **PASS** | `payments.test.ts` + mobile Checkout/PaymentSuccess screenshots | Guarded `GET /api/payments/status/:auctionId` with `requireAuth` & stopped polling on 403/404 |
| **FR-E5** | Optional auto-charge using saved card + consent, checkout fallback | PASS | PASS | **PASS** | `payments.test.ts` (`T20`) + `PaymentSettingsPage` verified on mobile | — |
| **FR-E6** | Payment window expiry transitions to `payment_failed`, seller notified | PASS | N/A | **PASS** | `payments.test.ts` (`T21`) | — |
| **FR-E7** | No duplicate payment/winner under webhook retries | PASS | N/A | **PASS** | `payments.test.ts` (`T16`) unique `stripe_events` constraint | — |
| **FR-F1** | Persistent in-app notifications (bell, unread count, mark read) | PASS | PASS | **PASS** | Live `NotificationBell` Playwright + `NotificationsPage` (`/dashboard/notifications`) | Fixed socket `_id` vs REST `id` React `key` warning in `NotificationBell` |
| **FR-F2** | Email for outbid, won, payment received/failed, watchlist reminder | PASS | N/A | **PASS** | `auth.test.ts` + `notifications-watchlist.test.ts` via Mailpit :8025 | — |
| **FR-F3** | Socket push notifications to online users | PASS | PASS | **PASS** | `realtime.test.ts` + `notificationUtils.test.ts` | Normalized socket `message` -> `body` & `_id` -> `id` |
| **FR-G1** | Anti-sniping (+30s extension in final 10s, capped at 20) | PASS | PASS | **PASS** | `bidding.test.ts` (`T10`) + `useAuctionSocket` extension flash | Fixed cache path so `+30s` updates live countdown without refresh |
| **FR-G2** | Auction analytics charts (seller & public) | PASS | PASS | **PASS** | Live `/api/analytics/seller/overview` (`200`), `SellerOverviewPage` (`/seller`), `360x640-seller.png` | Fixed mobile Recharts Y-axis width (`52px`) & compact ₹ ticks |
| **FR-G3** | Watchlist + reminders (15 min before end, re-delayed on extension) | PASS | PASS | **PASS** | Live watch toggle in Playwright + `notifications-watchlist.test.ts` (`T29`) | — |
| **FR-G4** | Fraud rules + admin review queue | PASS | PASS | **PASS** | Live `/api/admin/fraud-flags` + `fraud-analytics.test.ts` (`T28`) | Moved seeded open blocking flags to `buyers[37..39]` so `buyer1..buyer10` remain usable for demos |
| **FR-G5** | Reviews/ratings after completed payment, seller reputation badge | PASS | PASS | **PASS** | Live `/api/users/:id/reviews` (avg 4.8 across 5 reviews) + `/users/:id` page | Linked seller cards to `/users/:id` |

---

## 3. Mandatory Test Scenarios Matrix (TESTING.md T1–T30)

| ID | Feature | Desktop | Mobile | Status | Evidence | Fix notes |
|---|---|---:|---:|:---:|---|---|
| **T1** | 2 users bid simultaneously (₹90k & ₹95k) | N/A | N/A | **PASS** | `tests/concurrency/bidding.test.ts` (20/20 loop PASS) | — |
| **T2** | 50 parallel bids with random amounts | N/A | N/A | **PASS** | `tests/concurrency/bidding.test.ts` (~320–542ms local rs0, 20/20 loop PASS) | — |
| **T3** | Bid below current/minimum rejected (409 `BID_TOO_LOW`) | PASS | PASS | **PASS** | `bidding.test.ts` + live `T3-LIVE` (`409`, `minNext: 100000`) | — |
| **T4** | Bid below increment rejected (409 `BID_TOO_LOW`) | PASS | PASS | **PASS** | `bidding.test.ts` + live `T4-LIVE` (`409 BID_TOO_LOW`) | — |
| **T5** | Bid after `endsAt` (DB clock `$$NOW`) rejected (409 `AUCTION_ENDED`) | PASS | PASS | **PASS** | `bidding.test.ts` (`T5`) | — |
| **T6** | Bid before `startsAt` rejected (409 `AUCTION_NOT_STARTED`) | PASS | PASS | **PASS** | `bidding.test.ts` + live `T6-LIVE` (`409 AUCTION_NOT_STARTED`) | — |
| **T7** | Seller bids on own auction rejected (403 `SELLER_CANNOT_BID`) | PASS | PASS | **PASS** | `bidding.test.ts` + live `T7-LIVE` (`403 SELLER_CANNOT_BID`) | — |
| **T8** | Highest bidder re-bids rejected (409 `ALREADY_HIGHEST_BIDDER`) | PASS | PASS | **PASS** | `bidding.test.ts` + live `T8-LIVE` (`409 ALREADY_HIGHEST_BIDDER`) | — |
| **T9** | Same `idempotencyKey` sent 5× concurrently creates 1 bid row | N/A | N/A | **PASS** | `bidding.test.ts` (`T9`) + live `T9-LIVE` (`replayed: true`) | — |
| **T10** | Bid in last 10s extends `endsAt` +30s, max 20 extensions | PASS | PASS | **PASS** | `bidding.test.ts` (`T10`) + `useAuctionSocket.test.ts` | Fixed `onAuctionExtended` cache update |
| **T11** | Close job runs twice concurrently (1 winner, 1 payment) | N/A | N/A | **PASS** | `tests/integration/jobs.test.ts` (`T11`) | — |
| **T12** | Close job fires before extended `endsAt` re-delays cleanly | N/A | N/A | **PASS** | `tests/integration/jobs.test.ts` (`T12`) | — |
| **T13** | Kill worker before `endsAt`, restart after -> reconciler closes | N/A | N/A | **PASS** | `tests/integration/jobs.test.ts` (`T13`, 433ms) | — |
| **T14** | Reserve not met -> `unsold`, no payment row | PASS | PASS | **PASS** | `tests/integration/jobs.test.ts` (`T14`) | — |
| **T15** | No bids -> `unsold` | PASS | PASS | **PASS** | `tests/integration/jobs.test.ts` (`T15`) | — |
| **T16** | Duplicate Stripe webhook replay -> idempotent no-op | N/A | N/A | **PASS** | `tests/integration/payments.test.ts` (`T16`) | — |
| **T17** | Webhook with bad signature -> 400, no DB change | N/A | N/A | **PASS** | `payments.test.ts` (`T17`) + live `T17-LIVE` (`400`) | — |
| **T18** | Out-of-order `payment_failed` after `succeeded` stays `succeeded` | N/A | N/A | **PASS** | `tests/integration/payments.test.ts` (`T18`) | — |
| **T19** | Webhook amount mismatch rejected with security log | N/A | N/A | **PASS** | `tests/integration/payments.test.ts` (`T19`) | — |
| **T20** | Auto-charge needs authentication -> fallback notification + checkout link | PASS | PASS | **PASS** | `tests/integration/payments.test.ts` (`T20`) | — |
| **T21** | Payment window expires -> payment `expired`, auction `payment_failed` | PASS | PASS | **PASS** | `tests/integration/payments.test.ts` (`T21`) | — |
| **T22** | Socket: two clients in room receive `bid-updated` | PASS | PASS | **PASS** | `realtime.test.ts` + live 4-browser test (`65ms`) | — |
| **T23** | Socket: previous leader receives `outbid-notification`, others don't | PASS | PASS | **PASS** | `realtime.test.ts` + live Playwright P1/P3/P4 verification | — |
| **T24** | Disconnect during bidding, reconnect -> snapshot syncs | PASS | PASS | **PASS** | `realtime.test.ts` + live Playwright offline/online resync (`FR-D7`) | — |
| **T25** | Worker-emitted event reaches API sockets via Redis emitter | N/A | N/A | **PASS** | `tests/integration/realtime.test.ts` (`T25`) | — |
| **T26** | IDOR: user B reads user A's payment -> 403/401 | N/A | N/A | **PASS** | `auth.test.ts` + `payments.test.ts` + live `T26-PAYMENT-STATUS` | **FIXED**: Added `requireAuth` + winner/seller/admin ownership check to `GET /api/payments/status/:auctionId` |
| **T27** | Refresh token reuse revokes token family | N/A | N/A | **PASS** | `auth.test.ts` + live `T27-LIVE` (`401`) | — |
| **T28** | Fraud rule: seller-linked bidder creates flag (score >= 60) | PASS | PASS | **PASS** | `tests/integration/fraud-analytics.test.ts` (`T28`) | — |
| **T29** | Watch reminder after anti-sniping extension re-delayed | N/A | N/A | **PASS** | `tests/integration/notifications-watchlist.test.ts` (`T29`) | — |
| **T30** | Non-admin hits admin route -> 403 | PASS | PASS | **PASS** | `security.test.ts` + `auth.test.ts` + live `T30-LIVE` (`403`) | — |

---

## 4. Functional & Security Bugs Found & Fixed (Step 2)

1. **IDOR Vulnerability on `GET /api/payments/status/:auctionId` (`T26`)**:
   - *Root Cause*: `payment.routes.ts` mounted `/status/:auctionId` without `requireAuth`, and `PaymentService.getPaymentStatus` returned amount & status to any caller.
   - *Fix*: Added `requireAuth` middleware and enforced winner/seller/admin check in `PaymentService.getPaymentStatus` + regression test in `payments.test.ts`.
2. **Oversized Payload Error Handler (`SEC-PAYLOAD`)**:
   - *Root Cause*: Express body-parser's `entity.too.large` (`status: 413`) fell through `errorHandler` and returned `HTTP 500`.
   - *Fix*: Added `413 PAYLOAD_TOO_LARGE` handling in `server/src/middleware/error.ts` + regression test in `security.test.ts`.
3. **Unverified Seller Auction Creation / Image Upload (`FR-A3`)**:
   - *Root Cause*: `POST /api/auctions` and `POST /api/uploads/images` lacked `requireVerified`.
   - *Fix*: Added `requireVerified` middleware to both routes + regression test in `auction.test.ts`.
4. **Socket Cache Root Mutation & Unhandled Statuses (`FR-D4` / `FR-D5`)**:
   - *Root Cause*: `onAuctionExtended` & `onAuctionEnded` in `useAuctionSocket.ts` updated the root of `['auction', id]` instead of `old.auction`, `'auction-ending'` wasn't handled, and `AuctionDetailPage.tsx` didn't render `scheduled` / `cancelled` / `'sold'` / `closing` states properly.
   - *Fix*: Extracted and tested `applyAuctionExtendedToCache` & `applyAuctionEndedToCache` (`useAuctionSocket.test.ts`), added `'auction-ending'` & `window` `'online'` listeners, and updated `AuctionDetailPage.tsx` status rendering.
5. **NotificationBell React Key Warning & Broken Mark-Read (`UI-CONSOLE`)**:
   - *Root Cause*: Socket push notifications emit `_id` and `message`, whereas `NotificationBell.tsx` read `id` and `body`.
   - *Fix*: Added `normalizeNotification` (`notificationUtils.ts` + unit tests) and eliminated the React warning.
6. **Anonymous 401 Console Errors on Boot (`/api/auth/refresh`)**:
   - *Root Cause*: `AppRouter` blindly posted `/api/auth/refresh` on boot even when signed out, logging `401` console errors on public routes.
   - *Fix*: Added non-sensitive `nilami_session=1` hint cookie alongside the httpOnly `rt` cookie in `auth.controller.ts` and checked it in `router.tsx`.
7. **Seed Fraud Block on `buyer1..buyer3` (`SEED-FRAUD`)**:
   - *Root Cause*: `seed.ts` placed `score >= 70` open fraud flags on `buyers[0..2]`, blocking `buyer1@nilami.local`–`buyer3@nilami.local` from live demo bidding.
   - *Fix*: Reassigned demo fraud queue flags to `buyers[37..39]`.
8. **Missing Frontend Routes (`/seller`, `/dashboard/notifications`, `/users/:id`)**:
   - *Fix*: Implemented lazy-loaded `SellerOverviewPage.tsx`, `NotificationsPage.tsx`, and `SellerProfilePage.tsx`.

---

## 5. Measured Performance & Reliability Metrics

- **Multi-Browser Real-Time Convergence (Playwright 4 contexts)**: **41ms – 65ms** (target < 200ms)
- **Concurrency Suite Stability (`tests/concurrency/bidding.test.ts`)**: **20 / 20 runs PASS** (10 tests/run, 0 flakiness)
- **Local Single-Lot 50 Concurrent Bids (`T2` on local Mongo rs0)**: **320ms – 542ms** total execution
- **Cloud MongoDB Atlas Single-Lot 25 Concurrent HTTP Bids (`benchmark.mjs`)**: **29.4 req/s**, **p95 latency 686ms** (includes remote WAN round-trip to Atlas cluster)
- **Reconciler Recovery (`T13`)**: **433ms** in Vitest integration check (30s periodic interval + immediate boot run in live worker)
- **Mobile Lighthouse Audits (`--form-factor=mobile`, Vite dev server)**:
  - Home (`/`): Accessibility **100 / 100**, Performance **45 / 100** (dev server unbundled ESM)
  - Browse (`/auctions`): Accessibility **98 / 100**, Performance **65 / 100**
  - Auction Detail (`/auctions/:id`): Accessibility **94 / 100**, Performance **40 / 100**

---

## 6. Known Limitations

1. **RBI E-Mandate Rules for Off-Session Card Charges**: Under Reserve Bank of India (RBI) regulations, unattended off-session charges on domestic cards require Additional Factor of Authentication (3DS/OTP) above ₹15,000 or per issuer rules. Nilami handles `authentication_required` / failures by persisting `PAYMENT_FAILED` and sending the winner an authenticated checkout link (`T20`).
2. **External `stripe` CLI Availability**: The `stripe` CLI binary (`npm run stripe:listen`) is not installed globally on this macOS host and `.env` uses Razorpay as active `PAYMENT_PROVIDER`; Stripe webhook signature verification, idempotent deduplication, amount checks, and out-of-order protection were verified using signed `stripe.webhooks.generateTestHeaderString` payloads in Vitest and live `POST /api/payments/webhook` checks.
3. **Production vs Dev Server Lighthouse Performance**: Lighthouse scores above were recorded against `npm run dev` (unminified Vite dev server modules); production bundle builds cleanly (`npm run build -w client`) with route-level code splitting.
