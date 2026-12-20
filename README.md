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
| **Booking System** | End-to-end 4-step booking lifecycle with server-side authoritative pricing, atomic transactions, conflict checks, **Extend Booking**, **Payments & Deposit Ledger**, and shareable live invoice links (`/i/:token`) |
| **Customer CRM & KYC** | Dedicated `/customers` directory & detail views with contact actions, tier classification, rental history, and private signed KYC document uploads |
| **Maintenance Queue** | Dedicated `/maintenance` fleet service queue with KPI summary, overdue tracking, repair spend, and one-tap completion |
| **Analytics** | YTD revenue, month-over-month growth, revenue by payment method, top-earning assets, and category utilization insights |
| **Calendar View** | Visual calendar with booking events (handovers & returns) rendered from real data |
| **Categories** | Organize assets into categories with live asset counts |
| **Notifications** | Persistent notification center backed by a database table with unread counts & daily reminder job endpoint |
| **Public Site & SEO** | Product landing page (`/`), About (`/about`), Contact (`/contact`), Privacy (`/privacy`), Terms (`/terms`), custom 404, and tokenized public invoices (`/i/:token`) |

### Platform Features
| Feature | Description |
|---|---|
| **Authentication** | Email/password & OAuth signup/login via Supabase Auth (client SDK) with JWT-verified Express API protection and in-app password change / account deletion |
| **Onboarding Wizard** | Guided first-time setup to configure business name, type, and preferences |
| **Billing, Tax & Subscriptions** | Configurable GST/tax rates, GSTIN, business logo, invoice prefix/terms, and Razorpay subscription billing (graceful fallback when keys are unset) |
| **Hybrid Pagination & Prefetch** | Composite-indexed server pagination (`LoadMoreFooter` on mobile, `PaginationBar` on desktop) plus idle/intent route prefetching |
| **PWA Support** | Installable Progressive Web App with offline status banner and custom install prompt |
| **Mobile-First UI** | Responsive design with floating mobile dock, desktop sidebar, light/dark themes, and touch-optimized interactions |
| **PDF & Live Invoices** | Downloadable PDF invoices (`html2pdf.js`) plus print-ready tokenized web invoices (`/i/:token`) |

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
| **JWT Middleware** | Validates Supabase access tokens on protected routes |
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
| `profiles` | Tenant profiles, business logo, GST/tax/invoice settings, currency, timezone, preferences |
| `categories` | Asset categories (name, image) |
| `assets` | Rental items (name, SKU, daily rate, health score, status, image) |
| `customers` | Customer records (name, email, phone, tier, DOB, address, notes, KYC status) |
| `customer_documents` | Private ID proofs and KYC documents per customer (signed URL access) |
| `bookings` | Booking records (dates, status, server-computed amounts, tax snapshot, share token) |
| `booking_assets` | Junction table linking bookings to assets |
| `payments` | Immutable payment & deposit ledger (`advance`, `balance`, `deposit_hold`, `deposit_refund`, `damage_fee`, `late_fee`) |
| `maintenance_logs` | Fleet maintenance tickets & repair history per asset |
| `notifications` | User notifications (title, message, type, read status) |
| `subscriptions` | Tenant plan, 14-day trial tracking, and Razorpay billing metadata |
| `waitlist_leads` | Mobile app launch waitlist emails from landing page modals |
| `contact_inquiries` | Contact page form submissions persisted from public site |

All tables enforce **Row Level Security (RLS)** — tenant isolation is enforced via `tenant_id` / `auth.uid()`.

---

## 🔌 API Endpoints

