import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Info,
  Package,
  CalendarClock,
  Layers,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/I18nContext';
import { EmptyState, PageHeader, StatusBadge } from '../components/UI';
import { HorizontalBarChart, VerticalBarChart } from '../components/Charts';
import {
  computeDepletionEstimates,
  computeSeasonalStats,
  computeSizeStats,
  computeSlowMovers,
  computeTopProducts,
} from '../utils/intelligence';
import { formatCurrency, formatDate } from '../utils/format';

export const InsightsPage: React.FC = () => {
  const { business, config, products, sales, saveSettings } = useApp();
  const { t } = useI18n();
  const [periodDays, setPeriodDays] = useState(14);

  useEffect(() => {
    if (business && !business.onboarding.reviewedInsights) {
      saveSettings({ onboarding: { reviewedInsights: true } }).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [business?.id]);

  const currency = business?.settings.currency ?? 'INR';
  const slowDays = business?.settings.slowMovingDays ?? 14;

  const data = useMemo(() => {
    if (!business) return null;
    const bt = business.businessType;
    return {
      depletion: computeDepletionEstimates(products, sales, bt, periodDays),
      topProducts: computeTopProducts(sales, products, periodDays),
      slowMovers: computeSlowMovers(products, sales, bt, slowDays),
      seasonal: bt === 'stationery' ? computeSeasonalStats(products, sales, periodDays) : [],
      sizes: bt === 'boutique' ? computeSizeStats(products, sales, periodDays) : [],
    };
  }, [business, products, sales, periodDays, slowDays]);

  if (!business || !config || !data) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('page_insights_title')}
        subtitle={`Explainable, rule-based retail intelligence tailored for ${config.label}`}
        actions={
          <select
            value={periodDays}
            onChange={(e) => setPeriodDays(Number(e.target.value))}
            className="v-input w-auto py-2 text-xs font-medium"
            aria-label="Analysis window"
          >
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
          </select>
        }
      />

      <div className="rounded-xl border border-slate-border bg-white p-4 flex items-start gap-3">
        <Info className="h-4.5 w-4.5 text-emerald-brand shrink-0 mt-0.5" />
        <p className="text-xs text-slate-brand leading-relaxed">
          All estimates in Vendora are computed transparently from your recorded inventory and sales
          data—no black-box AI predictions. Stockout dates are estimates based on recent average daily
          sales and assume steady demand.
        </p>
      </div>

      {/* Stock Depletion Radar */}
      <div className="v-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-border flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Clock className="h-5 w-5 text-emerald-brand" />
            <div>
              <h2 className="text-base font-bold text-forest">Stock Depletion Radar</h2>
              <p className="text-xs text-slate-brand">
                Estimated days left = Current {config.supportsBatches ? 'Eligible' : ''} Stock ÷ Avg
                Daily Sales ({periodDays}d window)
              </p>
            </div>
          </div>
        </div>
        {data.depletion.length === 0 ? (
          <EmptyState
            icon={<Package className="h-5 w-5" />}
            title="No inventory to analyze"
            description="Add products and record sales to estimate stockout dates."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-ivory/75 border-b border-slate-border text-left text-xs font-semibold uppercase tracking-wider text-slate-light">
                  <th className="px-5 py-3">{config.supportsVariants ? 'Style / Variant' : config.productNoun}</th>
                  <th className="px-4 py-3 text-right">Stock</th>
                  <th className="px-4 py-3 text-right">Sold ({periodDays}d)</th>
                  <th className="px-4 py-3 text-right">Avg / Day</th>
                  <th className="px-4 py-3 text-right">Est. Days Left</th>
                  <th className="px-4 py-3">Est. Stockout</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-border/70">
                {data.depletion.map((est) => (
                  <tr
                    key={`${est.productId}_${est.variantId ?? 'base'}`}
                    className="hover:bg-ivory/40"
                  >
                    <td className="px-5 py-3">
                      <p className="font-semibold text-forest">{est.productName}</p>
                      <p className="text-[11px] text-slate-light font-mono">
                        {est.variantLabel ? `${est.variantLabel} · ` : ''}
                        {est.sku}
                        {est.hasExpiredStockExcluded ? ' · expired excluded' : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-forest">
                      {est.currentStock}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-brand">
                      {est.unitsSold}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-brand">
                      {est.avgDailySales.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-forest">
                      {est.currentStock <= 0
                        ? '0'
                        : est.daysRemaining === null
                          ? '—'
                          : `~${Math.floor(est.daysRemaining)}d`}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-brand whitespace-nowrap">
                      {est.estimatedStockoutDate ? formatDate(est.estimatedStockoutDate) : '—'}
                    </td>
                    <td className="px-5 py-3">
                      {est.status === 'out_of_stock' ? (
                        <StatusBadge status="out_of_stock" />
                      ) : est.status === 'critical' ? (
                        <StatusBadge status="expired" labelOverride="Critical (<5d est.)" />
                      ) : est.status === 'warning' ? (
                        <StatusBadge status="low_stock" labelOverride="Watch (≤12d est.)" />
                      ) : est.status === 'no_sales' ? (
                        <span className="v-badge bg-ivory text-slate-light border border-slate-border">
                          No recent sales
                        </span>
                      ) : (
                        <StatusBadge status="in_stock" labelOverride="Healthy" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Specialized Section: Stationery Seasonal Demand OR Boutique Sizes */}
      {business.businessType === 'stationery' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7 v-card p-5">
            <h2 className="text-base font-bold text-forest mb-1">Seasonal Demand Comparison</h2>
            <p className="text-xs text-slate-brand mb-4">
              Recent {periodDays} days vs previous {periodDays} days (honestly labeled when prior
              history is missing)
            </p>
            <VerticalBarChart
              labels={data.seasonal.map((s) => s.seasonTag)}
              values={data.seasonal.map((s) => s.recentUnits)}
              height={230}
              valueFormatter={(v) => `${v} units sold`}
            />
          </div>
          <div className="lg:col-span-5 v-card p-5 space-y-2.5">
            <h3 className="text-sm font-bold text-forest mb-2">Period-over-Period Change</h3>
            {data.seasonal.map((s) => (
              <div
                key={s.seasonTag}
                className="flex items-center justify-between rounded-lg border border-slate-border px-3.5 py-2.5"
              >
                <div>
                  <p className="text-sm font-semibold text-forest">{s.seasonTag}</p>
                  <p className="text-[11px] text-slate-light">
                    Now: {s.recentUnits} · Prior: {s.previousUnits} · Rev{' '}
                    {formatCurrency(s.recentRevenue, currency)}
                  </p>
                </div>
                {s.hasSufficientHistory && s.changePct !== null ? (
                  <span
                    className={`v-badge tabular-nums ${
                      s.changePct >= 0
                        ? 'bg-emerald-soft text-emerald-hover border border-emerald-brand/20'
                        : 'bg-amber-soft text-amber-text border border-amber-brand/25'
                    }`}
                  >
                    {s.changePct >= 0 ? (
                      <TrendingUp className="h-3 w-3" />
                    ) : (
                      <TrendingDown className="h-3 w-3" />
                    )}
                    {s.changePct >= 0 ? '+' : ''}
                    {s.changePct}%
                  </span>
                ) : (
                  <span className="v-badge bg-ivory text-slate-light border border-slate-border">
                    Insufficient history
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {business.businessType === 'boutique' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-6 v-card p-5">
            <div className="flex items-center gap-2 mb-1">
              <Layers className="h-4.5 w-4.5 text-emerald-brand" />
              <h2 className="text-base font-bold text-forest">Best-Selling Sizes</h2>
            </div>
            <p className="text-xs text-slate-brand mb-4">
              Units sold across all collections in the last {periodDays} days
            </p>
            <HorizontalBarChart
              labels={data.sizes.map((s) => `Size ${s.size}`)}
              values={data.sizes.map((s) => s.unitsSold)}
              height={220}
            />
          </div>
          <div className="lg:col-span-6 v-card p-5">
            <h2 className="text-base font-bold text-forest mb-1">Popular Designs by Revenue</h2>
            <p className="text-xs text-slate-brand mb-4">Ranked by revenue generated</p>
            <HorizontalBarChart
              labels={data.topProducts.slice(0, 6).map((t) => t.productName)}
              values={data.topProducts.slice(0, 6).map((t) => t.revenue)}
              color="#142B25"
              height={220}
              valueFormatter={(v) => formatCurrency(v, currency)}
            />
          </div>
        </div>
      )}

      {/* Best Sellers & Slow Movers */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="v-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="h-5 w-5 text-emerald-brand" />
            <div>
              <h2 className="text-base font-bold text-forest">
                Fast-Moving {config.productNounPlural}
              </h2>
              <p className="text-xs text-slate-brand">Top ranked over {periodDays} days</p>
            </div>
          </div>
          {data.topProducts.length === 0 ? (
            <EmptyState
              icon={<TrendingUp className="h-5 w-5" />}
              title="No sales data in this period"
              description="Record sales to highlight fast-moving items."
            />
          ) : (
            <div className="space-y-2.5">
              {data.topProducts.slice(0, 6).map((tp, idx) => (
                <div
                  key={tp.productId}
                  className="flex items-center justify-between rounded-lg border border-slate-border px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-emerald-soft text-xs font-bold text-emerald-hover">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-forest truncate">{tp.productName}</p>
                      <p className="text-[11px] text-slate-light truncate">
                        {tp.variantBreakdown ?? tp.category}
                      </p>
                    </div>
                  </div>
                  <div className="text-right tabular-nums shrink-0">
                    <p className="text-sm font-bold text-forest">{tp.unitsSold} sold</p>
                    <p className="text-[11px] text-emerald-hover">
                      {formatCurrency(tp.revenue, currency)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="v-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="h-5 w-5 text-amber-brand" />
            <div>
              <h2 className="text-base font-bold text-forest">Slow-Moving &amp; Dead Stock</h2>
              <p className="text-xs text-slate-brand">
                Flagged over {slowDays} days · Newly added items excluded
              </p>
            </div>
          </div>
          {data.slowMovers.length === 0 ? (
            <EmptyState
              icon={<CalendarClock className="h-5 w-5" />}
              title="No slow movers flagged"
              description="All aged inventory is moving well within your configured window."
            />
          ) : (
            <div className="space-y-2.5">
              {data.slowMovers.slice(0, 6).map((sm) => (
                <div
                  key={`${sm.productId}_${sm.variantLabel ?? 'base'}`}
                  className="flex items-center justify-between rounded-lg border border-slate-border px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-forest truncate">
                      {sm.productName}
                      {sm.variantLabel && (
                        <span className="ml-1.5 text-xs font-normal text-slate-brand">
                          ({sm.variantLabel})
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-slate-light">
                      {sm.currentStock} left · Capital tied: {formatCurrency(sm.stockValue, currency)}
                    </p>
                  </div>
                  <span className="v-badge bg-amber-soft text-amber-text border border-amber-brand/25 tabular-nums shrink-0">
                    {sm.unitsSold} sold
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
