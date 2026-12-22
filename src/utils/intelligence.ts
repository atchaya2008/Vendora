import {
  AlertItem,
  BusinessSettings,
  BusinessType,
  DepletionEstimate,
  Product,
  ReorderRecommendation,
  Sale,
  SeasonStat,
  SizeStat,
  SlowMoverStat,
  TopProductStat,
} from '../types';
import { differenceInCalendarDays, format, parseISO, subDays } from 'date-fns';
import { daysUntil, offsetYMD } from './format';
import {
  getEligibleBatchQuantity,
  getExpiredBatches,
  getExpiredBatchQuantity,
  isBatchExpiringSoon,
} from './inventory';

export function filterSalesInRange(sales: Sale[], days: number, offsetDays = 0): Sale[] {
  const now = new Date();
  const endDate = subDays(now, offsetDays);
  endDate.setHours(23, 59, 59, 999);
  const startDate = subDays(now, offsetDays + days - 1);
  startDate.setHours(0, 0, 0, 0);

  return sales.filter((s) => {
    const dt = parseISO(s.createdAt);
    return dt >= startDate && dt <= endDate;
  });
}

export function getTodaySales(sales: Sale[]): Sale[] {
  const todayStr = format(new Date(), 'yyyy-MM-dd');
  return sales.filter((s) => s.createdAt.slice(0, 10) === todayStr);
}

/**
 * Sum units sold per product (or product::variantId for boutique) in the selected period.
 */
function buildSoldMap(sales: Sale[], byVariant: boolean): Map<string, number> {
  const map = new Map<string, number>();
  for (const s of sales) {
    for (const item of s.items) {
      const key =
        byVariant && item.variantId ? `${item.productId}::${item.variantId}` : item.productId;
      map.set(key, (map.get(key) ?? 0) + item.quantity);
    }
  }
  return map;
}

function getLastSoldMap(sales: Sale[], byVariant: boolean): Map<string, string> {
  const map = new Map<string, string>();
  const sorted = [...sales].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  for (const s of sorted) {
    for (const item of s.items) {
      const key =
        byVariant && item.variantId ? `${item.productId}::${item.variantId}` : item.productId;
      if (!map.has(key)) {
        map.set(key, s.createdAt);
      }
    }
  }
  return map;
}