> **Authentication:** Signup, login, OAuth, and password reset run directly through the **Supabase Auth** client SDK. The Express API verifies the resulting Supabase JWT via `Authorization: Bearer <token>`.

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Health check |
| `POST` | `/api/public/waitlist` | Public (rate-limited) | Save mobile app waitlist signup |
| `POST` | `/api/public/contact` | Public (rate-limited) | Persist contact inquiry & send Resend email alert |
| `GET` | `/api/public/invoices/:token` | Public (rate-limited) | Read-only tokenized public invoice payload |
| `POST` | `/api/billing/webhook` | Razorpay HMAC | Subscription payment webhook (`payment.captured`) |
| `POST` | `/api/reminders/run` | `x-cron-secret` | Daily pickup/overdue reminder job |
| `GET` / `PUT` / `DELETE` | `/api/auth/me`, `/api/auth/profile`, `/api/auth/account` | Bearer JWT | Current user, profile/billing update, account deletion |
| `GET` / `POST` | `/api/billing/subscription`, `/checkout`, `/verify` | Bearer JWT | Subscription status & Razorpay checkout verification |
| `GET` / `POST` / `PUT` / `DELETE` | `/api/assets`, `/api/assets/:id` | Bearer JWT | Asset CRUD (supports opt-in `?page=&limit=`) |
| `GET` / `POST` / `PUT` / `DELETE` | `/api/categories`, `/api/categories/:id` | Bearer JWT | Category CRUD with asset counts |
| `GET` / `POST` / `PUT` / `DELETE` | `/api/bookings`, `/api/bookings/:id` | Bearer JWT | Booking CRUD with authoritative pricing & atomic RPCs |
| `POST` | `/api/bookings/:id/share-token` | Bearer JWT | Generate/fetch public invoice share token |
| `POST` | `/api/bookings/:id/extend` | Bearer JWT | Extend return date with conflict check & price recalc |
| `GET` / `POST` / `DELETE` | `/api/bookings/:id/payments` | Bearer JWT | Payments & deposit ledger CRUD |
| `GET` / `POST` / `PUT` / `DELETE` | `/api/customers`, `/api/customers/:id` | Bearer JWT | Customer CRUD (supports opt-in `?page=&limit=`) |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/customers/:id/documents` | Bearer JWT | Private KYC documents with signed URLs |
| `GET` | `/api/analytics` | Bearer JWT | Analytics report (`?timeframe=7d\|30d\|ytd`) |
| `GET` / `POST` / `PUT` / `DELETE` | `/api/maintenance`, `/api/maintenance/summary` | Bearer JWT | Tenant-wide or per-asset maintenance queue & KPI summary |
| `GET` / `PUT` | `/api/notifications`, `/unread-count`, `/:id/read` | Bearer JWT | Notifications feed, unread badge count & mark read |

---

## 📁 Project Structure

```
Rentive-Rental-Management/
├── backend/                        # Express.js Backend (API Server)
│   ├── src/
│   │   ├── controllers/            # Route handlers
│   │   │   ├── analytics.controller.ts
│   │   │   ├── asset.controller.ts
│   │   │   ├── booking.controller.ts
│   │   │   ├── category.controller.ts
│   │   │   ├── customer.controller.ts
│   │   │   ├── maintenance.controller.ts
│   │   │   └── notifications.controller.ts
│   │   ├── middlewares/
│   │   │   └── auth.middleware.ts   # JWT validation middleware
│   │   ├── routes/                  # Express route definitions
│   │   ├── services/
│   │   │   └── supabase.ts         # Supabase client factory
│   │   ├── types/                   # Database type definitions
│   │   └── index.ts                 # Server entry point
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
# Optional integrations:
# RAZORPAY_KEY_ID=rzp_test_...
# RAZORPAY_KEY_SECRET=...
# RAZORPAY_WEBHOOK_SECRET=...
# RESEND_API_KEY=re_...
# RESEND_FROM_EMAIL=Rentive <noreply@yourdomain.com>
# ADMIN_ALERT_EMAIL=rentive.hub@gmail.com
# CRON_SECRET=replace-with-random-secret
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
| `npm run format` | Format code with Prettier |
| `npm run test` | Run Vitest test suite |
| `npm run typecheck` | Run TypeScript compiler checks |

### Backend
| Script | Description |
|---|---|
| `npm run dev` | Start dev server with hot-reload (nodemon + tsx) |
| `npm run build` | Compile TypeScript to JavaScript |
| `npm start` | Run compiled production server |

---

## 📄 License

This project is licensed under the [Apache-2.0 License](LICENSE).