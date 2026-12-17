# Rentive — Rental Management Design Document

> **Version:** 1.0.0  
> **Stack:** React 19, TypeScript 5.8, Vite 6, Tailwind CSS v4 (`@tailwindcss/vite`), Motion (`motion/react`), TanStack Query v5, Zustand v5, Express 5, Supabase (Auth & Postgres), Vitest  
> **Target Platforms:** Mobile-first Progressive Web App (`vite-plugin-pwa`) + Responsive Desktop Workspace

---

## 1. Product Vision & Design Philosophy

Rentive is an end-to-end rental operations platform designed with a **warm editorial concierge aesthetic** — pairing high-contrast parchment surfaces and antique bronze/gold accents (`#735c00` / `#d4af37`) with tactile, mobile-first interactions.

Core design principles:
1. **Mobile-First Ergonomics:** Primary workflows (quick actions, booking wizard, calendar agenda, inventory swipe/filter, bottom-sheet modals) are tuned for `390px` viewports with `pb-safe` bottom-dock clearance, while scaling smoothly into multi-column desktop grids (`md:`, `lg:`).
2. **Seamless Light / Dark / System Theming:** Semantic CSS custom properties in [src/index.css](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/index.css) adapt all surfaces, inks, borders, and brand contrast automatically via `html.dark`.
3. **Calm, Purposeful Motion:** Spring physics and exponential ease-out transitions centralized in [src/lib/motion.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/lib/motion.ts) reinforce spatial hierarchy (`layoutId` shared tab/nav pills, bottom-sheet drawers, route cross-fades) without visual noise.
4. **Strict Visual & Code Consistency:** Shared UI primitives under `src/components/ui/` and typed DTO contracts in [src/types/api.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/types/api.ts) eliminate duplicated styling and untyped API data.

---

## 2. Design System & Tokens

All design tokens are declared in [src/index.css](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/index.css) via Tailwind CSS v4 `@theme` and overridden under `html.dark`.

### 2.1 Color Palette

| Semantic Token | Light Mode | Dark Mode (`html.dark`) | Usage |
| :--- | :--- | :--- | :--- |
| `--color-brand` | `#735c00` | `#d4af37` | Primary CTAs, active indicators, brand highlights |
| `--color-brand-hover` | `#5a4500` | `#e5c158` | Primary hover states |
| `--color-brand-accent` | `#d4af37` | `#d4af37` | Gold hero accents, focus rings, icon highlights |
| `--color-brand-tint` | `#fff8e7` | `rgba(212, 175, 55, 0.15)` | Selected cards, badge tints, callout backgrounds |
| `--color-brand-contrast` | `#ffffff` | `#111111` | Text/icons rendered on `bg-brand` surfaces |
| `--color-canvas` | `#faf9f6` | `#0e0e0d` | App viewport canvas |
| `--color-surface` | `#ffffff` | `#171715` | Elevated cards, modals, sheets, mobile dock |
| `--color-surface-alt` | `#faf9f6` | `#121210` | Secondary panels, subtle hover rows |
| `--color-surface-field` | `#faf9f6` | `#1f1f1c` | Form inputs, table headers |
| `--color-surface-muted` | `#f4f3f1` | `#1f1f1c` | Pill containers, inactive chips |
| `--color-surface-subtle` | `#efeeeb` | `#282723` | Dividers, segmented track backgrounds |
| `--color-ink` | `#1a1c1a` | `#f5f4f0` | Primary headings and body copy |
| `--color-ink-secondary` | `#4d4635` | `#c8c2b4` | Supporting labels, card descriptions |
| `--color-ink-muted` | `#7f7663` | `#948d7e` | Metadata, helper text, inactive nav icons |
| `--color-ink-subtle` | `#5f5e5e` | `#948d7e` | Subtitles, secondary counts |
| `--color-ink-faint` | `#a39d91` | `#948d7e` | Placeholders, disabled icons |
| `--color-edge` | `#efeeeb` | `#2a2924` | Standard `1px` card & divider borders |
| `--color-edge-strong` | `#d0c5af` | `#3d3a31` | Emphasized input & dashed dropzone borders |
| `--color-success` | `#2e6b34` | `#66bb6a` | Positive states, handover confirmations |
| `--color-danger` | `#ba1a1a` | `#f87171` | Validation errors, destructive actions |
| `--color-warning` | `#7a5910` | `#fbbf24` | Pending maintenance, overdue warnings |

### 2.2 Typography