export function computeDepletionEstimates(
  products: Product[],
  sales: Sale[],
  businessType: BusinessType,
  periodDays = 14
): DepletionEstimate[] {
  const recentSales = filterSalesInRange(sales, periodDays);
  const byVariant = businessType === 'boutique';
  const soldMap = buildSoldMap(recentSales, byVariant);
  const results: DepletionEstimate[] = [];

  for (const p of products) {
    if (byVariant && p.variants && p.variants.length > 0) {
      for (const v of p.variants) {
        const key = `${p.id}::${v.id}`;
        const unitsSold = soldMap.get(key) ?? 0;
        const avgDailySales = periodDays > 0 ? unitsSold / periodDays : 0;
        const currentStock = v.quantity;
        const daysRemaining =
          currentStock <= 0 ? 0 : avgDailySales > 0 ? currentStock / avgDailySales : null;

        let status: DepletionEstimate['status'] = 'healthy';
        if (currentStock <= 0) status = 'out_of_stock';
        else if (avgDailySales === 0) status = 'no_sales';
        else if (daysRemaining !== null && daysRemaining <= 5) status = 'critical';
        else if (daysRemaining !== null && daysRemaining <= 12) status = 'warning';

        results.push({
          productId: p.id,
          productName: p.name,
          sku: v.sku || p.sku,
          category: p.category,
          variantId: v.id,
          variantLabel: `${v.size} / ${v.color}`,
          currentStock,
          minimumStock: v.minimumStock,
          unitsSold,
          periodDays,
          avgDailySales,
          daysRemaining,
          estimatedStockoutDate:
            daysRemaining !== null && currentStock > 0
              ? offsetYMD(Math.floor(daysRemaining))
              : null,
          status,
          unitLabel: p.unit || 'pcs',
        });
      }
    } else {
      const unitsSold = soldMap.get(p.id) ?? 0;
      const avgDailySales = periodDays > 0 ? unitsSold / periodDays : 0;
      const currentStock =
        businessType === 'pharmacy' && p.batches
          ? getEligibleBatchQuantity(p.batches)
          : p.quantity;
      const expiredExcluded =
        businessType === 'pharmacy' && p.batches
          ? getExpiredBatchQuantity(p.batches) > 0
          : false;
      const daysRemaining =
        currentStock <= 0 ? 0 : avgDailySales > 0 ? currentStock / avgDailySales : null;

      let status: DepletionEstimate['status'] = 'healthy';
      if (currentStock <= 0) status = 'out_of_stock';
      else if (avgDailySales === 0) status = 'no_sales';
      else if (daysRemaining !== null && daysRemaining <= 5) status = 'critical';
      else if (daysRemaining !== null && daysRemaining <= 12) status = 'warning';

      results.push({
        productId: p.id,
        productName: p.name,
        sku: p.sku,
        category: p.category,
        currentStock,
        minimumStock: p.minimumStock,
        unitsSold,
        periodDays,
        avgDailySales,
        daysRemaining,
        estimatedStockoutDate:
          daysRemaining !== null && currentStock > 0
            ? offsetYMD(Math.floor(daysRemaining))
            : null,
        status,
        unitLabel: p.unit || 'pcs',
        hasExpiredStockExcluded: expiredExcluded,
      });
    }
  }

  return results.sort((a, b) => {
    const order = { out_of_stock: 0, critical: 1, warning: 2, healthy: 3, no_sales: 4 };
    if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
    if (a.daysRemaining !== null && b.daysRemaining !== null) {
      return a.daysRemaining - b.daysRemaining;
    }
    return b.avgDailySales - a.avgDailySales;
  });
}

export function computeReorderRecommendations(
  products: Product[],
  sales: Sale[],
  businessType: BusinessType,
  targetCoverDays: number,
  periodDays = 14
): ReorderRecommendation[] {
  const estimates = computeDepletionEstimates(products, sales, businessType, periodDays);
  const productMap = new Map(products.map((p) => [p.id, p]));
  const recs: ReorderRecommendation[] = [];

  for (const est of estimates) {
    const p = productMap.get(est.productId);
    if (!p) continue;

    let unitCost = p.purchaseCost;
    if (businessType === 'boutique' && est.variantId && p.variants) {
      const v = p.variants.find((x) => x.id === est.variantId);
      if (v?.purchaseCost != null) unitCost = v.purchaseCost;
    }

    let basis: 'velocity' | 'threshold' = 'velocity';
    let targetStock = 0;
    let recommendedQty = 0;
    let reason = '';

    if (est.avgDailySales > 0) {
      targetStock = Math.ceil(est.avgDailySales * targetCoverDays);
      // Respect minimum stock floor if higher
      if (targetStock < est.minimumStock) {
        targetStock = est.minimumStock * 2;
      }
      recommendedQty = Math.max(0, targetStock - est.currentStock);
      if (recommendedQty > 0) {
        const daysLabel =
          est.daysRemaining !== null ? `${Math.floor(est.daysRemaining)} days left` : 'out of stock';
        reason = `Selling ${est.avgDailySales.toFixed(1)} ${est.unitLabel}/day (${est.currentStock === 0 ? 'out of stock' : daysLabel}). Restock to cover ${targetCoverDays} days.`;
      }
    } else if (est.currentStock <= est.minimumStock) {
      basis = 'threshold';
      targetStock = Math.max(est.minimumStock * 2, est.minimumStock + 1);
      recommendedQty = Math.max(0, targetStock - est.currentStock);
      reason = `Below minimum threshold (${est.currentStock}/${est.minimumStock} ${est.unitLabel}). No recent sales history — using threshold fallback.`;
    }

    if (recommendedQty <= 0) continue;

    if (est.hasExpiredStockExcluded) {
      reason += ' Expired batches excluded from eligible stock.';
    }

    let priority: ReorderRecommendation['priority'] = 'medium';
    if (est.currentStock <= 0 || (est.daysRemaining !== null && est.daysRemaining <= 4)) {
      priority = 'critical';
    } else if (
      est.currentStock <= est.minimumStock ||
      (est.daysRemaining !== null && est.daysRemaining <= 10)
    ) {
      priority = 'high';
    }

    recs.push({
      productId: est.productId,
      productName: est.productName,
      sku: est.sku,
      category: est.category,
      variantId: est.variantId,
      variantLabel: est.variantLabel,
      currentStock: est.currentStock,
      minimumStock: est.minimumStock,
      avgDailySales: est.avgDailySales,
      targetStock,
      daysRemaining: est.daysRemaining,
      recommendedQty,
      estimatedCost: recommendedQty * unitCost,
      unitCost,
      reason,
      basis,
      priority,
      hasExpiredWarning: est.hasExpiredStockExcluded,
    });
  }

  return recs.sort((a, b) => {
    const pOrder = { critical: 0, high: 1, medium: 2 };
    if (pOrder[a.priority] !== pOrder[b.priority]) return pOrder[a.priority] - pOrder[b.priority];
    return b.avgDailySales - a.avgDailySales;
  });
}

