export type BusinessType = string;

export type CurrencyCode =
  | 'INR'
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'AED'
  | 'SGD'
  | 'AUD'
  | 'CAD'
  | 'JPY';

export interface BusinessSettings {
  currency: CurrencyCode;
  defaultMinStock: number;
  targetCoverDays: number;
  expiryAlertDays: number;
  slowMovingDays: number;
}

export interface OnboardingProgress {
  addedProduct: boolean;
  recordedSale: boolean;
  reviewedInsights: boolean;
  dismissed?: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone?: string;
  businessId: string;
  businessType: BusinessType;
  createdAt: string;
  isDemo?: boolean;
}

export interface BusinessProfile {
  id: string;
  ownerId: string;
  ownerName: string;
  shopName: string;
  contactNumber?: string;
  email: string;
  businessType: BusinessType;
  settings: BusinessSettings;
  onboarding: OnboardingProgress;
  createdAt: string;
  isDemo?: boolean;
}

export interface ProductVariant {
  id: string;
  sku: string;
  color: string;
  size: string;
  quantity: number;
  minimumStock: number;
  sellingPrice?: number;
  purchaseCost?: number;
}

export interface ProductBatch {
  id: string;
  batchNumber: string;
  quantity: number;
  expiryDate: string; // YYYY-MM-DD
  purchaseDate: string; // YYYY-MM-DD
  purchaseCost: number;
}

export interface Product {
  id: string;
  businessId: string;
  name: string;
  sku: string;
  category: string;
  sellingPrice: number;
  purchaseCost: number;
  quantity: number; // Derived from variants sum (boutique) or eligible non-expired batches sum (pharmacy)
  minimumStock: number;
  unit?: string;
  supplier?: string;
  // Grocery
  expiryDate?: string; // YYYY-MM-DD
  // Stationery
  brand?: string;
  seasonTag?: string;
  // Boutique
  designStyle?: string;
  variants?: ProductVariant[];
  // Pharmacy
  genericName?: string;
  strength?: string;
  batches?: ProductBatch[];
  // Metadata
  createdAt: string;
  updatedAt: string;
}

export interface BatchDeduction {
  batchId: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
}

export interface SaleItem {
  productId: string;
  productName: string;
  sku: string;
  category: string;
  unitPrice: number;
  costPrice: number;
  quantity: number;
  lineTotal: number;
  // Boutique snapshot
  variantId?: string;
  color?: string;
  size?: string;
  variantLabel?: string;
  // Pharmacy snapshot
  batchDeductions?: BatchDeduction[];
  // Stationery snapshot
  seasonTag?: string;
}

export type PaymentMethod = 'cash' | 'upi' | 'card' | 'bank_transfer' | 'wallet' | 'other';

export interface Sale {
  id: string;
  businessId: string;
  invoiceNumber: string;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  total: number;
  customerName?: string;
  paymentMethod: PaymentMethod;
  note?: string;
  createdAt: string;
}

export type StockMovementType =
  | 'sale'
  | 'restock'
  | 'adjustment'
  | 'initial'
  | 'batch_add'
  | 'bulk_update';

export interface StockMovement {
  id: string;
  businessId: string;
  productId: string;
  productName: string;
  movementType: StockMovementType;
  quantityDelta: number;
  previousQuantity: number;
  newQuantity: number;
  referenceId?: string;
  variantLabel?: string;
  batchNumber?: string;
  note?: string;
  createdAt: string;
}

export type InventoryStatus =
  | 'in_stock'
  | 'low_stock'
  | 'out_of_stock'
  | 'expiring_soon'
  | 'expired';

export interface BusinessFieldDef {
  key: string;
  label: string;
  type: 'text' | 'number' | 'date' | 'select';
  required?: boolean;
  placeholder?: string;
}

export interface BusinessConfig {
  type: BusinessType;
  label: string;
  shortLabel: string;
  tagline: string;
  description: string;
  highlights: string[];
  accentBadge: string;
  productNoun: string;
  productNounPlural: string;
  supportsExpiry: boolean;
  supportsVariants: boolean;
  supportsBatches: boolean;
  supportsSeasons: boolean;
  supportsBulk: boolean;
  categories: string[];
  defaultUnits: string[];
  seasonTags?: string[];
  sizeOptions?: string[];
  colorOptions?: string[];
  productFields: string[];
  dashboardWidgets: string[];
  insightTypes: string[];
  alertTypes: string[];
  defaultSettings: BusinessSettings;
  demoShopName: string;
  demoOwnerName: string;
  demoEmail: string;
}

export interface AlertItem {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  category: 'out_of_stock' | 'low_stock' | 'expiring_soon' | 'expired' | 'slow_moving' | 'variant_low' | 'batch_expiring';
  title: string;
  description: string;
  productId: string;
  productName: string;
  variantId?: string;
  batchId?: string;
  meta?: string;
  actionRoute: string;
}

export interface DepletionEstimate {
  productId: string;
  productName: string;
  sku: string;
  category: string;
  variantId?: string;
  variantLabel?: string;
  currentStock: number;
  minimumStock: number;
  unitsSold: number;
  periodDays: number;
  avgDailySales: number;
  daysRemaining: number | null; // null when avgDailySales === 0
  estimatedStockoutDate: string | null;
  status: 'out_of_stock' | 'critical' | 'warning' | 'healthy' | 'no_sales';
  unitLabel: string;
  hasExpiredStockExcluded?: boolean;
}

export interface ReorderRecommendation {
  productId: string;
  productName: string;
  sku: string;
  category: string;
  variantId?: string;
  variantLabel?: string;
  currentStock: number;
  minimumStock: number;
  avgDailySales: number;
  targetStock: number;
  daysRemaining: number | null;
  recommendedQty: number;
  estimatedCost: number;
  unitCost: number;
  reason: string;
  basis: 'velocity' | 'threshold';
  priority: 'critical' | 'high' | 'medium';
  hasExpiredWarning?: boolean;
}

export interface TopProductStat {
  productId: string;
  productName: string;
  sku: string;
  category: string;
  unitsSold: number;
  revenue: number;
  profit: number;
  variantBreakdown?: string;
}

export interface SlowMoverStat {
  productId: string;
  productName: string;
  sku: string;
  category: string;
  currentStock: number;
  stockValue: number;
  unitsSold: number;
  daysSinceAdded: number;
  variantLabel?: string;
  lastSoldAt: string | null;
}

export interface SeasonStat {
  seasonTag: string;
  productCount: number;
  recentUnits: number;
  previousUnits: number;
  recentRevenue: number;
  changePct: number | null; // null if insufficient historical data
  hasSufficientHistory: boolean;
}

export interface SizeStat {
  size: string;
  unitsSold: number;
  revenue: number;
  currentStock: number;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
}