- **Primary UI (`--font-sans`):** `'Inter', ui-sans-serif, system-ui, -apple-system, sans-serif`
- **Editorial Display (`--font-display`):** `'Space Grotesk', sans-serif`
- **Code / IDs (`--font-mono`):** `'JetBrains Mono', ui-monospace, SFMono-Regular, monospace`
- **Numeric Alignment:** Financial amounts, KPIs, and analytics tables use `tabular-nums`.

### 2.3 Motion & Micro-Interactions

Defined in [src/lib/motion.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/lib/motion.ts):
- **`EASE_OUT_EXPO`:** `[0.16, 1, 0.3, 1]` for crisp deceleration on page and progress transitions.
- **`SPRING_SNAPPY`:** `{ type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }` for `layoutId` indicators (sidebar pill, mobile dock pill, tabs, theme switcher, dashboard period toggle).
- **`SPRING_SHEET`:** `{ type: 'spring', stiffness: 360, damping: 34, mass: 0.9 }` for mobile bottom-sheet modals.
- **`pageTransitionVariants`:** `0.24s` enter (`opacity: 0 → 1`, `y: 8 → 0`) and `0.16s` exit inside `<AnimatePresence mode="wait">`.

---

## 3. UI Component Library

Reusable primitives are exported from [src/components/ui/index.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/components/ui/index.ts):

- **Buttons & Navigation:** `Button` (`primary`, `secondary`, `ghost`, `danger`, `dark`), `Tabs` (animated `layoutId` indicator), `PageHeader` (supports `hideTitleOnMobile`, `backTo`, and `actions`), `ThemeSwitcher` (Light / Dark / System selector).
- **Forms & Inputs:** `Input`, `SelectInput`, `Textarea`, `SearchInput` (with clear button and focus ring).
- **Feedback & Overlays:** `Modal` (responsive mobile bottom sheet with drag handle + desktop centered dialog), `ConfirmDialog`, `ToastContainer` (`useToast`), `Skeleton` / `SkeletonCard` / `SkeletonRow` / `SkeletonMetric`, `EmptyState`.
- **Data Display:** `Card` / `CardHeader` / `CardContent`, `Badge`, `StatusBadge` (mapped to `ASSET_STATUS_STYLES`, `BOOKING_STATUS_STYLES`, `CUSTOMER_TIER_STYLES`, `PAYMENT_STATUS_STYLES` in [src/constants/index.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/constants/index.ts)).

---

## 4. Application Shell & Navigation

### 4.1 Entry & Auth Flow ([src/App.tsx](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/App.tsx))
1. **Splash (`Splash.tsx`):** Branded initial loading screen while Supabase session & profile preferences hydrate.
2. **Authentication (`Auth.tsx`):** Email/password sign-in & sign-up, password reset, and OAuth (GitHub, Google) via Supabase Auth, with compact `ThemeSwitcher`.
3. **Onboarding (`Onboarding.tsx`):** 3-step guided setup (business profile, optional first asset creation, completion) writing to Supabase `profiles` and `/assets`.
4. **Main Shell:** Wrapped in `<MotionConfig reducedMotion="user">` inside `App.tsx`, with `QueryClientProvider` and `BrowserRouter` mounted in [src/main.tsx](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/main.tsx).

### 4.2 Responsive Navigation
- **Desktop (`md:flex`):** Fixed `w-64` sidebar (`bg-surface-alt`) with:
  - **Primary Group:** Dashboard (`/`), Inventory (`/inventory`), Bookings (`/bookings`), Analytics (`/analytics`)
  - **Secondary Group:** Categories (`/categories`), Calendar (`/calendar`), Notifications (`/notifications`) with live unread badge
  - **Footer:** Merchant profile card linking to `/profile`
- **Mobile (`< md`):**
  - Compact top bar (`flex md:hidden`) showing merchant avatar, business name, and notification bell with unread indicator.
  - Fixed glass-morphism bottom dock (`bg-surface/95 backdrop-blur-md rounded-t-2xl pb-safe`) with 4 primary items + **More** button opening a bottom sheet for Calendar, Categories, Notifications, and Profile.

---

## 5. Core Screens & Feature Architecture