export function computeTopProducts(
  sales: Sale[],
  products: Product[],
  periodDays = 30
): TopProductStat[] {
  const recent = filterSalesInRange(sales, periodDays);
  const productMap = new Map(products.map((p) => [p.id, p]));
  const map = new Map<
    string,
    {
      productId: string;
      productName: string;
      sku: string;
      category: string;
      unitsSold: number;
      revenue: number;
      profit: number;
      variants: Map<string, number>;
    }
  >();

  for (const s of recent) {
    for (const item of s.items) {
      const existing = map.get(item.productId) ?? {
        productId: item.productId,
        productName: productMap.get(item.productId)?.name ?? item.productName,
        sku: item.sku,
        category: item.category,
        unitsSold: 0,
        revenue: 0,
        profit: 0,
        variants: new Map<string, number>(),
      };
      existing.unitsSold += item.quantity;
      existing.revenue += item.lineTotal;
      existing.profit += (item.unitPrice - item.costPrice) * item.quantity;
      if (item.variantLabel) {
        existing.variants.set(
          item.variantLabel,
          (existing.variants.get(item.variantLabel) ?? 0) + item.quantity
        );
      }
      map.set(item.productId, existing);
    }
  }

  return [...map.values()]
    .map((entry) => {
      const topVar = [...entry.variants.entries()].sort((a, b) => b[1] - a[1])[0];
      return {
        productId: entry.productId,
        productName: entry.productName,
        sku: entry.sku,
        category: entry.category,
        unitsSold: entry.unitsSold,
        revenue: entry.revenue,
        profit: entry.profit,
        variantBreakdown: topVar ? `Top: ${topVar[0]} (${topVar[1]})` : undefined,
      };
    })
    .sort((a, b) => b.unitsSold - a.unitsSold);
}

