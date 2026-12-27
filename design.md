# Rentive — Rental Management Design Document

> **Version:** 2.0.0 — *Indigo Counter, Brass Signature*  
> **Stack:** React 19, TypeScript 5.8, Vite 6, Tailwind CSS v4 (`@tailwindcss/vite`), Motion (`motion/react`), TanStack Query v5, Zustand v5, Express 5, Supabase (Auth & Postgres), Vitest  
> **Target Platforms:** Mobile-first Progressive Web App (`vite-plugin-pwa`) + Responsive Desktop Workspace

---

## 1. Product Vision & Design Philosophy

Rentive is an end-to-end rental operations platform built around the **Indigo Counter, Brass Signature** visual system:

- **Warm ivory/stone neutrals** in light mode (`#F7F5F0` canvas) and **warm charcoal elevation steps** in dark mode (`#121110` canvas → `#1C1A17` surface → `#24211D` fields → `#26221D` raised overlays).
- **Indigo as the functional primary** (`#4F46E5` light / `#818CF8` dark) for actions, selection, links, active navigation, and primary chart series.
- **Brass/gold strictly as a signature accent** (`#8A5A00` / `#C99A2E` light, `#E3B341` dark) reserved for the logo mark accent, Ready-for-Pickup highlight, VIP Gold tier, signature revenue-hero details, and select marketing callouts — never for primary buttons, focus rings, warning states, or ordinary chart series.
- **Semantic status colours separate from brand**, always paired with a concise text label, 1px semantic border, and Lucide icon.
- **System theme by default** with live `prefers-color-scheme` sync, explicit Light/Dark persistence, and pre-paint application with zero flash.

---

## 2. Design System & Tokens

All tokens are declared in [src/index.css](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/index.css) via Tailwind CSS v4 `@theme` and overridden under `html.dark`.

### 2.1 Semantic Color Palette

