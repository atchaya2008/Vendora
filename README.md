# Vendora

**Know your stock. Own your growth.**

Vendora is a multi-business inventory intelligence and retail management platform built for small businesses. Instead of forcing every retailer into a generic spreadsheet-style CRUD app, Vendora uses a centralized business configuration architecture to deliver four tailored experiences inside one cohesive SaaS platform.

> **Core Principle:** One platform. Four specialized business experiences.

---

## Problem Statement

Small retail stores have fundamentally different inventory realities:

- A **Grocery / Kirana Store** loses margin to perishable expiry dates and fast-moving stockouts.
- A **Stationery Shop** handles bulk carton restocks and academic/office seasonal demand spikes.
- A **Clothing Boutique** must track stock independently across size × color variants so selling a *Medium / Black* shirt never corrupts *Large / White* stock.
- A **Pharmacy** manages medicine batches with different expiry dates and needs earliest-expiry-first deduction that prevents selling expired batches.

Vendora adapts fields, alerts, dashboards, sales validation, and analytics to the business type selected once during registration.

---

## Supported Business Experiences

| Business Type | Specialized Data Model | Key Differentiators |
| --- | --- | --- |
| **Grocery / Kirana Store** | Expiry date, unit, supplier | Expiry Watch (expired vs expiring soon), Stockout Radar, Fast-Moving & Dead Stock detection |
| **Stationery Shop** | Brand, academic-season tag, unit | Seasonal Demand period comparison (explicitly flags insufficient history), Bulk Stock Adjustment, Slow-Moving Stock |
| **Clothing Boutique** | Design/style + independent **Size × Color Variants** | Per-variant SKU & stock tracking, Variant-filtered sales deduction, Best-Selling Sizes, Popular Designs, Variant-level Reorder |
| **Pharmacy** | Generic name, strength + **Batch Inventory** | Earliest-Expiry-First (FEFO) deduction, Automatic block on expired batch sales, Eligible-stock depletion & reorder planner |

> Note: Pharmacy mode is strictly an inventory management workflow—it does not provide medical advice, prescriptions, or clinical recommendations.

---

## Key Features

- **Registration & Business Onboarding** — Choose your store type once with React Hook Form + Zod validation; workspace initializes automatically with a 3-step onboarding checklist.
- **Adaptive Overview Dashboard** — Real-time metrics computed directly from stored products and sales, including a dynamic natural-language *What Needs Attention* summary and 14-day revenue trend chart.
- **Unified Inventory Module** — Add, edit, delete (with confirmation), search, filter (category, status, size/color, season), sort, adjust stock, inspect movement history, and manage boutique variants or pharmacy batches.
- **Safe Sales Management** — POS-style multi-line sales with subtotal/discount calculation, oversell prevention, duplicate-submission guard, expired-batch blocking, immutable product/variant/batch snapshots, and atomic stock deduction.
- **Explainable Intelligence Engine** — Rule-based, transparent math (no fake AI claims):
  - **Stock Depletion Radar:** `Days Remaining = Current Eligible Stock / Average Daily Sales`
  - **Smart Reorder Assistant:** `Target Stock = Average Daily Sales × Target Cover Days`, `Reorder Qty = max(0, Target Stock − Current Stock)` (with minimum-stock fallback when no sales history exists)
  - **Best-Selling & Slow-Moving Rankings:** Excludes newly added items from dead-stock flags.
- **Reports & CSV Export** — Daily, weekly, and monthly revenue summaries, gross profit estimate, best-seller chart, low-stock exception report, and one-click CSV exports.
- **Settings** — Shop profile, currency selection (default `INR ₹`), default minimum stock, target coverage days, expiry alert window, slow-moving window, and demo data reset.

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite 6, Tailwind CSS 3, React Router 6
- **Forms & Validation:** React Hook Form, Zod
- **Charts & Icons:** Chart.js (`react-chartjs-2`), Lucide React
- **Dates:** `date-fns`
- **Backend / Persistence:** Firebase Authentication & Cloud Firestore (modular SDK) with automatic **Local Demo Mode** (`localStorage`) fallback when Firebase env variables are not configured.

---

## Architecture Overview

