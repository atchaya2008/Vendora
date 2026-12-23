# Vendora

**Know your stock. Own your growth.**

Vendora is a business-adaptive inventory intelligence and retail management platform designed for small businesses. It brings inventory, sales, stock monitoring and business insights into one unified workspace while adapting its workflows to the operational needs of different retail businesses.

Rather than forcing every retailer into the same generic inventory system, Vendora uses a centralized business configuration architecture to provide four specialized retail experiences.

**One platform. Four specialized business experiences.**

---

## Overview

Different retail businesses face different inventory challenges.

- **Grocery & Kirana Stores:** Manage perishable products, expiry dates, fast-moving inventory and stock shortages.
- **Stationery Shops:** Handle bulk restocking, product brands and seasonal demand patterns.
- **Clothing Boutiques:** Track independent stock across size and colour combinations.
- **Pharmacies:** Organize medicine batches, monitor expiry dates and enforce earliest-expiry-first inventory deduction.

Vendora adapts its product fields, inventory workflows, alerts, dashboards, sales validation and analytics according to the business type selected during registration.

## Specialized Business Experiences

| Business Type | Inventory Model | Specialized Capabilities |
|---|---|---|
| Grocery / Kirana | Expiry dates, units and suppliers | Expiry Watch, Stockout Radar, Fast-Moving and Dead Stock Detection |
| Stationery | Brands, units and seasonal tags | Seasonal Demand Analysis, Bulk Stock Adjustment, Slow-Moving Stock Detection |
| Clothing Boutique | Designs and independent size × colour variants | Variant-Level SKUs, Stock Tracking, Best-Selling Sizes, Popular Designs |
| Pharmacy | Generic names, strengths and batch inventory | FEFO Deduction, Expired-Batch Sale Prevention, Batch-Level Reordering |

**Pharmacy scope:** Vendora provides inventory management functionality only. It does not offer medical advice, prescriptions or clinical recommendations.

---

## Features

### 1. Registration & Business Onboarding
- Business-specific registration and workspace initialization.
- Form validation using React Hook Form and Zod.
- Business type selection during registration.
- Automatic workspace configuration.
- Three-step onboarding checklist.

### 2. Adaptive Dashboard
- Real-time business metrics calculated from stored inventory and sales.
- Revenue trends over the previous 14 days.
- Dynamic *What Needs Attention* summaries.
- Stock availability and expiry monitoring.
- Restock recommendations.
- Recent sales and best-selling product rankings.

### 3. Unified Inventory Management
- Create, update, search, filter and manage products.
- Category, stock-status, seasonal and variant-based filtering.
- Stock adjustments with confirmation.
- Stock movement history.
- Minimum-stock threshold configuration.
- Specialized inventory handling for all four business types.
- Independent boutique variant and pharmacy batch management.

### 4. Sales & Billing
- POS-style multi-product sales recording.
- Subtotal and discount calculations.
- Overselling prevention.
- Duplicate-submission protection.
- Expired pharmacy batch sale prevention.
- Immutable product, variant and batch snapshots.
- Automatic inventory deduction after successful sale recording.

### 5. Inventory Intelligence

Vendora uses transparent, rule-based calculations to generate actionable inventory insights.

**Stock Depletion Radar**

Estimates how long current eligible stock will last.

`Days Remaining = Current Eligible Stock / Average Daily Sales`

**Smart Reorder Assistant**

Calculates recommended replenishment quantities.

`Target Stock = Average Daily Sales × Target Cover Days`

`Reorder Quantity = max(0, Target Stock − Current Stock)`

When sales history is unavailable, the system uses configured minimum-stock thresholds as a fallback.

**Additional insights**
- Fast-moving products.
- Slow-moving and dead-stock detection.
- Stockout risk identification.
- Expiry monitoring.
- Seasonal demand comparisons for stationery.
- Best-selling sizes and popular designs for boutiques.
- Batch-aware stock depletion and replenishment for pharmacies.

*Vendora's current intelligence engine uses explainable, rule-based logic rather than claiming unimplemented AI or machine learning capabilities.*

### 6. Reports & Data Export
- Daily, weekly and monthly revenue summaries.
- Gross profit estimates.
- Best-selling product rankings.
- Low-stock exception reports.
- Revenue performance charts.
- CSV exports for inventory and sales data.

### 7. Business Settings
- Business profile management.
- Currency configuration, with INR (₹) as the default.
- Minimum-stock threshold.
- Target stock coverage days.
- Expiry alert window.
- Slow-moving stock detection period.
- Demo workspace data reset.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, TypeScript, Vite 6 |
| Styling | Tailwind CSS 3 |
| Routing | React Router 6 |
| Forms | React Hook Form |
| Validation | Zod |
| Charts | Chart.js, react-chartjs-2 |
| Icons | Lucide React |
| Date Utilities | date-fns |
| Authentication | Firebase Authentication |
| Cloud Database | Cloud Firestore |
| Local Persistence | Browser localStorage |

