import {
  BusinessType,
  InventoryStatus,
  Product,
  ProductBatch,
  ProductVariant,
} from '../types';
import { daysUntil } from './format';

/**
 * Pharmacy: check whether a batch is expired (expiryDate strictly before today).
 */
export function isBatchExpired(batch: ProductBatch): boolean {
  const d = daysUntil(batch.expiryDate);
  return d !== null && d < 0;
}

export function isBatchExpiringSoon(batch: ProductBatch, alertDays: number): boolean {
  const d = daysUntil(batch.expiryDate);
  return d !== null && d >= 0 && d <= alertDays;
}

/**
 * Pharmacy: return eligible (non-expired, qty > 0) batches sorted earliest-expiry-first (FEFO).
 */
export function getEligibleBatches(batches: ProductBatch[] = []): ProductBatch[] {
  return batches
    .filter((b) => !isBatchExpired(b) && b.quantity > 0)
    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
}

export function getExpiredBatches(batches: ProductBatch[] = []): ProductBatch[] {
  return batches
    .filter((b) => isBatchExpired(b) && b.quantity > 0)
    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
}

export function getTotalVariantQuantity(variants: ProductVariant[] = []): number {
  return variants.reduce((sum, v) => sum + Math.max(0, Number(v.quantity) || 0), 0);
}

export function getEligibleBatchQuantity(batches: ProductBatch[] = []): number {
  return getEligibleBatches(batches).reduce((sum, b) => sum + Math.max(0, Number(b.quantity) || 0), 0);
}

export function getExpiredBatchQuantity(batches: ProductBatch[] = []): number {
  return getExpiredBatches(batches).reduce((sum, b) => sum + Math.max(0, Number(b.quantity) || 0), 0);
}

export function getTotalBatchQuantity(batches: ProductBatch[] = []): number {
  return batches.reduce((sum, b) => sum + Math.max(0, Number(b.quantity) || 0), 0);
}

/**
 * Keep product.quantity synchronized with variants or eligible batches.
 */
export function normalizeProduct(product: Product, businessType: BusinessType): Product {
  if (businessType === 'boutique' && Array.isArray(product.variants)) {
    const qty = getTotalVariantQuantity(product.variants);
    return { ...product, quantity: qty };
  }
  if (businessType === 'pharmacy' && Array.isArray(product.batches)) {
    const eligibleQty = getEligibleBatchQuantity(product.batches);
    return { ...product, quantity: eligibleQty };
  }
  return { ...product, quantity: Math.max(0, Number(product.quantity) || 0) };
}

/**
 * Determine primary display status for a product based on business type rules.
 */
export function getProductStatus(
  product: Product,
  businessType: BusinessType,
  expiryAlertDays = 14
): InventoryStatus {
  // Grocery expiry checks
  if (businessType === 'grocery' && product.expiryDate) {
    const d = daysUntil(product.expiryDate);
    if (d !== null && d < 0 && product.quantity > 0) return 'expired';
    if (d !== null && d >= 0 && d <= expiryAlertDays && product.quantity > 0) {
      return 'expiring_soon';
    }
  }

  // Pharmacy batch expiry checks
  if (businessType === 'pharmacy' && Array.isArray(product.batches)) {
    const eligibleQty = getEligibleBatchQuantity(product.batches);
    const hasExpiredWithStock = getExpiredBatches(product.batches).length > 0;
    const hasExpiringSoon = product.batches.some(
      (b) => b.quantity > 0 && isBatchExpiringSoon(b, expiryAlertDays)
    );
    if (eligibleQty === 0) {
      return hasExpiredWithStock ? 'expired' : 'out_of_stock';
    }
    if (eligibleQty <= product.minimumStock) return 'low_stock';
    if (hasExpiringSoon) return 'expiring_soon';
    return 'in_stock';
  }

  // Boutique variant-level checks
  if (businessType === 'boutique' && Array.isArray(product.variants)) {
    const total = getTotalVariantQuantity(product.variants);
    if (total === 0) return 'out_of_stock';
    const anyLow = product.variants.some((v) => v.quantity <= v.minimumStock);
    if (total <= product.minimumStock || anyLow) return 'low_stock';
    return 'in_stock';
  }

  if (product.quantity <= 0) return 'out_of_stock';
  if (product.quantity <= product.minimumStock) return 'low_stock';
  return 'in_stock';
}

export function getVariantStatus(variant: ProductVariant): InventoryStatus {
  if (variant.quantity <= 0) return 'out_of_stock';
  if (variant.quantity <= variant.minimumStock) return 'low_stock';
  return 'in_stock';
}

export function getInventoryStatusMeta(status: InventoryStatus): {
  label: string;
  className: string;
  dotColor: string;
} {
  switch (status) {
    case 'in_stock':
      return {
        label: 'In Stock',
        className: 'bg-emerald-soft text-emerald-hover border border-emerald-brand/20',
        dotColor: 'bg-emerald-brand',
      };
    case 'low_stock':
      return {
        label: 'Low Stock',
        className: 'bg-amber-soft text-amber-text border border-amber-brand/30',
        dotColor: 'bg-amber-brand',
      };
    case 'out_of_stock':
      return {
        label: 'Out of Stock',
        className: 'bg-danger-soft text-danger-text border border-danger/25',
        dotColor: 'bg-danger',
      };
    case 'expiring_soon':
      return {
        label: 'Expiring Soon',
        className: 'bg-amber-soft text-amber-text border border-amber-brand/30',
        dotColor: 'bg-amber-brand',
      };
    case 'expired':
      return {
        label: 'Expired',
        className: 'bg-danger-soft text-danger-text border border-danger/25',
        dotColor: 'bg-danger',
      };
  }
}

export function getInventoryValue(products: Product[], businessType: BusinessType): {
  costValue: number;
  retailValue: number;
  totalUnits: number;
} {
  let costValue = 0;
  let retailValue = 0;
  let totalUnits = 0;

  for (const p of products) {
    if (businessType === 'boutique' && p.variants) {
      for (const v of p.variants) {
        const unitCost = v.purchaseCost ?? p.purchaseCost;
        const unitSell = v.sellingPrice ?? p.sellingPrice;
        costValue += v.quantity * unitCost;
        retailValue += v.quantity * unitSell;
        totalUnits += v.quantity;
      }
    } else if (businessType === 'pharmacy' && p.batches) {
      for (const b of getEligibleBatches(p.batches)) {
        costValue += b.quantity * (b.purchaseCost || p.purchaseCost);
        retailValue += b.quantity * p.sellingPrice;
        totalUnits += b.quantity;
      }
    } else {
      costValue += p.quantity * p.purchaseCost;
      retailValue += p.quantity * p.sellingPrice;
      totalUnits += p.quantity;
    }
  }

  return { costValue, retailValue, totalUnits };
}