```text
src/
├── config/businesses/          # Centralized Business Configuration System
│   ├── grocery.ts
│   ├── stationery.ts
│   ├── boutique.ts
│   ├── pharmacy.ts
│   └── index.ts
├── data/
│   └── seedData.ts             # Consistent INR sample data for all 4 business types
├── services/
│   ├── firebase.ts             # Optional modular Firebase initialization
│   └── dataService.ts          # Unified abstraction (Firestore transactions + Demo localStorage)
├── context/
│   ├── AppContext.tsx          # Auth, workspace state, alerts & mutations
│   └── ToastContext.tsx        # Toast notifications
├── utils/
│   ├── format.ts               # Currency, date, CSV export & ID helpers
│   ├── inventory.ts            # Variant sums, FEFO eligible batches, status helpers
│   └── intelligence.ts         # Rule-based depletion, reorder, seasonal & alert engine
├── components/
│   ├── BrandLogo.tsx           # Geometric V monogram & wordmark
│   ├── BusinessIcon.tsx
│   ├── AppLayout.tsx           # Deep forest sidebar, top bar, notifications & demo switcher
│   ├── Charts.tsx              # Chart.js themed wrappers
│   ├── ProductFormModal.tsx    # Business-aware add/edit form + variant & batch editors
│   └── UI.tsx                  # Reusable cards, badges, modals, dialogs, empty states
└── pages/
    ├── LandingPage.tsx
    ├── RegisterPage.tsx
    ├── LoginPage.tsx
    ├── DashboardPage.tsx
    ├── InventoryPage.tsx
    ├── SalesPage.tsx
    ├── InsightsPage.tsx
    ├── RestockPage.tsx
    ├── ReportsPage.tsx
    └── SettingsPage.tsx
```

---

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

### Build for Production

```bash
npm run build
npm run preview
```

---

## Demo Mode (Zero Setup Required)

When Firebase environment variables are empty, Vendora automatically runs in **Local Demo Mode**, clearly indicated in the sidebar and top bar.

- Data persists in your browser's `localStorage` (not cloud-synced).
- Each business workspace is strictly isolated (`demo_biz_grocery`, `demo_biz_stationery`, `demo_biz_boutique`, `demo_biz_pharmacy`).
- Use the top-bar **Demo Switcher** or sign in with password **`demo1234`**:
  - Grocery: `grocery@vendora.demo` (*GreenBasket Kirana*)
  - Stationery: `stationery@vendora.demo` (*PaperCraft Stationery*)
  - Boutique: `boutique@vendora.demo` (*Atelier Loom Boutique*)
  - Pharmacy: `pharmacy@vendora.demo` (*CareWell Pharmacy*)
- Reset any demo profile back to its original seed data inside **Settings → Reset Demo Data**.

---

## Firebase Setup (Optional Production Mode)

1. Create a Firebase project and enable **Authentication (Email/Password)** and **Cloud Firestore**.
2. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
3. Fill in your web app credentials:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
4. Deploy the included security rules (`firestore.rules`) to enforce strict per-owner isolation and append-only sales/stock-movement ledgers.

---

## Firestore Data Model

```text
users/{userId}
  - id, name, email, phone, businessId, businessType, createdAt

businesses/{businessId}
  - id, ownerId, ownerName, shopName, businessType, settings, onboarding, createdAt

businesses/{businessId}/products/{productId}
  - name, sku, category, sellingPrice, purchaseCost, quantity, minimumStock
  - Grocery: expiryDate
  - Stationery: brand, seasonTag
  - Boutique: designStyle, variants[] (independent SKU, size, color, qty)
  - Pharmacy: genericName, strength, batches[] (batchNumber, qty, expiryDate, purchaseDate, purchaseCost)

businesses/{businessId}/sales/{saleId}
  - invoiceNumber, items[] (immutable snapshots), subtotal, discount, total, paymentMethod, createdAt

businesses/{businessId}/stockMovements/{movementId}
  - productId, movementType, quantityDelta, previousQuantity, newQuantity, referenceId, createdAt
```

---

## Screenshots

- *Landing Page & Four Business Selector* (placeholder)
- *Grocery Dashboard — Expiry Watch & Stockout Radar* (placeholder)
- *Boutique — Size × Color Variant Inventory* (placeholder)
- *Pharmacy — Batch Management & FEFO Deduction* (placeholder)
- *Stationery — Seasonal Demand Insights* (placeholder)

---

## Future Improvements

- Barcode scanner input via device camera on Inventory & Sales screens
- Purchase order generation & supplier directory
- Multi-staff roles and permissions
- Automated daily digest emails via Cloud Functions
- Print-ready thermal receipt layout for completed sales
