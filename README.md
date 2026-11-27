# Nilami — Real-Time Live Auction Platform

Nilami is an eBay-style live auction marketplace built with **strict server authority**, **atomic transactional bidding**, **sub-200ms Socket.IO synchronization**, **crash-proof BullMQ settlement**, and **verified Razorpay / Stripe escrow payments**.

**Core Stack:** React 19 · Vite · TypeScript (`strict: true`) · Tailwind CSS · TanStack Query · Node.js + Express 5 · MongoDB (Replica Set / Atlas) · Redis + BullMQ · Socket.IO · Razorpay & Stripe · AWS S3 · Gmail SMTP / Mailpit

---

## Table of Contents

- [Screenshots Showcase](#screenshots-showcase)
- [Key Capabilities](#key-capabilities)
- [Architecture & Services](#architecture--services)
- [Quick Start (macOS Native — No Docker)](#quick-start-macos-native--no-docker)
- [Environment Configuration](#environment-configuration)
- [Scripts & Commands](#scripts--commands)
- [Payments & India RBI Guidelines](#payments--india-rbi-guidelines)
- [Testing & Quality Verification](#testing--quality-verification)
- [Demo Walkthrough](#demo-walkthrough)
- [Documentation Map](#documentation-map)

---

## Screenshots Showcase

Designed in the **Nilami Light Palette** (`#5D866C` heritage green, `#C2A68C` antique tan, `#E6D8C3` warm sand, `#F5F5F0` ivory) with WCAG AA contrast and full responsiveness from `360px` mobile screens to desktop.

### Desktop Experience

| Marketplace Home | Browse & Faceted Search |
| :---: | :---: |
| ![Nilami Desktop Home](docs/screenshots/desktop-home.png) | ![Nilami Desktop Browse](docs/screenshots/desktop-browse.png) |
| **Live Bidding Room (Highest Bidder View)** | **Buyer & Seller Dashboard** |
| ![Nilami Desktop Auction Room](docs/screenshots/desktop-auction.png) | ![Nilami Desktop Dashboard](docs/screenshots/desktop-dashboard.png) |

| Admin Security & Explainable Fraud Queue |
| :---: |
| ![Nilami Admin Fraud Console](docs/screenshots/desktop-admin.png) |

### Mobile Experience (iPhone / Android Responsive)

| Mobile Home & Bottom Nav | Slide-Up Filter Sheet | Slide-Up Bid Sheet | Seller Analytics Console |
| :---: | :---: | :---: | :---: |
| ![Mobile Home](docs/screenshots/iphone14-home.png) | ![Mobile Filter Sheet](docs/screenshots/iphone14-browse-filters.png) | ![Mobile Bid Sheet](docs/screenshots/iphone14-auction-bidsheet.png) | ![Mobile Seller Analytics](docs/screenshots/iphone14-seller.png) |

---

## Key Capabilities

| Area | Highlights |
|---|---|
| **Accounts & Auth** | Email/password registration (`bcrypt`), 15-min JWT access tokens, rotating refresh tokens in `httpOnly` cookies with reuse detection, email verification (`requireVerified` for selling/bidding), password reset, role guards (`buyer`, `seller`, `admin`), and suspension checks. |
| **Auctions & Media** | Create/edit/cancel listings before first bid, scheduled starts, hidden reserve prices (never exposed in API payloads), up to 6 images with AWS S3 / Cloudinary / local Sharp WebP processing, full-text search, category/price/status filters, and pagination. |
| **Atomic Bidding Engine** | Single conditional MongoDB transaction update (`$$NOW` server clock — never client or app-server `Date.now()`), integer paise accounting (`₹100` = `10000` paise), minimum increments, idempotency keys, seller self-bid prevention, and anti-sniping (`+30s` extension inside final `10s`, capped at 20 extensions). |
| **Real-Time Rooms** | Socket.IO lot rooms (`41ms–65ms` convergence measured), private per-user outbid notifications, live viewer counter, Redis emitter bridge from background worker, and `online` / `visibilitychange` snapshot resync. |
| **Crash-Proof Closure** | BullMQ delayed `close_<auctionId>` jobs paired with a 30-second periodic reconciliation sweep + reliable transactional Outbox dispatcher so expired lots still settle even after worker crashes. |
| **Payments** | Dual-gateway Razorpay (Orders + Standard Checkout modal, Payment Links, signed webhooks) and Stripe (Checkout Sessions + signed webhooks), plus `mock` mode for offline demos. Strict idempotent settlement via `stripe_events` deduplication. |
| **Analytics & Trust** | Seller revenue & sell-through Recharts dashboards, watchlist reminders (re-delayed when anti-sniping extends `endsAt`), explainable fraud rule engine (`SELLER_LINKED_BIDDER`, `BID_BURST`, `PING_PONG`, `SHILL_PATTERN`), admin review queue, audit logs, and post-purchase seller ratings. |

---

## Architecture & Services

Nilami runs **without Docker** as native processes on macOS (or connected cloud MongoDB Atlas / S3 / Gmail SMTP):

| Service | Port | Purpose |
|---|---|---|
| **API + Socket.IO Server** (`server/src/index.ts`) | `4000` | Express 5 REST API, auth, bidding transactions, Socket.IO rooms |
| **BullMQ Background Worker** (`server/src/worker.ts`) | — | Delayed auction closure, reconciler sweep, reminders, outbox mailer, `@socket.io/redis-emitter` |
| **Web Client** (`client/`) | `5173` | React 19 + Vite SPA (mobile bottom nav, swipeable gallery, slide-up sheets) |
| **MongoDB Replica Set (`rs0`)** | `27018` | Local rs0 or MongoDB Atlas (`MONGODB_URI`) supporting multi-document ACID transactions |
| **Redis** | `6380` | BullMQ job queues and Socket.IO Redis adapter/emitter |
| **Mailpit (Local SMTP / UI)** | `1025` / `8025` | Local dev email inbox (or Gmail SMTP in production/dev) |

> **Port Safety Rule:** Ports `5000` and `7000` are strictly forbidden (reserved for macOS AirPlay Receiver / ControlCenter). `server/src/config/env.ts` refuses to boot on `PORT=5000` or `PORT=7000`.

---

## Quick Start (macOS Native — No Docker)

### 1. Install Native Infrastructure

```bash
brew install mongodb-community mongosh redis mailpit
```

### 2. Configure Environment & Dependencies

```bash
npm install
cp .env.example .env
# Edit root `.env` with your MongoDB URI (local rs0 or Atlas), Razorpay/Stripe keys, AWS S3, and SMTP settings
```

### 3. Start Databases, Seed Data, and Run Dev Servers

```bash
npm run infra:up            # Starts local mongod (rs0 :27018), redis (:6380), mailpit (:1025/:8025)
npm run seed -- --reset     # Seeds 85 auctions, 458 bids, demo buyers, sellers & admin
npm run seed:verify         # Verifies DB invariants
npm run dev                 # Runs API (:4000), BullMQ worker, and Vite client (:5173) concurrently
```

Open **`http://localhost:5173`** in your browser. Local dev emails (when using Mailpit) appear at **`http://localhost:8025`**.

### Default Demo Accounts (`Password123!`)

| Role | Email | Password | Notes |
|---|---|---|---|
| **Buyer** | `buyer1@nilami.local` (through `buyer10@nilami.local`) | `Password123!` | Verified buyers ready for bidding & checkout |
| **Seller** | `seller1@nilami.local` | `Password123!` | Active consignment listings & revenue charts |
| **Admin** | `admin@nilami.local` | `Password123!` | Access to `/admin` fraud queue & audit logs |

---

## Environment Configuration

Root environment template: [`.env.example`](.env.example)

- **Database**: Supports local replica set (`mongodb://127.0.0.1:27018/nilami?replicaSet=rs0`) or **MongoDB Atlas** (`mongodb+srv://...`).
- **Storage (`STORAGE_DRIVER`)**: `s3` (AWS S3 bucket + Sharp WebP optimization), `cloudinary`, or `local` (`/uploads`).
- **Email**: Mailpit (`127.0.0.1:1025`) or Gmail SMTP (`SMTP_SERVICE=gmail`, `SMTP_USER`, `SMTP_PASS`).
- **Payments (`PAYMENT_PROVIDER`)**:
  - `razorpay` — uses `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` to create Razorpay Orders and launch Standard Checkout (`checkout.js` modal), with Payment Links and non-production sandbox confirmation fallback.
  - `stripe` — uses `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`.
  - `mock` — offline demo confirmation flow.

---

## Scripts & Commands

| Command | Description |
|---|---|
| `npm run infra:up` | Start local Homebrew `mongod` (`:27018`), `redis-server` (`:6380`), and `mailpit` (`:1025/:8025`) |
| `npm run infra:down` | Stop local infrastructure processes |
| `npm run dev` | Run Express API (`:4000`), BullMQ worker, and Vite client (`:5173`) together |
| `npm run check` | Run TypeScript `typecheck`, ESLint `lint`, and full server + client Vitest suites |
| `npm test` | Run Vitest suites in `server/` and `client/` |
| `npm run seed -- --reset` | Reset and seed catalog, bids, users, reviews, watchlist, and fraud flags |
| `npm run seed:verify` | Verify 10/10 database consistency invariants |
| `npm run seed:bots` | Spawn simulated bidder activity |
| `npm run stripe:listen` | Forward Stripe test webhooks to `localhost:4000/api/payments/webhook` |

---

## Payments & India RBI Guidelines

- **Integer Paise Accounting**: Every price, bid, increment, reserve, and payment amount is stored and transmitted in integer paise (`₹80,000` = `8000000`). Only UI boundaries convert to formatted rupees via [`client/src/lib/money.ts`](client/src/lib/money.ts).
- **Server-Side Payment Authority**: Payment completion is recorded strictly from verified server callbacks — cryptographic Razorpay HMAC-SHA256 verification (`verifyRazorpayCallback` / `handleRazorpayWebhook`) or verified Stripe webhooks (`stripe_events` idempotency guard), never unverified redirect params.
- **RBI E-Mandate Compliance**: Because Reserve Bank of India (RBI) regulations restrict unattended off-session charges above ₹15,000 without OTP/3DS, any payment requiring customer authentication transitions gracefully to on-session Razorpay / 3-D Secure Checkout with immediate `PAYMENT_DUE` notifications.

---

## Testing & Quality Verification

Run the full verification gate:

```bash
npm run check
```

Latest verified results (see [docs/QA_REPORT.md](docs/QA_REPORT.md) for the complete `FR-A1`–`FR-G5` & `T1`–`T30` audit matrix):
- **Unit, Integration & Concurrency**: `73/73` server tests (`12` suites including 50-parallel-bid concurrency tests & 20× stability loop) + `20/20` client tests passing.
- **Responsive Mobile & Browser Matrix**: `0` horizontal overflow and `0` console errors verified across `360px`, `390px`, `430px`, `768px`, `1024px`, and `1280px` viewports (`360x640`, iPhone 14, Pixel 7, iPad Mini).
- **Mobile Lighthouse Accessibility**: Home **100/100**, Browse **98/100**, Auction Detail **94/100**.

---

## Demo Walkthrough

1. **Multi-Window Real-Time Bidding**: Open `http://localhost:5173` in two browser contexts (`buyer1@nilami.local` and `buyer2@nilami.local`) plus an incognito spectator on the same active lot. Place bids and watch live price updates, bid history, and private outbid alerts arrive in `< 100ms`.
2. **Anti-Sniping Extension**: Place a bid in the final 10 seconds of a lot to trigger the `+30s` deadline extension broadcast across all connected browsers.
3. **Crash-Proof Closure**: Stop the worker (`pkill -f "worker.ts"`), let an auction expire, and restart it (`npm run dev:worker -w server`) — the reconciliation worker automatically claims the expired auction, generates the winner's `Payment` order, and dispatches `WON` notifications.
4. **Checkout & Payment Settlement**: Once a lot closes, click **Proceed to Pay Now** on the auction page or under **Dashboard → My Wins** to complete Razorpay Checkout (`PAYMENT_PROVIDER=razorpay`).
5. **Admin Fraud Queue**: Sign in as `admin@nilami.local` and visit `/admin` to inspect explainable risk detections (`SELLER_LINKED_BIDDER`, `BID_BURST`, `SHILL_PATTERN`) and audit logs.

---

## Documentation Map

| Document | Topic |
|---|---|
| [`AGENTS.md`](AGENTS.md) | Engineering rules, hard constraints, and architectural invariants |
| [`docs/QA_REPORT.md`](docs/QA_REPORT.md) | Full Desktop & Mobile QA verification matrix (`FR-A1`–`FR-G5`, `T1`–`T30`) |
| [`docs/PRD.md`](docs/PRD.md) | Product requirements, user stories, and acceptance rules |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Processes, failure modes, and distributed design decisions |
| [`docs/DATABASE.md`](docs/DATABASE.md) | Mongoose schemas, indexes, and relational invariants |
| [`docs/BIDDING_ENGINE.md`](docs/BIDDING_ENGINE.md) | Conditional atomic bid updates and anti-sniping algorithm |
| [`docs/BACKGROUND_JOBS.md`](docs/BACKGROUND_JOBS.md) | BullMQ queues, delayed close jobs, reconciler, and outbox pattern |
| [`docs/REALTIME.md`](docs/REALTIME.md) | Socket.IO rooms, clock sync, and reconnection handling |
| [`docs/PAYMENTS.md`](docs/PAYMENTS.md) | Payment flows, webhook idempotency, and RBI e-mandate handling |
| [`docs/API.md`](docs/API.md) | REST endpoints and Socket.IO event contract |
| [`docs/FRONTEND.md`](docs/FRONTEND.md) | Pages, routes, mobile gestures, and state management |
| [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) | Nilami palette tokens, typography, and WCAG AA contrast ratios |
| [`docs/LOCAL_SETUP.md`](docs/LOCAL_SETUP.md) | Native Homebrew setup, port table, and troubleshooting |
| [`docs/TESTING.md`](docs/TESTING.md) | Test scenarios (`T1`–`T30`), concurrency benchmarks, and mobile QA gates |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Production deployment guide (Vercel / Render / MongoDB Atlas / Redis Cloud) |
| [`docs/SECURITY.md`](docs/SECURITY.md) | Threat model, IDOR protections, rate limiting, and fraud controls |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | Phase-by-phase build roadmap |