export function computeSlowMovers(
  products: Product[],
  sales: Sale[],
  businessType: BusinessType,
  slowMovingDays = 14
): SlowMoverStat[] {
  const recent = filterSalesInRange(sales, slowMovingDays);
  const byVariant = businessType === 'boutique';
  const soldMap = buildSoldMap(recent, byVariant);
  const lastSoldMap = getLastSoldMap(sales, byVariant);
  const today = new Date();
  const minAgeDays = Math.min(7, Math.floor(slowMovingDays / 2));
  const results: SlowMoverStat[] = [];

  for (const p of products) {
    const daysSinceAdded = Math.max(0, differenceInCalendarDays(today, parseISO(p.createdAt)));
    // Avoid mislabeling brand-new products as dead/slow stock
    if (daysSinceAdded < minAgeDays) continue;

    if (byVariant && p.variants && p.variants.length > 0) {
      for (const v of p.variants) {
        if (v.quantity <= 0) continue;
        const key = `${p.id}::${v.id}`;
        const unitsSold = soldMap.get(key) ?? 0;
        if (unitsSold <= 1) {
          results.push({
            productId: p.id,
            productName: p.name,
            sku: v.sku || p.sku,
            category: p.category,
            currentStock: v.quantity,
            stockValue: v.quantity * (v.purchaseCost ?? p.purchaseCost),
            unitsSold,
            daysSinceAdded,
            variantLabel: `${v.size} / ${v.color}`,
            lastSoldAt: lastSoldMap.get(key) ?? null,
          });
        }
      }
    } else {
      const currentStock =
        businessType === 'pharmacy' && p.batches
          ? getEligibleBatchQuantity(p.batches)
          : p.quantity;
      if (currentStock <= 0) continue;
      const unitsSold = soldMap.get(p.id) ?? 0;
      if (unitsSold <= 2) {
        results.push({
          productId: p.id,
          productName: p.name,
          sku: p.sku,
          category: p.category,
          currentStock,
          stockValue: currentStock * p.purchaseCost,
          unitsSold,
          daysSinceAdded,
          lastSoldAt: lastSoldMap.get(p.id) ?? null,
        });
      }
    }
  }

  return results.sort((a, b) => a.unitsSold - b.unitsSold || b.stockValue - a.stockValue);
}

export function computeSeasonalStats(
  products: Product[],
  sales: Sale[],
  periodDays = 14
): SeasonStat[] {
  const recentSales = filterSalesInRange(sales, periodDays, 0);
  const previousSales = filterSalesInRange(sales, periodDays, periodDays);

  const productMap = new Map(products.map((p) => [p.id, p]));
  const tagMap = new Map<
    string,
    { productCount: number; recentUnits: number; previousUnits: number; recentRevenue: number }
  >();

  for (const p of products) {
    const tag = p.seasonTag?.trim() || 'Untagged';
    const cur = tagMap.get(tag) ?? {
      productCount: 0,
      recentUnits: 0,
      previousUnits: 0,
      recentRevenue: 0,
    };
    cur.productCount += 1;
    tagMap.set(tag, cur);
  }

  for (const s of recentSales) {
    for (const item of s.items) {
      const tag =
        item.seasonTag?.trim() || productMap.get(item.productId)?.seasonTag?.trim() || 'Untagged';
      const cur = tagMap.get(tag) ?? {
        productCount: 0,
        recentUnits: 0,
        previousUnits: 0,
        recentRevenue: 0,
      };
      cur.recentUnits += item.quantity;
      cur.recentRevenue += item.lineTotal;
      tagMap.set(tag, cur);
    }
  }

  for (const s of previousSales) {
    for (const item of s.items) {
      const tag =
        item.seasonTag?.trim() || productMap.get(item.productId)?.seasonTag?.trim() || 'Untagged';
      const cur = tagMap.get(tag) ?? {
        productCount: 0,
        recentUnits: 0,
        previousUnits: 0,
        recentRevenue: 0,
      };
      cur.previousUnits += item.quantity;
      tagMap.set(tag, cur);
    }
  }

  return [...tagMap.entries()]
    .map(([seasonTag, d]) => {
      const hasSufficientHistory = d.previousUnits > 0;
      const changePct = hasSufficientHistory
        ? Math.round(((d.recentUnits - d.previousUnits) / d.previousUnits) * 100)
        : null;
      return {
        seasonTag,
        productCount: d.productCount,
        recentUnits: d.recentUnits,
        previousUnits: d.previousUnits,
        recentRevenue: d.recentRevenue,
        changePct,
        hasSufficientHistory,
      };
    })
    .sort((a, b) => b.recentUnits - a.recentUnits);
}

