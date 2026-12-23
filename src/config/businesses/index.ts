import { BusinessConfig, BusinessType } from '../../types';

export const COMMON_BUSINESS_TYPES: string[] = [
  'General Retail Store',
  'Grocery / Supermarket',
  'Stationery & Books',
  'Clothing & Apparel',
  'Pharmacy & Healthcare',
  'Electronics & Appliances',
  'Hardware & Tools',
  'Cosmetics & Personal Care',
  'Food & Bakery',
];

export const COMMON_CATEGORIES: string[] = [
  'General Merchandise',
  'Daily Essentials',
  'Food & Beverages',
  'Personal Care',
  'Apparel & Accessories',
  'Electronics & Accessories',
  'Stationery & Office',
  'Health & Wellness',
  'Home & Kitchen',
  'Hardware & Supplies',
  'Other',
];

export const COMMON_UNITS: string[] = [
  'pcs',
  'kg',
  'g',
  'litre',
  'ml',
  'pack',
  'box',
  'dozen',
  'bottle',
  'strip',
  'set',
  'bundle',
  'ream',
  'pair',
  'meter',
  'roll',
  'carton',
];

export function createCommonConfig(businessType: BusinessType = 'General Retail Store'): BusinessConfig {
  const label = businessType?.trim() || 'General Retail Store';
  return {
    type: label,
    label,
    shortLabel: label,
    tagline: 'Smart inventory, sales & restock intelligence',
    description: 'Manage products, stock levels, sales, expiry dates, and restock planning in one unified workspace.',
    highlights: [
      'Real-time stock & expiry tracking',
      'Sales recording with oversell protection',
      'Rule-based stockout radar & reorder planner',
    ],
    accentBadge: label,
    productNoun: 'Product',
    productNounPlural: 'Products',
    supportsExpiry: true,
    supportsVariants: false,
    supportsBatches: false,
    supportsSeasons: false,
    supportsBulk: true,
    categories: COMMON_CATEGORIES,
    defaultUnits: COMMON_UNITS,
    productFields: [
      'name',
      'sku',
      'category',
      'brand',
      'sellingPrice',
      'purchaseCost',
      'quantity',
      'minimumStock',
      'unit',
      'supplier',
      'expiryDate',
    ],
    dashboardWidgets: [
      'expiry_watch',
      'fast_moving',
      'stockout_radar',
      'revenue_trend',
      'recent_sales',
      'attention_summary',
    ],
    insightTypes: [
      'stockout_radar',
      'smart_reorder',
      'fast_moving',
      'dead_stock',
      'expiry_risk',
    ],
    alertTypes: ['expired', 'expiring_soon', 'out_of_stock', 'low_stock', 'slow_moving'],
    defaultSettings: {
      currency: 'INR',
      defaultMinStock: 10,
      targetCoverDays: 14,
      expiryAlertDays: 14,
      slowMovingDays: 14,
    },
    demoShopName: 'My Store',
    demoOwnerName: 'Store Owner',
    demoEmail: '',
  };
}

export const BUSINESS_LIST: BusinessConfig[] = [];

export function getBusinessConfig(type: BusinessType): BusinessConfig {
  return createCommonConfig(type);
}
