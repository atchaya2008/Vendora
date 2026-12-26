Vendora

Know your stock. Own your growth.

Vendora is a business-adaptive inventory intelligence and retail management platform designed for small businesses. It unifies inventory management, sales tracking, stock monitoring, reporting, and business insights in one workspace.

Unlike generic inventory systems, Vendora adapts its workflows and capabilities to the operational needs of four different retail business types.

One platform. Four specialized business experiences.

---

Overview

Vendora supports four specialized retail experiences:

Business Type| Specialized Capabilities
Grocery / Kirana| Expiry tracking, stockout alerts, fast-moving and dead-stock detection
Stationery| Brand management, bulk restocking, seasonal demand analysis
Clothing Boutique| Independent size × colour variants, variant-level stock tracking, best-selling sizes
Pharmacy| Medicine batch management, FEFO inventory deduction, expiry monitoring

Each business type has its own inventory configuration, validation rules, workflows, dashboard insights, and sales handling.

Pharmacy scope: Vendora provides inventory management functionality only. It does not offer medical advice, prescriptions, or clinical recommendations.

---

Features

1. Business Registration & Onboarding

- Business-specific registration and workspace initialization.
- Business type selection and automatic configuration.
- Form validation using React Hook Form and Zod.
- Three-step onboarding checklist.

2. Adaptive Dashboard

- Real-time inventory and sales metrics.
- Revenue trends over the previous 14 days.
- Dynamic stock alerts and expiry monitoring.
- Restock recommendations.
- Recent sales and best-selling products.
- Business-specific insights.

3. Inventory Management

- Add, update, search, filter, and manage products.
- Category and stock-status filtering.
- Minimum-stock threshold configuration.
- Stock adjustments and movement history.
- Boutique size × colour variant management.
- Pharmacy batch-level inventory management.
- Expiry and seasonal stock monitoring.

4. Sales & Billing

- POS-style multi-product sales recording.
- Automatic subtotal and discount calculations.
- Overselling prevention.
- Duplicate-submission protection.
- Automatic inventory deduction.
- Expired pharmacy batch sale prevention.
- Immutable product, variant, and batch snapshots.

5. Inventory Intelligence

Vendora uses transparent, rule-based calculations to generate actionable business insights.

Stock Depletion Radar

Estimates how long the current eligible inventory will last.

"Days Remaining = Current Eligible Stock / Average Daily Sales"

Smart Reorder Assistant

Calculates recommended replenishment quantities.

"Target Stock = Average Daily Sales × Target Cover Days"

"Reorder Quantity = max(0, Target Stock − Current Stock)"

When sales history is unavailable, configured minimum-stock thresholds provide a fallback.

Additional insights include:

- Fast-moving and slow-moving products.
- Dead-stock detection.
- Stockout risk identification.
- Expiry monitoring.
- Seasonal demand analysis for stationery.
- Best-selling sizes and popular designs for boutiques.
- Batch-aware stock depletion for pharmacies.

The current intelligence engine uses explainable, rule-based logic rather than claiming unimplemented AI or machine learning capabilities.

6. Reports & Analytics

- Daily, weekly, and monthly revenue summaries.
- Gross profit estimates.
- Best-selling product rankings.
- Low-stock reports.
- Revenue performance charts.
- Inventory and sales CSV exports.

7. Business Settings

- Business profile management.
- Currency configuration (INR ₹ by default).
- Minimum-stock threshold.
- Target stock coverage days.
- Expiry alert window.
- Slow-moving stock detection period.
- Demo workspace data reset.

---

Technology Stack

Layer| Technologies
Frontend| React 18, TypeScript, Vite 6
Styling| Tailwind CSS 3
Routing| React Router 6
Forms & Validation| React Hook Form, Zod
Charts| Chart.js, react-chartjs-2
Icons| Lucide React
Date Utilities| date-fns
Authentication| Firebase Authentication
Cloud Database| Cloud Firestore
Local Persistence| Browser localStorage

---

Architecture

Vendora follows a centralized business configuration architecture.

Each business type defines its specialized inventory fields, validation rules, workflows, and intelligence capabilities while sharing common application modules.

This approach enables four distinct retail experiences without duplicating the entire application.

---

Getting Started

Prerequisites

- Node.js
- npm

Installation

git clone https://github.com/atchaya2008/Vendora.git
cd Vendora
npm install
npm run dev

Open "http://localhost:5173" in your browser.

Production Build

npm run build
npm run preview

---

Demo Mode

Vendora includes a Local Demo Mode that works without Firebase credentials.

When Firebase environment variables are unavailable, the application automatically switches to local persistence using browser "localStorage".

Demo Credentials

Business| Demo Email| Store
Grocery| "grocery@vendora.demo"| GreenBasket Kirana
Stationery| "stationery@vendora.demo"| PaperCraft Stationery
Boutique| "boutique@vendora.demo"| Atelier Loom Boutique
Pharmacy| "pharmacy@vendora.demo"| CareWell Pharmacy

Password for all accounts: "demo1234"

Use the top-bar Demo Switcher to explore different business experiences.

«Demo data is browser-specific and is not synchronized to the cloud. You can restore the original demo data through Settings.»

---

Firebase Configuration

Firebase provides optional cloud-backed authentication and data persistence.

1. Create a project in the "Firebase Console" (https://console.firebase.google.com/).
2. Enable Email/Password Authentication.
3. Enable Cloud Firestore.
4. Copy ".env.example" to ".env".
5. Configure the following environment variables:

VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=

6. Deploy the included "firestore.rules" and review the security rules against your application workflows before using real business data.

---

Roadmap

Planned improvements include:

- Camera-based barcode scanning for inventory and billing.
- Purchase order generation.
- Supplier directory and management.
- Multi-staff access and role-based permissions.
- Automated daily business summary emails.
- Print-ready thermal receipts.
- Expanded multilingual support.
- Advanced business intelligence and reporting.

---

Project Status

Vendora is an evolving retail management platform with four specialized business experiences, inventory management, sales recording, rule-based intelligence, reporting, and configurable business settings.

Future development focuses on improving retail workflows, integrations, localization, and business intelligence.

---

Vendora — Know your stock. Own your growth.