export function computeSizeStats(
  products: Product[],
  sales: Sale[],
  periodDays = 30
): SizeStat[] {
  const recent = filterSalesInRange(sales, periodDays);
  const map = new Map<string, { unitsSold: number; revenue: number; currentStock: number }>();

  for (const p of products) {
    for (const v of p.variants ?? []) {
      const cur = map.get(v.size) ?? { unitsSold: 0, revenue: 0, currentStock: 0 };
      cur.currentStock += v.quantity;
      map.set(v.size, cur);
    }
  }

  for (const s of recent) {
    for (const item of s.items) {
      if (!item.size) continue;
      const cur = map.get(item.size) ?? { unitsSold: 0, revenue: 0, currentStock: 0 };
      cur.unitsSold += item.quantity;
      cur.revenue += item.lineTotal;
      map.set(item.size, cur);
    }
  }

  return [...map.entries()]
    .map(([size, d]) => ({ size, ...d }))
    .sort((a, b) => b.unitsSold - a.unitsSold);
}

export function computeAlerts(
  products: Product[],
  sales: Sale[],
  businessType: BusinessType,
  settings: BusinessSettings
): AlertItem[] {
  const alerts: AlertItem[] = [];

  for (const p of products) {
    if (businessType === 'grocery') {
      if (p.expiryDate && p.quantity > 0) {
        const d = daysUntil(p.expiryDate);
        if (d !== null && d < 0) {
          alerts.push({
            id: `exp_${p.id}`,
            severity: 'critical',
            category: 'expired',
            title: `${p.name} has expired`,
            description: `${p.quantity} ${p.unit || 'units'} expired ${Math.abs(d)} day(s) ago (${p.expiryDate}). Remove from shelf.`,
            productId: p.id,
            productName: p.name,
            meta: `Expired`,
            actionRoute: '/inventory',
          });
        } else if (d !== null && d <= settings.expiryAlertDays) {
          alerts.push({
            id: `soon_${p.id}`,
            severity: d <= 3 ? 'critical' : 'warning',
            category: 'expiring_soon',
            title: `${p.name} expiring in ${d === 0 ? 'today' : `${d}d`}`,
            description: `${p.quantity} ${p.unit || 'units'} expire on ${p.expiryDate}. Consider markdown or promo.`,
            productId: p.id,
            productName: p.name,
            meta: d === 0 ? 'Today' : `${d}d left`,
            actionRoute: '/inventory',
          });
        }
      }
      if (p.quantity <= 0) {
        alerts.push({
          id: `oos_${p.id}`,
          severity: 'critical',
          category: 'out_of_stock',
          title: `${p.name} is out of stock`,
          description: `Minimum threshold is ${p.minimumStock} ${p.unit || 'units'}.`,
          productId: p.id,
          productName: p.name,
          actionRoute: '/restock',
        });
      } else if (p.quantity <= p.minimumStock) {
        alerts.push({
          id: `low_${p.id}`,
          severity: 'warning',
          category: 'low_stock',
          title: `${p.name} running low`,
          description: `${p.quantity} remaining (min ${p.minimumStock} ${p.unit || 'units'}).`,
          productId: p.id,
          productName: p.name,
          actionRoute: '/restock',
        });
      }
    } else if (businessType === 'pharmacy') {
      const batches = p.batches ?? [];
      for (const b of getExpiredBatches(batches)) {
        const daysAgo = Math.abs(daysUntil(b.expiryDate) ?? 0);
        alerts.push({
          id: `bexp_${p.id}_${b.id}`,
          severity: 'critical',
          category: 'expired',
          title: `${p.name} — Batch ${b.batchNumber} expired`,
          description: `${b.quantity} ${p.unit || 'units'} expired ${daysAgo}d ago. Blocked from sale automatically.`,
          productId: p.id,
          productName: p.name,
          batchId: b.id,
          meta: 'Blocked',
          actionRoute: '/inventory',
        });
      }
      for (const b of batches) {
        if (b.quantity > 0 && isBatchExpiringSoon(b, settings.expiryAlertDays)) {
          const d = daysUntil(b.expiryDate) ?? 0;
          alerts.push({
            id: `bsoon_${p.id}_${b.id}`,
            severity: d <= 15 ? 'critical' : 'warning',
            category: 'batch_expiring',
            title: `${p.name} — Batch ${b.batchNumber} expiring`,
            description: `${b.quantity} ${p.unit || 'units'} expire in ${d}d (${b.expiryDate}). Prioritized first on sale.`,
            productId: p.id,
            productName: p.name,
            batchId: b.id,
            meta: `${d}d left`,
            actionRoute: '/inventory',
          });
        }
      }
      const eligible = getEligibleBatchQuantity(batches);
      if (eligible <= 0) {
        alerts.push({
          id: `oos_${p.id}`,
          severity: 'critical',
          category: 'out_of_stock',
          title: `${p.name} has zero eligible stock`,
          description: `No non-expired batches available for dispensing.`,
          productId: p.id,
          productName: p.name,
          actionRoute: '/restock',
        });
      } else if (eligible <= p.minimumStock) {
        alerts.push({
          id: `low_${p.id}`,
          severity: 'warning',
          category: 'low_stock',
          title: `${p.name} eligible stock low`,
          description: `${eligible} eligible ${p.unit || 'units'} available (min ${p.minimumStock}).`,
          productId: p.id,
          productName: p.name,
          actionRoute: '/restock',
        });
      }
    } else if (businessType === 'boutique') {
      for (const v of p.variants ?? []) {
        if (v.quantity <= 0) {
          alerts.push({
            id: `voos_${p.id}_${v.id}`,
            severity: 'critical',
            category: 'out_of_stock',
            title: `${p.name} (${v.size} / ${v.color}) sold out`,
            description: `SKU ${v.sku} is out of stock.`,
            productId: p.id,
            productName: p.name,
            variantId: v.id,
            actionRoute: '/restock',
          });
        } else if (v.quantity <= v.minimumStock) {
          alerts.push({
            id: `vlow_${p.id}_${v.id}`,
            severity: 'warning',
            category: 'variant_low',
            title: `${p.name} (${v.size} / ${v.color}) low`,
            description: `Only ${v.quantity} left (min ${v.minimumStock}).`,
            productId: p.id,
            productName: p.name,
            variantId: v.id,
            actionRoute: '/restock',
          });
        }
      }
    } else {
      // Stationery
      if (p.quantity <= 0) {
        alerts.push({
          id: `oos_${p.id}`,
          severity: 'critical',
          category: 'out_of_stock',
          title: `${p.name} is out of stock`,
          description: `Minimum threshold is ${p.minimumStock} ${p.unit || 'units'}.`,
          productId: p.id,
          productName: p.name,
          actionRoute: '/restock',
        });
      } else if (p.quantity <= p.minimumStock) {
        alerts.push({
          id: `low_${p.id}`,
          severity: 'warning',
          category: 'low_stock',
          title: `${p.name} running low`,
          description: `${p.quantity} left (min ${p.minimumStock} ${p.unit || 'units'}).`,
          productId: p.id,
          productName: p.name,
          actionRoute: '/restock',
        });
      }
    }
  }

  // Add top slow-moving alert summary if applicable
  const slowMovers = computeSlowMovers(products, sales, businessType, settings.slowMovingDays);
  if (slowMovers.length > 0) {
    const first = slowMovers[0];
    alerts.push({
      id: 'slow_summary',
      severity: 'info',
      category: 'slow_moving',
      title: `${slowMovers.length} slow-moving ${businessType === 'boutique' ? 'variants' : 'products'} detected`,
      description: `Lowest movement over ${settings.slowMovingDays}d includes ${first.productName}${first.variantLabel ? ` (${first.variantLabel})` : ''}.`,
      productId: first.productId,
      productName: first.productName,
      actionRoute: '/insights',
    });
  }

  const severityOrder = { critical: 0, warning: 1, info: 2 };
  return alerts.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);
}