| Semantic Token | Light Mode | Dark Mode (`html.dark`) | Usage |
| :--- | :--- | :--- | :--- |
| `--color-canvas` | `#F7F5F0` | `#121110` | App viewport canvas |
| `--color-surface` | `#FFFFFF` | `#1C1A17` | Cards, panels |
| `--color-surface-alt` | `#FBFAF7` | `#171512` | Sidebar, secondary panels, subtle hover rows |
| `--color-surface-field` | `#FFFFFF` | `#24211D` | Form inputs, search fields, table headers |
| `--color-surface-muted` | `#F1EEE7` | `#292520` | Pill containers, inactive chips |
| `--color-surface-subtle` | `#E8E3D9` | `#332E27` | Track backgrounds, strong dividers |
| `--color-surface-raised` | `#FFFFFF` | `#26221D` | Modals, bottom sheets, tooltips, mobile dock |
| `--color-ink` | `#1C1917` | `#F5F1E8` | Primary headings and body copy |
| `--color-ink-secondary` | `#44403C` | `#D6CFC2` | Supporting labels, descriptions |
| `--color-ink-muted` | `#57534E` | `#B8AFA0` | Metadata, helper text, inactive nav icons |
| `--color-ink-faint` | `#6B665F` | `#A39A8B` | Input placeholders, disabled labels |
| `--color-edge` | `#E7E2D8` | `#332E27` | Standard `1px` card & divider borders |
| `--color-edge-strong` | `#8A8175` | `#786E5F` *(lightened from `#6B6255` for ≥3:1)* | Input borders, secondary button borders, strong rules |
| `--color-brand` | `#4F46E5` | `#818CF8` | Primary CTAs, active indicators, primary chart series |
| `--color-brand-hover` | `#4338CA` | `#A5B4FC` | Primary button hover |
| `--color-brand-active` | `#3730A3` | `#C7D2FE` | Primary button active/pressed |
| `--color-brand-contrast` | `#FFFFFF` | `#17132E` | Text/icons rendered on `bg-brand` |
| `--color-brand-text` | `#4338CA` | `#A5B4FC` | Links, ghost buttons, active tab/nav text |
| `--color-brand-tint` | `#EEF2FF` | `#25224A` | Active nav pill, selected card, rented badge bg |
| `--color-accent` | `#8A5A00` | `#E3B341` | Signature brass foreground (Ready for Pickup, VIP Gold, revenue detail) |
| `--color-accent-bright` | `#C99A2E` | `#E3B341` | Logo & decorative brass dot accents |
| `--color-accent-tint` | `#FBF3DF` | `#33270F` | Brass tint surface |
| `--color-focus` | `#2563EB` | `#93C5FD` | Keyboard focus ring (2px with offset) |
| `--color-scrim` | `rgba(28, 25, 23, 0.48)` | `rgba(0, 0, 0, 0.64)` | Modal/sheet backdrop |
| `--color-skeleton` | `#E8E3D9` | `#2B2721` | Skeleton placeholder fill |
| `--color-skeleton-shine` | `#F4F1EA` | `#38322A` | Skeleton shimmer sweep |
| `--color-success` | `#137333` | `#6EE7A8` | Positive states, available, returned, paid |
| `--color-success-contrast` | `#FFFFFF` | `#062B1A` | Text on solid `bg-success` buttons |
| `--color-success-tint` | `#E6F4EA` | `#123524` | Success badge/toast background |
| `--color-success-border` | `#A6D8B8` | `#1F5C3A` | Success badge/toast border |
| `--color-warning` | `#92400E` | `#FBBF24` | Due soon, maintenance, balance due, partial |
| `--color-warning-tint` | `#FEF3C7` | `#3A2A0B` | Warning badge/toast background |
| `--color-warning-border` | `#F3D27A` | `#7A5510` | Warning badge/toast border |
| `--color-danger` | `#B42318` | `#FDA29B` | Overdue, damaged, errors, destructive confirm |
| `--color-danger-contrast` | `#FFFFFF` | `#2B0A08` | Text on solid `bg-danger` buttons/badges |
| `--color-danger-tint` | `#FEF3F2` | `#3D1712` | Danger badge/toast background |
| `--color-danger-border` | `#F5B5B0` | `#7A2E25` | Danger badge/toast border |
| `--color-info` | `#075985` | `#7DD3FC` | Reserved, upcoming, advance received, deposit held |
| `--color-info-tint` | `#E0F2FE` | `#0C2D3F` | Info badge/toast background |
| `--color-info-border` | `#A5D8F5` | `#155E7A` | Info badge/toast border |
| `--color-neutral-status` | `#44403C` | `#D6CFC2` | Draft, archived, cancelled |
| `--color-neutral-status-tint` | `#F1EEE7` | `#292520` | Neutral badge background |
| `--color-neutral-status-border` | `#D8D2C7` | `#453E34` | Neutral badge border |

> **Accessibility Decision:** Dark `--color-edge-strong` was lightened from `#6B6255` (`2.67:1` on `surface-field #24211D`) to **`#786E5F`** (`3.20:1` on `#24211D`, `3.04:1` on `#292520`, `3.47:1` on `#1C1A17`, `3.77:1` on `#121110`) to satisfy WCAG 1.4.11 non-text contrast (`≥3:1`).  
> **Transition Aliases:** `--color-brand-accent` → `var(--color-accent-bright)` and `--color-ink-subtle` → `var(--color-ink-muted)` remain temporarily for backwards compatibility while phasing out v1 references.

### 2.2 Status System Mapping ([src/constants/index.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/constants/index.ts))

All status badges render via `StatusBadge` with semantic tint + foreground + `1px` border + Lucide icon + uppercase text label.