### Architecture

Vendora follows a centralized business configuration architecture. Each business type defines its specialized inventory fields, validation rules, workflows and intelligence capabilities while sharing common application modules.

```text
src/
├── config/
│   └── businesses/
│       ├── grocery.ts
│       ├── stationery.ts
│       ├── boutique.ts
│       ├── pharmacy.ts
│       └── index.ts
│
├── data/
│   └── seedData.ts
│
├── services/
│   ├── firebase.ts
│   └── dataService.ts
│
├── context/
│   ├── AppContext.tsx
│   ├── I18nContext.tsx
│   └── ToastContext.tsx
│
├── utils/
│   ├── format.ts
│   ├── inventory.ts
│   └── intelligence.ts
│
├── components/
│   ├── BrandLogo.tsx
│   ├── BusinessIcon.tsx
│   ├── AppLayout.tsx
│   ├── Charts.tsx
│   ├── ProductFormModal.tsx
│   └── UI.tsx
│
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

### Prerequisites
- Node.js
- npm

### Installation

```bash
git clone https://github.com/atchaya2008/Vendora.git
cd Vendora
npm install
npm run dev
```

Open the local development server at:

`http://localhost:5173`

### Production Build

```bash
npm run build
npm run preview
```

---

## Demo Mode

Vendora supports a local demo environment that works without Firebase credentials.

When the required Firebase environment variables are not configured, the application automatically switches to Local Demo Mode.

**Demo characteristics**
- Data is stored in browser `localStorage`.
- Demo workspaces are isolated by business type.
- Changes persist within the same browser.
- Demo data can be restored through Settings.

### Available Demo Workspaces

| Business | Demo Account | Store |
|---|---|---|
| Grocery | `grocery@vendora.demo` | GreenBasket Kirana |
| Stationery | `stationery@vendora.demo` | PaperCraft Stationery |
| Boutique | `boutique@vendora.demo` | Atelier Loom Boutique |
| Pharmacy | `pharmacy@vendora.demo` | CareWell Pharmacy |

**Demo password:** `demo1234`

You can switch between demo businesses using the top-bar Demo Switcher.

> Local Demo Mode is intended for demonstration and testing. Its data is browser-specific and is not synchronized to the cloud.

---

## Firebase Configuration

Firebase provides the optional cloud-backed authentication and persistence environment.

### 1. Create a Firebase Project

Create a project in the [Firebase Console](https://console.firebase.google.com/).

Enable:
- Authentication → Email/Password
- Cloud Firestore

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and provide your Firebase web application credentials.

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

### 3. Configure Firestore Security

Deploy the included `firestore.rules` file to enforce the intended per-owner access restrictions and protect sales and stock movement records.

Review the rules against your actual application workflows before using real business data.

---

## Firestore Data Structure

Vendora organizes business information using a business-scoped Firestore structure.

```text
users/{userId}
  ├── id
  ├── name
  ├── email
  ├── phone
  ├── businessId
  └── businessType

businesses/{businessId}
  ├── id
  ├── ownerId
  ├── ownerName
  ├── shopName
  ├── businessType
  ├── settings
  ├── onboarding
  └── createdAt

businesses/{businessId}/products/{productId}
  ├── name
  ├── sku
  ├── category
  ├── sellingPrice
  ├── purchaseCost
  ├── quantity
  └── minimumStock

businesses/{businessId}/sales/{saleId}
  ├── invoiceNumber
  ├── items[]
  ├── subtotal
  ├── discount
  ├── total
  ├── paymentMethod
  └── createdAt

businesses/{businessId}/stockMovements/{movementId}
  ├── productId
  ├── movementType
  ├── quantityDelta
  ├── previousQuantity
  ├── newQuantity
  ├── referenceId
  └── createdAt
```

Specialized product attributes are maintained according to the selected business configuration, including boutique variants and pharmacy batches.

---

## Project Screenshots

Screenshots and product demonstrations can be added here.

| Screen | Description |
|---|---|
| Landing Page | Platform introduction and business selector |
| Grocery Dashboard | Expiry Watch and Stockout Radar |
| Stationery Dashboard | Seasonal inventory insights |
| Boutique Inventory | Size × Colour variant management |
| Pharmacy Inventory | Batch management and FEFO deduction |

---

## Roadmap

Planned improvements include:

- Camera-based barcode scanning for inventory and billing.
- Purchase order generation.
- Supplier directory and management.
- Multi-staff access and role-based permissions.
- Automated daily business summary emails using Firebase Cloud Functions.
- Print-ready thermal receipts.
- Further multilingual coverage and localization.
- Expanded business intelligence and reporting capabilities.

---

## Project Status

Vendora is an evolving retail management platform. Its current implementation includes four specialized business experiences, inventory management, sales recording, rule-based intelligence, reporting and configurable business settings.

Future development focuses on improving operational workflows, localization, integrations and the overall retail management experience.

---

**Vendora — Know your stock. Own your growth.**