| Route | Component | Key Capabilities |
| :--- | :--- | :--- |
| `/` | `Dashboard.tsx` | Dark luxury Revenue Hero Card (`Today`/`Week`/`Month`/`Year` toggle), Utilization KPI card, Quick Actions (`Add Booking`, `Scan QR`, `Register Client`, `Check Availability`), Today's Agenda (handover & return actions), Inventory Health breakdown, QR SKU Scanner modal, and Booking Summary modal. |
| `/inventory` | `Inventory.tsx` | Real-time search, date-range conflict availability checker, category chip scroller, status filter (`All`, `Available`, `Rented`, `Maintenance`), swipe-to-edit/delete mobile cards, and Add/Edit Asset modal. |
| `/inventory/asset/:assetId` | `AssetDetails.tsx` | Image carousel, asset status & specs, interactive availability calendar with range selection to prefill bookings, maintenance scheduling & completion logs, and rental cycle history. |
| `/categories` | `Categories.tsx` | Category cards with item counts, contextual edit/delete menu, and category creation/edit modal. |
| `/bookings` | `Bookings.tsx` | Tabbed booking ledger (`Upcoming`, `Active`, `Completed`, `Drafts`), 4-step Booking Wizard (`Customer` → `Items` → `Details` → `Review` with custom calendar range picker, delivery/pickup toggle, advance/deposit/discount calculator), inline New Customer registration, WhatsApp share, and PDF invoice download (`downloadInvoice` via `html2pdf.js`). |
| `/analytics` | `Analytics.tsx` | KPI summary cards, interactive SVG Revenue Timeline area chart, Asset Class Allocation progress bars, Payment Methods breakdown, Period-over-Period bar chart, Top Yielding Asset Fleet (stacked mobile cards + desktop table), and CSV export. |
| `/calendar` | `CalendarView.tsx` | Monthly schedule grid with booking indicators and day-level agenda handover/return actions. |
| `/notifications` | `Notifications.tsx` | `All` / `Unread` filter tabs, mark-single/mark-all as read, and deep-link navigation. |
| `/profile` | `Profile.tsx` | Merchant account details, currency/timezone settings, notification preferences, Light/Dark/System theme switcher, and sign-out. |

---

## 6. Technical & Backend Architecture

### 6.1 Frontend Layers (`src/`)
- **API & DTO Mappers (`src/api/`):** Typed endpoint clients and centralized DTO-to-domain mappers (`mapApiAsset`, `mapApiBooking`, `mapApiCategory`, `mapApiCustomer`, `mapApiMaintenanceLog`, `mapApiNotification`, `profileApi`).
- **Server & Client State:**
  - Server state: Centralized `@tanstack/react-query` hooks under `src/hooks/queries/` (`useAssets`, `useBookings`, `useCategories`, `useCustomers`, `useMaintenance`, `useNotifications`, `useAnalytics`) backed by Axios client [src/lib/api.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/lib/api.ts) (auto-attaching Supabase Bearer JWTs).
  - Global client/user state: Zustand store [src/store/useAppStore.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/store/useAppStore.ts) and auth bootstrap hook [src/hooks/useAuthBootstrap.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/hooks/useAuthBootstrap.ts).
  - Theme state: [src/hooks/useTheme.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/hooks/useTheme.ts) syncing `light` / `dark` / `system` with `localStorage` and `<meta name="theme-color">`.
- **Pure Domain Logic (`src/lib/domain/`):** Pricing (`bookingPricing.ts`), conflict checks (`bookingAvailability.ts`), active-booking reconciliation (`assetReconciliation.ts`), agenda builders (`agenda.ts`), and CSV export (`analyticsExport.ts`).
- **Types & Validation:**
  - Domain models + Zod schemas in [src/types/index.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/types/index.ts) and backend API DTOs + `getErrorMessage` in [src/types/api.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/types/api.ts).

### 6.2 Backend API (`backend/src/`)
Express 5 REST API mounted behind Supabase JWT auth (`requireAuth` middleware) with layered controllers (`backend/src/controllers/`), domain services (`backend/src/services/`), centralized error handling (`error.middleware.ts`), and input/UUID validation (`utils/validation.ts`):
- `/api/auth` (`me`, `profile`)
- `/api/assets` (CRUD)
- `/api/categories` (CRUD)
- `/api/customers` (CRUD)
- `/api/bookings` (CRUD + multi-asset linking)
- `/api/maintenance` (CRUD)
- `/api/notifications` (list + mark read)
- `/api/analytics` (aggregated timeframe metrics)

---

## 7. Quality Gates & Developer Workflow

| Check | Command | Standard |
| :--- | :--- | :--- |
| Type Checking | `npm run typecheck:all` | Zero TypeScript errors (`tsc --noEmit` on frontend & backend) |
| Linting | `npm run lint:all` | Zero ESLint errors & warnings (`eslint src/ backend/src/`) |
| Formatting | `npm run format:check` | Prettier + `prettier-plugin-tailwindcss` class sorting |
| Unit Tests | `npm test` | Vitest suite (`50` passing tests across 4 test files) |
| Production Build | `npm run build` | Typecheck + Vite bundle + PWA Workbox service worker |