| Category | Status | Semantic Role | Icon |
| :--- | :--- | :--- | :--- |
| **Asset** | `Available` | `success` | `CheckCircle2` |
| **Asset** | `Reserved` | `info` | `Calendar` |
| **Asset** | `Rented` | `brand` | `ArrowLeftRight` |
| **Asset** | `Due Today` | `warning` | `Clock` |
| **Asset** | `Overdue` | `danger` | `AlertCircle` |
| **Asset** | `Maintenance` | `warning` | `Wrench` |
| **Asset** | `Damaged` | `danger` | `AlertTriangle` |
| **Asset** | `Archived` | `neutral-status` | `Archive` |
| **Booking** | `Draft` | `neutral-status` | `Pencil` |
| **Booking** | `Upcoming` / `Reserved` | `info` | `Calendar` |
| **Booking** | `Ready for Pickup` | `accent` | `Package` |
| **Booking** | `Active` / `Out for Delivery` | `brand` | `ArrowLeftRight` / `Truck` |
| **Booking** | `Due Soon` | `warning` | `Clock` |
| **Booking** | `Overdue` / `Overdue Payment` | `danger` | `AlertCircle` |
| **Booking** | `Completed` / `Returned` | `success` | `CheckCircle2` |
| **Booking** | `Cancelled` | `neutral-status` | `XCircle` |
| **Payment** | `Paid` / `Settled` | `success` | `CheckCircle2` |
| **Payment** | `Advance Received` | `info` | `Info` |
| **Payment** | `Partial` / `Partially Paid` / `Pending` / `Balance Due` | `warning` | `Clock` |
| **Payment** | `Overdue` | `danger` | `AlertCircle` |
| **Payment** | `Refunded` | `info` | `RotateCcw` |
| **Payment** | `Deposit Held` / `Deposit Applied` | `info` | `Shield` / `Info` |
| **Payment** | `Deposit Refundable` | `success` | `ShieldCheck` |
| **Payment** | `Damage Fee` / `Late Fee` | `warning` | `AlertTriangle` / `Clock` |
| **KYC** | `Verified` / `Pending` / `Rejected` | `success` / `warning` / `danger` | `CheckCircle2` / `Clock` / `XCircle` |
| **Tier** | `VIP Gold` / `Premium` / `Standard` | `accent` / `brand` / `neutral-status` | `Crown` / `Sparkles` / `User` |

### 2.3 Chart Series Palette ([src/constants/charts.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/constants/charts.ts))

Max 6 categories per chart; remaining items are grouped into `Other (N)`.

| Series Index | Light Mode | Dark Mode | Name |
| :---: | :--- | :--- | :--- |
| 1 | `#4F46E5` | `#A5B4FC` | Indigo (Primary) |
| 2 | `#0072B2` | `#56B4E9` | Blue / Sky |
| 3 | `#009E73` | `#34D399` | Bluish / Mint Green |
| 4 | `#D55E00` | `#FB923C` | Vermilion / Soft Orange |
| 5 | `#CC79A7` | `#F0ABFC` | Reddish Purple / Orchid |
| 6 | `#8A5A00` | `#E3B341` | Brass / Ochre |

- Gridlines use `--color-edge`; axis labels use `--color-ink-muted`; tooltips use `--color-surface-raised` + `--color-edge-strong` + `--color-ink`.
- Frontend chart components override legacy backend colour strings using `getChartSeriesColor(index, resolvedTheme)`.
- Signature Revenue Hero card intentionally stays dark indigo-to-charcoal (`#1E1B4B → #171512`) in both modes, with ivory text (`#F5F1E8`), indigo controls (`#A5B4FC`), and brass detail (`#E3B341`).

### 2.4 Theme Behaviour

