import React, { useMemo, useState } from 'react';
import {
  Download,
  IndianRupee,
  ShoppingCart,
  Package,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { useI18n } from '../context/I18nContext';
import { PageHeader, StatCard, StatusBadge } from '../components/UI';
import { HorizontalBarChart, RevenueTrendChart } from '../components/Charts';
import {
  computeRevenueSeries,
  computeTopProducts,
  filterSalesInRange,
  getTodaySales,
} from '../utils/intelligence';
import { downloadCsv, formatCurrency, formatDate } from '../utils/format';
import { getInventoryValue, getProductStatus } from '../utils/inventory';

export const ReportsPage: React.FC = () => {
  const { business, config, products, sales } = useApp();
  const toast = useToast();
  const { t } = useI18n();
  const [range, setRange] = useState<'daily' | 'weekly' | 'monthly'>('weekly');

  const currency = business?.settings.currency ?? 'INR';
  const expiryDays = business?.settings.expiryAlertDays ?? 14;

  const stats = useMemo(() => {
    if (!business) return null;
    const today = getTodaySales(sales);
    const week = filterSalesInRange(sales, 7);
    const month = filterSalesInRange(sales, 30);

    const sumRev = (arr: typeof sales) => arr.reduce((s, x) => s + x.total, 0);
    const sumUnits = (arr: typeof sales) =>
      arr.reduce((s, x) => s + x.items.reduce((is, i) => is + i.quantity, 0), 0);

    const activeDays = range === 'daily' ? 1 : range === 'weekly' ? 7 : 30;
    const activeSales = range === 'daily' ? today : range === 'weekly' ? week : month;

    const topProducts = computeTopProducts(sales, products, activeDays);
    const series = computeRevenueSeries(sales, range === 'monthly' ? 30 : range === 'weekly' ? 7 : 7);
    const invValue = getInventoryValue(products, business.businessType);
    const lowOrOut = products.filter((p) => {
      const st = getProductStatus(p, business.businessType, expiryDays);
      return st === 'low_stock' || st === 'out_of_stock' || st === 'expired';
    });

    const grossProfit = activeSales.reduce(
      (s, x) =>
        s + x.items.reduce((is, i) => is + (i.unitPrice - i.costPrice) * i.quantity, 0) - x.discount,
      0
    );

    return {
      todayRev: sumRev(today),
      weekRev: sumRev(week),
      monthRev: sumRev(month),
      activeTx: activeSales.length,
      activeUnits: sumUnits(activeSales),
      activeRev: sumRev(activeSales),
      grossProfit,
      topProducts,
      series,
      invValue,
      lowOrOut,
    };
  }, [business, products, sales, range, expiryDays]);

  if (!business || !config || !stats) return null;

  const exportInventoryCsv = () => {
    downloadCsv(
      `vendora-${business.businessType}-inventory.csv`,
      ['SKU', 'Name', 'Category', 'Quantity', 'Min Stock', 'Cost', 'Price', 'Status', 'Extra'],
      products.map((p) => [
        p.sku,
        p.name,
        p.category,
        p.quantity,
        p.minimumStock,
        p.purchaseCost,
        p.sellingPrice,
        getProductStatus(p, business.businessType, expiryDays),
        p.expiryDate
          ? `Exp: ${p.expiryDate}`
          : p.seasonTag
            ? `Season: ${p.seasonTag}`
            : p.variants
              ? `${p.variants.length} variants`
              : p.batches
                ? `${p.batches.length} batches`
                : '',
      ])
    );
    toast.success('Exported CSV', 'Downloaded inventory report.');
  };

  const exportSalesCsv = () => {
    downloadCsv(
      `vendora-${business.businessType}-sales.csv`,
      ['Invoice', 'Date', 'Customer', 'Payment', 'Items Count', 'Subtotal', 'Discount', 'Total'],
      sales.map((s) => [
        s.invoiceNumber,
        formatDate(s.createdAt, 'yyyy-MM-dd HH:mm'),
        s.customerName || 'Walk-in',
        s.paymentMethod,
        s.items.reduce((sum, i) => sum + i.quantity, 0),
        s.subtotal,
        s.discount,
        s.total,
      ])
    );
    toast.success('Exported CSV', 'Downloaded sales report.');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('page_reports_title')}
        subtitle={`Financial & inventory performance for ${business.shopName}`}
        actions={
          <>
            <button type="button" onClick={exportInventoryCsv} className="v-btn-secondary text-xs">
              <Download className="h-3.5 w-3.5" />
              Inventory CSV
            </button>
            <button type="button" onClick={exportSalesCsv} className="v-btn-secondary text-xs">
              <Download className="h-3.5 w-3.5" />
              Sales CSV
            </button>
          </>
        }
      />

      {/* Revenue summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={t('reports_daily')}
          value={formatCurrency(stats.todayRev, currency)}
          sublabel="Today"
          icon={<IndianRupee className="h-5 w-5" />}
          tone="emerald"
        />
        <StatCard
          label={t('reports_weekly')}
          value={formatCurrency(stats.weekRev, currency)}
          sublabel="Last 7 days"
          icon={<TrendingUp className="h-5 w-5" />}
        />
        <StatCard
          label={t('reports_monthly')}
          value={formatCurrency(stats.monthRev, currency)}
          sublabel="Last 30 days"
          icon={<ShoppingCart className="h-5 w-5" />}
        />
        <StatCard
          label={t('reports_inv_value')}
          value={formatCurrency(stats.invValue.costValue, currency)}
          sublabel={`Retail est: ${formatCurrency(stats.invValue.retailValue, currency)}`}
          icon={<Package className="h-5 w-5" />}
        />
      </div>

      {/* Period Toggle */}
      <div className="v-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-forest">Revenue Performance</h2>
            <p className="text-xs text-slate-brand">
              {stats.activeTx} transaction(s) · {stats.activeUnits} unit(s) sold · Est. gross profit{' '}
              <strong className="text-emerald-hover">
                {formatCurrency(stats.grossProfit, currency)}
              </strong>
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-slate-border bg-ivory p-1 self-start">
            {(['daily', 'weekly', 'monthly'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`rounded-md px-3 py-1 text-xs font-semibold capitalize transition-colors ${
                  range === r ? 'bg-white text-forest shadow-sm' : 'text-slate-brand hover:text-forest'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
        <RevenueTrendChart data={stats.series} currency={currency} height={250} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="v-card p-5">
          <h2 className="text-base font-bold text-forest mb-1">
            Best-Selling {config.productNounPlural} ({range})
          </h2>
          <p className="text-xs text-slate-brand mb-4">Ranked by revenue generated</p>
          {stats.topProducts.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-brand">
              No sales recorded during this window.
            </p>
          ) : (
            <HorizontalBarChart
              labels={stats.topProducts.slice(0, 6).map((t) => t.productName)}
              values={stats.topProducts.slice(0, 6).map((t) => t.revenue)}
              color="#23966B"
              height={230}
              valueFormatter={(v) => formatCurrency(v, currency)}
            />
          )}
        </div>

        <div className="v-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-border">
            <h2 className="text-base font-bold text-forest">
              {t('reports_low_stock_report')}
            </h2>
            <p className="text-xs text-slate-brand">
              {stats.lowOrOut.length} {config.productNounPlural.toLowerCase()} requiring attention
            </p>
          </div>
          {stats.lowOrOut.length === 0 ? (
            <p className="px-5 py-10 text-center text-xs text-slate-brand">
              No low-stock, out-of-stock, or expired items in your report.
            </p>
          ) : (
            <div className="overflow-x-auto max-h-72 overflow-y-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-ivory/75 border-b border-slate-border text-left uppercase text-slate-light">
                    <th className="px-5 py-2.5">Item</th>
                    <th className="px-3 py-2.5 text-right">Stock</th>
                    <th className="px-3 py-2.5 text-right">Min</th>
                    <th className="px-5 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-border/60">
                  {stats.lowOrOut.map((p) => (
                    <tr key={p.id}>
                      <td className="px-5 py-2.5 font-semibold text-forest">{p.name}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-forest">{p.quantity}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-light">
                        {p.minimumStock}
                      </td>
                      <td className="px-5 py-2.5">
                        <StatusBadge
                          status={getProductStatus(p, business.businessType, expiryDays)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