export function computeAttentionSummary(
  products: Product[],
  sales: Sale[],
  businessType: BusinessType,
  settings: BusinessSettings
): string {
  const alerts = computeAlerts(products, sales, businessType, settings);
  const recs = computeReorderRecommendations(
    products,
    sales,
    businessType,
    settings.targetCoverDays
  );
  const top = computeTopProducts(sales, products, 7)[0];

  const expiredCount = alerts.filter((a) => a.category === 'expired').length;
  const expiringCount = alerts.filter(
    (a) => a.category === 'expiring_soon' || a.category === 'batch_expiring'
  ).length;
  const restockCount = recs.length;

  const parts: string[] = [];

  if (restockCount > 0) {
    const noun =
      businessType === 'boutique'
        ? restockCount === 1
          ? 'variant needs'
          : 'variants need'
        : businessType === 'pharmacy'
          ? restockCount === 1
            ? 'medicine needs'
            : 'medicines need'
          : restockCount === 1
            ? 'product needs'
            : 'products need';
    parts.push(`${restockCount} ${noun} restocking.`);
  } else {
    parts.push('All stock levels currently meet your targets.');
  }

  if (expiredCount > 0) {
    const noun = businessType === 'pharmacy' ? 'batch has' : 'product has';
    parts.push(
      `${expiredCount} ${expiredCount === 1 ? noun : businessType === 'pharmacy' ? 'batches have' : 'products have'} expired.`
    );
  }

  if (expiringCount > 0) {
    const noun = businessType === 'pharmacy' ? 'batch' : 'product';
    parts.push(
      `${expiringCount} ${expiringCount === 1 ? noun + ' is' : noun + (businessType === 'pharmacy' ? 'es are' : 's are')} approaching expiry.`
    );
  }

  if (top) {
    parts.push(`Top seller this week is ${top.productName} (${top.unitsSold} units).`);
  } else {
    parts.push('Record sales to unlock velocity and top-seller insights.');
  }

  return parts.join(' ');
}

export interface RevenuePoint {
  date: string; // YYYY-MM-DD
  label: string;
  revenue: number;
  transactions: number;
  unitsSold: number;
}

export function computeRevenueSeries(sales: Sale[], days = 14): RevenuePoint[] {
  const points: RevenuePoint[] = [];
  const byDay = new Map<string, { revenue: number; transactions: number; unitsSold: number }>();

  for (const s of sales) {
    const key = s.createdAt.slice(0, 10);
    const cur = byDay.get(key) ?? { revenue: 0, transactions: 0, unitsSold: 0 };
    cur.revenue += s.total;
    cur.transactions += 1;
    cur.unitsSold += s.items.reduce((sum, i) => sum + i.quantity, 0);
    byDay.set(key, cur);
  }

  for (let i = days - 1; i >= 0; i--) {
    const d = subDays(new Date(), i);
    const key = format(d, 'yyyy-MM-dd');
    const entry = byDay.get(key) ?? { revenue: 0, transactions: 0, unitsSold: 0 };
    points.push({
      date: key,
      label: days <= 14 ? format(d, 'dd MMM') : format(d, 'd MMM'),
      revenue: entry.revenue,
      transactions: entry.transactions,
      unitsSold: entry.unitsSold,
    });
  }

  return points;
}
