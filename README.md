<div align="center">

# 🏠 Rentive — Rental Management Platform

**A modern, full-stack rental business management platform built for small and medium rental operators.**

Manage your assets, bookings, customers, and business analytics — all from one beautiful, mobile-first dashboard.

[![Built with React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Supabase](https://img.shields.io/badge/Supabase-Database%20%26%20Auth-3FCF8E?logo=supabase&logoColor=white)](https://supabase.com)
[![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)](https://expressjs.com)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vitejs.dev)
[![PWA Ready](https://img.shields.io/badge/PWA-Installable-5A0FC8?logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)

</div>

---

## 📖 Overview

Rentive is a production-ready rental management platform designed for businesses that rent out physical assets — electronics, equipment, vehicles, event supplies, and more. It provides a complete workflow from onboarding to analytics, with real-time data powered by Supabase and a dedicated Express.js backend.

The app is built as a **monorepo** with a React frontend and a Node.js/Express backend, sharing a single Supabase project for authentication and database.

---

## ✨ Features

### Core Business Features
| Feature | Description |
|---|---|
| **Dashboard** | Real-time overview with revenue cards (Today/Week/Month/Year), today's agenda (pickups, returns), quick actions, and live QR camera scanner |
| **Inventory Management** | Full CRUD for rental assets with Supabase Storage uploads, CSV bulk import, printable QR labels, daily rates, replacement values, and status tracking |
| **Booking System** | End-to-end 4-step booking lifecycle with server-side authoritative pricing, atomic transactions, conflict checks, same-day early handover confirmation, **Extend Booking**, **Return Flow**, **Payments & Deposit Ledger** (with reversals & approved cancelled-booking policy), and shareable live invoice links (`/i/:token`) |
| **Customer CRM & KYC** | Dedicated `/customers` directory & detail views with contact actions, tier classification, rental history, and private `customer-documents` KYC storage (5-minute signed URLs, tenant path checks, audit-logged view/delete) |
| **Maintenance Queue** | Dedicated `/maintenance` fleet service queue with KPI summary, overdue tracking, repair spend, and one-tap completion |
| **Analytics** | YTD revenue, month-over-month growth, revenue by payment method, top-earning assets, and category utilization insights |
| **Calendar View** | Visual calendar with booking events (handovers & returns) rendered from real data |
| **Categories** | Organize assets into categories with live asset counts |
| **Notifications** | Persistent notification center backed by a database table with unread counts & daily reminder job endpoint (manual `wa.me` links for WhatsApp updates; automated WhatsApp API is not live) |
| **Public Site & SEO** | Product landing page (`/`), About (`/about`), Contact (`/contact`), Privacy (`/privacy`), Terms (`/terms`), custom 404, and tokenized public invoices (`/i/:token`) |

### Platform Features
| Feature | Description |
|---|---|
| **Authentication** | Email/password & OAuth signup/login via Supabase Auth (client SDK) with JWT-verified Express API protection, password change, and account deletion (including `customer-documents` cleanup) |
| **Onboarding Wizard** | Guided first-time setup to configure business name, type, and preferences |
| **Billing, Tax & Subscriptions** | GST-ready invoices (integer-paise CGST/SGST/IGST split, snapshotted `place_of_supply`, optional SAC code, server-side GSTIN validation, shop-only footer) and Razorpay subscription billing with raw-body HMAC webhook verification, idempotency, receipt persistence, and backend-confirmed activation polling |
| **Data Export & Audit Logs** | Tenant-scoped workspace export (`GET /api/auth/export?format=json\|csv`) with formula-injection neutralization and service-role-only `audit_logs` (`workspace_export`, `document_view`, `document_delete`, `account_delete`) |
| **Read-Only Demo** | Server-signed HMAC-SHA256 `rnt_demo.*` tokens (1-hour TTL), banned GoTrue demo user, default-deny `403` write guard, and **Try Live Demo** CTA on the landing page |
| **Hybrid Pagination & Prefetch** | Composite-indexed server pagination (`LoadMoreFooter` on mobile, `PaginationBar` on desktop) plus idle/intent route prefetching |
| **PWA Support** | Installable Progressive Web App with offline status banner and custom install prompt |
| **Mobile-First UI** | Responsive design with floating mobile dock, desktop sidebar, light/dark themes, and touch-optimized interactions |
| **PDF & Live Invoices** | One-page A4 PDF invoices (`html2pdf.js`) plus print-ready tokenized web invoices (`/i/:token`) |

---

## 🛠 Tech Stack

### Frontend
| Technology | Purpose |
|---|---|
| **React 19** | UI framework with latest concurrent features |
| **TypeScript 5.8** | Type-safe development |
| **Vite 6** | Lightning-fast build tool and dev server |
| **Tailwind CSS 4** | Utility-first styling |
| **React Router DOM 7** | Client-side routing |
| **TanStack React Query 5** | Server state management, caching, and data fetching |
| **Zustand 5** | Lightweight global client state |
| **React Hook Form + Zod** | Form management with schema validation |
| **Motion** | Smooth animations and transitions |
| **Lucide React** | Modern icon library |
| **Axios** | HTTP client for backend API calls |
| **html2pdf.js** | Client-side PDF invoice generation |
| **Supabase JS** | Auth session management and direct DB access where needed |
| **vite-plugin-pwa** | Service worker generation for PWA support |

### Backend
| Technology | Purpose |
|---|---|
| **Node.js + Express 5** | RESTful API server |
| **TypeScript 7** | Type-safe backend |
| **Supabase Admin Client** | Database operations with service role key (bypasses RLS) |
| `helmet` + `express-rate-limit` | Security headers and API / public-route rate limiting |
| `JWT / Demo Middleware` | Validates Supabase JWTs or HMAC-SHA256 `rnt_demo.*` read-only tokens |
| **CORS** | Cross-origin request handling |
| **Dotenv** | Environment variable management |
| **Nodemon + tsx** | Hot-reload development server |

### Database & Infrastructure
| Technology | Purpose |
|---|---|
| **Supabase (PostgreSQL)** | Hosted relational database with Row Level Security |
| **Supabase Auth** | User authentication and session management |

---

## 🗄 Database Schema

| Table | Description |
|---|---|
| `profiles` | Tenant profiles, business logo, GST/tax/invoice settings (`business_state`, `sac_code`, `business_email`), demo flags (`is_demo`, `demo_last_reset_at`), currency, timezone, preferences |
| `categories` | Asset categories (name, image) |
| `assets` | Rental items (name, SKU, daily rate, health score, status, image) |
| `customers` | Customer records (name, email, phone, tier, DOB, address, notes, KYC status) |
| `customer_documents` | Private ID proofs and KYC documents per customer (5-minute signed URL access) |
| `bookings` | Booking records (dates, status, server-computed amounts, tax snapshot, `place_of_supply`, share token) |
| `booking_assets` | Junction table linking bookings to assets |
| `payments` | Immutable payment & deposit ledger (`rent_charge`, `extension_charge`, `late_fee`, `damage_fee`, `manual_charge`, `rent_credit`, `advance`, `balance`, `rent_payment`, `advance_refund`, `deposit_hold`, `deposit_applied`, `deposit_refund`) |
| `maintenance_logs` | Fleet maintenance tickets & repair history per asset |
| `notifications` | User notifications (title, message, type, read status) |
| `subscriptions` | Tenant plan, 14-day trial tracking, period start/end, receipt reference, payment amount/currency, and Razorpay metadata |
| `billing_webhook_events` | Service-role-only Razorpay webhook deduplication/idempotency log (RLS enabled, zero client policies) |
| `audit_logs` | Service-role-only audit trail for `workspace_export`, `document_view`, `document_delete`, `account_delete` (RLS enabled, zero client policies) |
| `waitlist_leads` | Mobile app launch waitlist emails from landing page modals |
| `contact_inquiries` | Contact page form submissions persisted from public site |

All tables in `public` enforce **Row Level Security (RLS)** — tenant isolation is enforced via `tenant_id` / `auth.uid()`, and internal tables (`billing_webhook_events`, `audit_logs`) have zero `anon`/`authenticated` policies.

---

## 🔌 API Endpoints

> **Authentication:** Signup, login, OAuth, and password reset run directly through the **Supabase Auth** client SDK. The Express API verifies the resulting Supabase JWT via `Authorization: Bearer <token>`.

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Health check |
| `POST` | `/api/public/demo/session` | Public (rate-limited) | Mint 1-hour read-only `rnt_demo.*` session token (lazy 6h reset) |
| `POST` | `/api/public/waitlist` | Public (rate-limited) | Save mobile app waitlist signup |
| `POST` | `/api/public/contact` | Public (rate-limited) | Persist contact inquiry & send Resend email alert |
| `GET` | `/api/public/invoices/:token` | Public (rate-limited) | Read-only tokenized public invoice payload (business fields only) |
| `POST` | `/api/billing/webhook` | Razorpay HMAC (raw body) | Idempotent subscription webhook (`payment.captured`, `payment.failed`, `order.paid`, `refund.processed`) |
| `POST` | `/api/demo/reset` | `x-cron-secret` | Idempotent manual reset of the demo workspace |
| `POST` | `/api/reminders/run` | `x-cron-secret` | Daily pickup/overdue reminder job |
| `GET` / `PUT` / `DELETE` | `/api/auth/me`, `/api/auth/profile`, `/api/auth/account` | Bearer JWT | Current user, profile/GST update, account deletion (+ storage cleanup) |
| `GET` | `/api/auth/export?format=json\|csv` | Bearer JWT (non-demo) | Audit-logged tenant workspace export (`assets`, `customers`, `bookings`, `payments`, `invoices` metadata) |
| `GET` / `POST` | `/api/billing/subscription`, `/checkout`, `/verify` | Bearer JWT | Subscription status & Razorpay checkout/confirmation |
| `GET` / `POST` / `PUT` / `DELETE` | `/api/assets`, `/api/assets/:id`, `/api/assets/:id/deletion-check` | Bearer JWT | Asset CRUD & deletion-safety check (supports opt-in `?page=&limit=`) |
| `GET` / `POST` / `PUT` / `DELETE` | `/api/categories`, `/api/categories/:id` | Bearer JWT | Category CRUD with asset counts |
| `GET` / `POST` / `PUT` / `DELETE` | `/api/bookings`, `/api/bookings/:id` | Bearer JWT | Booking CRUD with authoritative pricing, `place_of_supply` snapshot & atomic RPCs |
| `POST` | `/api/bookings/:id/share-token` | Bearer JWT | Generate/fetch public invoice share token |
| `POST` | `/api/bookings/:id/extend` | Bearer JWT | Extend return date with conflict check & price recalc |
| `POST` | `/api/bookings/:id/return` | Bearer JWT | Process booking return, timestamps & settlement |
| `GET` / `POST` / `DELETE` | `/api/bookings/:id/payments`, `/:paymentId/reverse` | Bearer JWT | Payments & deposit ledger CRUD + entry reversal |
| `GET` / `POST` / `PUT` / `DELETE` | `/api/customers`, `/api/customers/:id` | Bearer JWT | Customer CRUD (supports opt-in `?page=&limit=`) |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/customers/:id/documents` | Bearer JWT | Private KYC documents (5-min signed URLs, path guard, audit-logged) |
| `GET` | `/api/analytics`, `/api/analytics/dashboard` | Bearer JWT | Analytics report (`?timeframe=7d\|30d\|ytd`) & dashboard metrics |
| `GET` / `POST` / `PUT` / `DELETE` | `/api/maintenance`, `/api/maintenance/summary` | Bearer JWT | Tenant-wide or per-asset maintenance queue & KPI summary |
| `GET` / `PUT` | `/api/notifications`, `/unread-count`, `/:id/read` | Bearer JWT | Notifications feed, unread badge count & mark read |

---

## 📁 Project Structure

```
Rentive-Rental-Management/
├── backend/                        # Express.js Backend (API Server)
│   ├── src/
│   │   ├── controllers/            # Route handlers (auth, billing, bookings, demo, public, etc.)
│   │   ├── middlewares/
│   │   │   ├── auth.middleware.ts          # Supabase JWT & demo token auth
│   │   │   ├── demoReadOnly.middleware.ts  # Default-deny 403 for demo writes
│   │   │   └── error.middleware.ts
│   │   ├── routes/                  # Express route definitions
│   │   ├── scripts/
│   │   │   └── setupDemo.ts         # One-time demo tenant seed script
│   │   ├── services/                # supabase, razorpay, demo, audit, export, booking, email, lateFee, analytics, assetStatus
│   │   ├── utils/                   # gst, format, httpError, pagination, validation
│   │   ├── types/                   # Database type definitions
│   │   └── index.ts                 # Server entry point (Helmet, CORS, rate limit, rawBody)
│   ├── package.json
│   └── tsconfig.json
│
├── src/                             # React Frontend
│   ├── components/
│   │   ├── Analytics.tsx            # Revenue reports & insights
│   │   ├── AssetDetails.tsx         # Single asset view with calendar
│   │   ├── Auth.tsx                 # Login / Signup
│   │   ├── Bookings.tsx             # Booking list & creation wizard
│   │   ├── CalendarView.tsx         # Full calendar with agenda
│   │   ├── Categories.tsx           # Category management
│   │   ├── CustomerDetails.tsx      # Customer profile, KYC docs & history
│   │   ├── Customers.tsx            # Customers CRM directory
│   │   ├── Dashboard.tsx            # Main dashboard
│   │   ├── Inventory.tsx            # Asset grid, filters & CSV import
│   │   ├── Maintenance.tsx          # Global maintenance queue & KPIs
│   │   ├── Notifications.tsx        # Notification center
│   │   ├── Onboarding.tsx           # First-time setup wizard
│   │   ├── Profile.tsx              # Store, billing/GST, security & subscription
│   │   ├── landing/                 # Public landing page & marketing sections
│   │   ├── legal/                   # Privacy Policy & Terms of Service
│   │   ├── pages/                   # About, Contact, Public Invoice (/i/:token), 404
│   │   └── Splash.tsx               # Branded splash screen
│   ├── lib/
│   │   ├── api.ts                   # Axios instance with auth interceptor
│   │   ├── supabase.ts              # Supabase client
│   │   └── utils.ts                 # Utility functions
│   ├── store/
│   │   └── useAppStore.ts           # Zustand global state
│   ├── types/                       # TypeScript interfaces
│   ├── App.tsx                      # Root component with routing
│   ├── main.tsx                     # React entry point
│   └── index.css                    # Global styles
│
├── docs/                            # Operational & technical guides
│   ├── billing-razorpay.md          # Razorpay webhook, idempotency & live checklist
│   ├── gst-invoicing.md             # GST split, place_of_supply, SAC & PDF rules
│   ├── demo-workspace.md            # Read-only demo architecture, seed & reset
│   ├── security-and-exports.md      # Auth, KYC storage, audit logs & JSON/CSV export
│   └── backup-restore-runbook.md    # Database/storage backup & restore runbook
├── supabase/migrations/             # Chronological SQL migrations (RLS, ledger, GST, demo, billing, audit logs)
├── public/                          # Static assets (PWA icons, favicon)
├── index.html                       # HTML entry point
├── vite.config.ts                   # Vite + PWA configuration
├── tsconfig.json                    # TypeScript config
├── package.json                     # Frontend dependencies
└── .env                             # Environment variables
```

---

## 🚀 Setup & Installation

### Prerequisites
- **Node.js** v18 or higher
- **npm** v9 or higher
- A **Supabase** project ([create one for free](https://supabase.com))

### 1. Clone the Repository
```bash
git clone https://github.com/your-username/Rentive-Rental-Management.git
cd Rentive-Rental-Management
```

### 2. Configure Environment Variables

**Frontend** — create `/.env`:
```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_API_URL=http://localhost:3001/api
```

**Backend** — create `/backend/.env` (see `.env.example` for full list including optional Razorpay, Resend & `CRON_SECRET` keys):
```env
PORT=3001
NODE_ENV=development
CORS_ORIGIN=http://localhost:3000,https://rentive-phi.vercel.app
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
# Optional integrations (server-side only — never VITE_*):
# RAZORPAY_KEY_ID=rzp_test_...
# RAZORPAY_KEY_SECRET=...
# RAZORPAY_WEBHOOK_SECRET=...
# RESEND_API_KEY=re_...
# RESEND_FROM_EMAIL=Rentive <noreply@yourdomain.com>
# ADMIN_ALERT_EMAIL=rentive.hub@gmail.com
# CRON_SECRET=replace-with-random-secret
# DEMO_ENABLED=false
# DEMO_TOKEN_SECRET=replace-with-at-least-32-random-bytes
# DEMO_USER_EMAIL=demo@rentive.internal
```

### 3. Install Dependencies
```bash
# Frontend
npm install

# Backend
cd backend && npm install
```

### 4. Run Locally

Open **two terminal windows**:

```bash
# Terminal 1 — Backend (runs on port 3001)
cd backend
npm run dev

# Terminal 2 — Frontend (runs on port 3000)
npm run dev
```

### 5. Build for Production

```bash
# Frontend — outputs to /dist
npm run build

# Backend — outputs to /backend/dist
cd backend
npm run build
npm start
```

---

## 🌐 Deployment Guide

### Frontend → Vercel (Free)

1. Push your repo to GitHub.
2. Go to [vercel.com](https://vercel.com) → **New Project** → Import your GitHub repo.
3. Set the **Root Directory** to `.` (the monorepo root).
4. Set the **Framework Preset** to `Vite`.
5. Add Environment Variables in the Vercel dashboard:
   ```
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   VITE_API_URL=https://your-backend-url.onrender.com/api
   ```
6. Click **Deploy**. Your frontend will be live at `your-project.vercel.app`.

### Backend → Render (Free Tier)

[Render](https://render.com) offers a free tier for web services that is ideal for your Express backend.

1. Push your repo to GitHub (it's already a monorepo).
2. Go to [render.com](https://render.com) → **New** → **Web Service**.
3. Connect your GitHub repo.
4. Configure the service:
   | Setting | Value |
   |---|---|
   | **Name** | `rentive-backend` |
   | **Root Directory** | `backend` |
   | **Runtime** | `Node` |
   | **Build Command** | `npm install && npm run build` |
   | **Start Command** | `npm start` |
5. Add Environment Variables in the Render dashboard:
   ```
   PORT=3001
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_ANON_KEY=your_supabase_anon_key
   SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
   ```
6. Click **Create Web Service**. Your backend will be live at `https://rentive-backend.onrender.com`.

> **⚠️ Important:** After deploying the backend on Render, copy the live URL and update the `VITE_API_URL` environment variable in your Vercel project to point to it (e.g., `https://rentive-backend.onrender.com/api`). Then redeploy the Vercel frontend.

> **💡 Note:** Render's free tier spins down after 15 minutes of inactivity. The first request after idle will take ~30-50 seconds to cold-start. For a production app with consistent traffic, consider upgrading to their paid tier ($7/month).

### Other Free Backend Hosting Alternatives

| Platform | Free Tier | Cold Start | Notes |
|---|---|---|---|
| **[Render](https://render.com)** ✅ Recommended | 750 hrs/month | ~30-50s | Best DX, automatic deploys from GitHub |
| **[Railway](https://railway.app)** | $5 free credit/month | None | No cold starts, but limited free hours |
| **[Fly.io](https://fly.io)** | 3 shared VMs free | ~2-5s | Requires CLI setup, great performance |
| **[Cyclic.sh](https://cyclic.sh)** | Generous free tier | ~5s | Serverless Express, easy setup |

---

## 🧪 Testing

```bash
# Run frontend unit tests (Vitest)
npm test

# Run backend unit tests (node:test + tsx)
npm --prefix backend test

# Run frontend tests in watch mode / coverage
npm run test:watch
npm run test:coverage
```

---

## 📝 Available Scripts

### Frontend
| Script | Description |
|---|---|
| `npm run dev` | Start Vite dev server on port 3000 |
| `npm run build` | Type-check and build for production |
| `npm run preview` | Preview production build locally |
| `npm run lint` | Lint source files with ESLint |
| `npm run lint:fix` | Auto-fix lint issues |
| `npm run lint:all` | Lint frontend & backend source files |
| `npm run format` | Format code with Prettier |
| `npm run format:check` | Check Prettier formatting |
| `npm run test` | Run Vitest test suite |
| `npm run typecheck` | Run TypeScript compiler checks |
| `npm run typecheck:all` | Type-check both frontend and backend |

### Backend
| Script | Description |
|---|---|
| `npm run dev` | Start dev server with hot-reload (nodemon + tsx) |
| `npm run build` | Compile TypeScript to JavaScript |
| `npm start` | Run compiled production server |
| `npm test` | Run backend tests (`node:test` + `tsx`) |
| `npm run demo:setup` | One-time idempotent seed for the read-only demo workspace |

---

## 📚 Additional Documentation

- [Razorpay Subscription Billing](./docs/billing-razorpay.md) — webhook-first activation, raw-body HMAC verification, idempotency, and live-mode checklist
- [GST Invoicing & PDF Layout](./docs/gst-invoicing.md) — integer-paise CGST/SGST/IGST split, `place_of_supply` snapshotting, SAC rules, and 1-page A4 PDFs
- [Read-Only Demo Workspace](./docs/demo-workspace.md) — `rnt_demo.*` tokens, banned demo user, seeded dataset maths, and reset flow
- [Security, ID Documents, Data Export & Audit Logs](./docs/security-and-exports.md) — private KYC storage, 5-min signed URLs, JSON/CSV export, account deletion, and owner launch checklist
- [Backup & Restore Runbook](./docs/backup-restore-runbook.md) — Supabase backup gaps, restore steps, `pg_dump` fallback, and incident basics

---

## 📄 License

This project is licensed under the [Apache-2.0 License](LICENSE).