- **Default preference:** `'system'`, synced live via `prefers-color-scheme: dark` listener in [useAuthBootstrap.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/hooks/useAuthBootstrap.ts).
- **Persistence:** Explicit `'light'` / `'dark'` stored in `localStorage['rentive-theme']`; choosing `'system'` calls `localStorage.removeItem('rentive-theme')`.
- **No flash:** Inline pre-paint script in [index.html](file:///Users/sadiq/antigravity/Rentive-Rental-Management/index.html) matches [useTheme.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/hooks/useTheme.ts) (`#F7F5F0` light / `#121110` dark) and sets `colorScheme` + `meta[name="theme-color"]`.
- **PWA Manifest:** `theme_color` and `background_color` set to `#F7F5F0` in [vite.config.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/vite.config.ts).
- **Motion:** `body` theme transition is `0.18s ease`; `@media (prefers-reduced-motion: reduce)` disables transitions and animations.

### 2.5 Typography

- **Primary UI (`--font-sans`):** `'Inter', ui-sans-serif, system-ui, -apple-system, sans-serif`
- **Editorial Display (`--font-display`):** `'Space Grotesk', sans-serif`
- **Code / IDs (`--font-mono`):** `'JetBrains Mono', ui-monospace, SFMono-Regular, monospace`
- **Numeric Alignment:** Financial amounts, KPIs, and analytics tables use `tabular-nums`.

---

## 3. Component & Document Rules

- **Primary button:** `bg-brand text-brand-contrast` (one primary action per view/modal).
- **Secondary button:** `bg-surface border-edge-strong text-ink`.
- **Ghost button:** `bg-transparent text-brand-text` with `hover:bg-brand-tint/60`.
- **Danger button:** `bg-danger text-danger-contrast` (destructive confirmation only).
- **Inputs / selects / textareas:** `bg-surface-field border-edge-strong`; focus uses `ring-focus` (`2px`) with offset + `border-brand`.
- **Modals / sheets / popovers / dock:** `bg-surface-raised` with `bg-scrim` backdrop.
- **Skeletons:** `bg-skeleton` / `bg-skeleton-shine` shimmer (`motion-reduce:before:hidden`).
- **Documents (always light / print-safe):**
  - PDF invoices ([pdfGenerator.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/lib/pdfGenerator.ts)): always light, zero calculations altered by theme.
  - Public invoice page ([PublicInvoicePage.tsx](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/components/pages/PublicInvoicePage.tsx)): wrapped in `.invoice-light` token scope so customer invoices stay light even when the merchant app is dark.
  - QR sticker labels ([AssetQrLabelModal.tsx](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/components/inventory/AssetDetails/AssetQrLabelModal.tsx)): black/dark-charcoal (`#1a1c1a`) on white (`#ffffff`).
- **Brand SVG & raster assets (`public/`):**
  - `favicon.svg`: borderless indigo gradient rounded square (`#4F46E5 → #3730A3`), warm ivory chamfered rental-tag `R` monogram (`#F7F5F0`), integrated brass eyelet (`#E3B341`).
  - `default-asset.svg` & `default-avatar.svg`: neutral/indigo-tint placeholders.
  - Raster icons (`pwa-64x64.png`, `pwa-192x192.png`, `pwa-512x512.png`, `apple-touch-icon-180x180.png`, `maskable-icon-512x512.png`, `favicon.ico`) and `og-image.png` are generated directly from the same vector source.

---

## 4. QA & Accessibility Checklist

- [ ] Normal text & placeholders `≥4.5:1` in both Light and Dark modes (verified by automated token contrast test).
- [ ] Primary/secondary text `≥7:1`; large text `≥3:1`.
- [ ] Meaningful icons, input borders (`edge-strong`), selected states, chart marks, and focus rings `≥3:1` against adjacent colours.
- [ ] Every status pairs tint + foreground + `1px` border + icon + label (never colour-alone).
- [ ] Deuteranopia, protanopia, and tritanopia separability checked for statuses and chart palette.
- [ ] Keyboard focus visible on every interactive control; sticky dock/headers do not obscure focus.
- [ ] Mobile widths `360px`, `390px`, `430px` and desktop width `1280px` checked with zero horizontal overflow.
- [ ] `prefers-reduced-motion` disables transitions/shimmers; native date inputs, scrollbars, and `color-scheme` match active mode.
- [ ] Public invoice, generated PDF invoice, and QR sticker labels verified light and print-safe.
- [ ] Unit tests cover theme preference resolution, contrast ratios, and status style mappings (`npm test`).

---

## 5. Quality Gates

| Check | Command | Standard |
| :--- | :--- | :--- |
| Type Checking | `npm run typecheck:all` | Zero TypeScript errors (frontend & backend) |
| Linting | `npm run lint:all` | Zero ESLint errors |
| Unit Tests | `npm test` | Vitest suite passing (`21+` files, `140+` tests) |
| Production Build | `npm run build` | Typecheck + Vite bundle + PWA Workbox service worker |
