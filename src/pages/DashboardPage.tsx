import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  IndianRupee,
  Package,
  ShoppingBag,
  AlertTriangle,
  CalendarClock,
  Layers,
  Plus,
  ShoppingCart,
  RefreshCw,
  ArrowRight,
  CheckCircle2,
  Circle,
  Sparkles,
  TrendingUp,
  TrendingDown,
  Clock,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/I18nContext';
import { EmptyState, PageHeader, StatCard, StatusBadge } from '../components/UI';
import { HorizontalBarChart, RevenueTrendChart } from '../components/Charts';
import {
  computeAttentionSummary,
  computeDepletionEstimates,
  computeReorderRecommendations,
  computeRevenueSeries,
  computeSeasonalStats,
  computeSizeStats,
  computeSlowMovers,
  computeTopProducts,
  filterSalesInRange,
  getTodaySales,
} from '../utils/intelligence';
import { daysUntil, formatCurrency, formatDate, formatDateTime } from '../utils/format';
import {
  getExpiredBatches,
  getProductStatus,
  getVariantStatus,
  isBatchExpired,
  isBatchExpiringSoon,
} from '../utils/inventory';

export const DashboardPage: React.FC = () => {
  const { business, config, products, sales, saveSettings } = useApp();
  const { t } = useI18n();
  const navigate = useNavigate();

  const currency = business?.settings.currency ?? 'INR';
  const expiryDays = business?.settings.expiryAlertDays ?? 14;
  const slowDays = business?.settings.slowMovingDays ?? 14;

  const analytics = useMemo(() => {
    if (!business) return null;
    const bt = business.businessType;
    const todaySales = getTodaySales(sales);
    const todayRevenue = todaySales.reduce((sum, s) => sum + s.total, 0);
    const recent14 = filterSalesInRange(sales, 14);
    const unitsSold14 = recent14.reduce(
      (sum, s) => sum + s.items.reduce((isum, i) => isum + i.quantity, 0),
      0
    );

    const lowStockCount = products.filter(
      (p) => getProductStatus(p, bt, expiryDays) === 'low_stock'
    ).length;
    const outOfStockCount = products.filter(
      (p) => getProductStatus(p, bt, expiryDays) === 'out_of_stock'
    ).length;

    const totalVariants =
      bt === 'boutique' ? products.reduce((sum, p) => sum + (p.variants?.length ?? 0), 0) : 0;
    const lowVariants =
      bt === 'boutique'
        ? products.flatMap((p) =>
            (p.variants ?? [])
              .filter((v) => v.quantity <= v.minimumStock)
              .map((v) => ({ product: p, variant: v }))
          )
        : [];

    const totalBatches =
      bt === 'pharmacy' ? products.reduce((sum, p) => sum + (p.batches?.length ?? 0), 0) : 0;
    const expiringBatches =
      bt === 'pharmacy'
        ? products
            .flatMap((p) =>
              (p.batches ?? [])
                .filter((b) => b.quantity > 0 && isBatchExpiringSoon(b, expiryDays))
                .map((b) => ({ product: p, batch: b, daysLeft: daysUntil(b.expiryDate) ?? 0 }))
            )
            .sort((a, b) => a.daysLeft - b.daysLeft)
        : [];
    const expiredBatches =
      bt === 'pharmacy'
        ? products.flatMap((p) =>
            getExpiredBatches(p.batches ?? []).map((b) => ({ product: p, batch: b }))
          )
        : [];

    const groceryExpiring =
      bt === 'grocery'
        ? products
            .filter((p) => {
              if (!p.expiryDate || p.quantity <= 0) return false;
              const d = daysUntil(p.expiryDate);
              return d !== null && d <= expiryDays;
            })
            .map((p) => ({ product: p, daysLeft: daysUntil(p.expiryDate) ?? 0 }))
            .sort((a, b) => a.daysLeft - b.daysLeft)
        : [];

    const attention = computeAttentionSummary(products, sales, bt, business.settings);
    const revenueSeries = computeRevenueSeries(sales, 14);
    const topProducts = computeTopProducts(sales, products, 30).slice(0, 5);
    const depletion = computeDepletionEstimates(products, sales, bt, 14).slice(0, 5);
    const reorderCount = computeReorderRecommendations(
      products,
      sales,
      bt,
      business.settings.targetCoverDays
    ).length;
    const seasonal = bt === 'stationery' ? computeSeasonalStats(products, sales, 14) : [];
    const sizes = bt === 'boutique' ? computeSizeStats(products, sales, 30) : [];
    const slowMovers = computeSlowMovers(products, sales, bt, slowDays).slice(0, 5);

    return {
      todayRevenue,
      todayTxCount: todaySales.length,
      unitsSold14,
      lowStockCount,
      outOfStockCount,
      totalVariants,
      lowVariants,
      totalBatches,
      expiringBatches,
      expiredBatches,
      groceryExpiring,
      attention,
      revenueSeries,
      topProducts,
      depletion,
      reorderCount,
      seasonal,
      sizes,
      slowMovers,
    };
  }, [business, products, sales, expiryDays, slowDays]);

  if (!business || !config || !analytics) return null;

  const showOnboarding =
    !business.onboarding.dismissed &&
    (!business.onboarding.addedProduct || !business.onboarding.recordedSale);

  const dismissOnboarding = () =>
    saveSettings({ onboarding: { dismissed: true } }).catch(() => {});

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${t('dash_overview')} — ${business.shopName}`}
        subtitle={`${config.label} · ${config.tagline}`}
        badge={
          <span className="v-badge bg-emerald-soft text-emerald-hover border border-emerald-brand/20">
            {config.accentBadge}
          </span>
        }
        actions={
          <>
            <Link to="/inventory?action=add" className="v-btn-secondary">
              <Plus className="h-4 w-4" />
              {t('common_add')} {config.productNoun}
            </Link>
            <Link to="/sales?action=new" className="v-btn-primary">
              <ShoppingCart className="h-4 w-4" />
              {t('dash_new_sale')}
            </Link>
          </>
        }
      />

      {/* Onboarding Checklist for fresh registrations */}
      {showOnboarding && (
        <div className="v-card border-emerald-brand/30 bg-emerald-soft/45 p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold text-forest">
                Welcome to your {config.shortLabel} workspace! Get started in 3 quick steps:
              </h2>
              <div className="mt-3 flex flex-wrap gap-3">
                <Link
                  to="/inventory?action=add"
                  className="inline-flex items-center gap-2 rounded-lg bg-white border border-slate-border px-3 py-2 text-xs font-semibold text-forest hover:border-emerald-brand"
                >
                  {business.onboarding.addedProduct ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-brand" />
                  ) : (
                    <Circle className="h-4 w-4 text-slate-light" />
                  )}
                  Add your first {config.productNoun.toLowerCase()}
                </Link>
                <Link
                  to="/sales?action=new"
                  className="inline-flex items-center gap-2 rounded-lg bg-white border border-slate-border px-3 py-2 text-xs font-semibold text-forest hover:border-emerald-brand"
                >
                  {business.onboarding.recordedSale ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-brand" />
                  ) : (
                    <Circle className="h-4 w-4 text-slate-light" />
                  )}
                  Record a sale transaction
                </Link>
                <Link
                  to="/insights"
                  className="inline-flex items-center gap-2 rounded-lg bg-white border border-slate-border px-3 py-2 text-xs font-semibold text-forest hover:border-emerald-brand"
                >
                  {business.onboarding.reviewedInsights ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-brand" />
                  ) : (
                    <Circle className="h-4 w-4 text-slate-light" />
                  )}
                  Review intelligence &amp; alerts
                </Link>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissOnboarding}
              className="rounded-md p-1 text-slate-brand hover:bg-white/80"
              aria-label="Dismiss checklist"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* What-Needs-Attention Summary */}
      <div className="rounded-xl bg-forest text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-card">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-brand/25 text-mint">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-mint/85">
              {t('dash_attention')}
            </p>
            <p className="mt-1 text-sm sm:text-base font-medium text-white leading-snug">
              {analytics.attention}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/restock')}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-brand px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-hover transition-colors shrink-0"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {t('dash_plan_restock')} ({analytics.reorderCount})
        </button>
      </div>

      {/* Adaptive KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={t('dash_today_revenue')}
          value={formatCurrency(analytics.todayRevenue, currency)}
          sublabel={`${analytics.todayTxCount} transaction(s) today`}
          icon={<IndianRupee className="h-5 w-5" />}
          tone="emerald"
          onClick={() => navigate('/sales')}
        />
        <StatCard
          label={`Total ${config.productNounPlural}`}
          value={products.length}
          sublabel={
            config.supportsVariants
              ? `${analytics.totalVariants} total variants`
              : config.supportsBatches
                ? `${analytics.totalBatches} tracked batches`
                : `${analytics.unitsSold14} units sold (14d)`
          }
          icon={<Package className="h-5 w-5" />}
          onClick={() => navigate('/inventory')}
        />
        {config.supportsVariants ? (
          <StatCard
            label="Low / Out Variants"
            value={analytics.lowVariants.length}
            sublabel="Size & color SKUs needing stock"
            icon={<Layers className="h-5 w-5" />}
            tone={analytics.lowVariants.length > 0 ? 'amber' : 'default'}
            onClick={() => navigate('/restock')}
          />
        ) : (
          <StatCard
            label={t('dash_low_out')}
            value={analytics.lowStockCount + analytics.outOfStockCount}
            sublabel={`${analytics.outOfStockCount} out of stock · ${analytics.lowStockCount} low`}
            icon={<AlertTriangle className="h-5 w-5" />}
            tone={
              analytics.outOfStockCount > 0
                ? 'danger'
                : analytics.lowStockCount > 0
                  ? 'amber'
                  : 'default'
            }
            onClick={() => navigate('/restock')}
          />
        )}

        {config.supportsBatches ? (
          <StatCard
            label="Expiring / Expired Batches"
            value={`${analytics.expiringBatches.length} / ${analytics.expiredBatches.length}`}
            sublabel={`Alert window: ${expiryDays} days`}
            icon={<CalendarClock className="h-5 w-5" />}
            tone={
              analytics.expiredBatches.length > 0
                ? 'danger'
                : analytics.expiringBatches.length > 0
                  ? 'amber'
                  : 'default'
            }
            onClick={() => navigate('/inventory')}
          />
        ) : config.supportsExpiry ? (
          <StatCard
            label={t('dash_expiry_watch')}
            value={analytics.groceryExpiring.length}
            sublabel={`${analytics.groceryExpiring.filter((g) => g.daysLeft < 0).length} expired · within ${expiryDays}d`}
            icon={<CalendarClock className="h-5 w-5" />}
            tone={
              analytics.groceryExpiring.some((g) => g.daysLeft < 0)
                ? 'danger'
                : analytics.groceryExpiring.length > 0
                  ? 'amber'
                  : 'default'
            }
            onClick={() => navigate('/inventory')}
          />
        ) : (
          <StatCard
            label={t('dash_units_sold_14d')}
            value={analytics.unitsSold14}
            sublabel={`Across ${filterSalesInRange(sales, 14).length} transactions`}
            icon={<ShoppingBag className="h-5 w-5" />}
            onClick={() => navigate('/reports')}
          />
        )}
      </div>

      {/* Main Chart + Top Sellers */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8 v-card p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-forest dark:text-white">{t('dash_revenue_trend')}</h2>
              <p className="text-xs text-slate-brand dark:text-mint/70">Live totals computed from recorded sales</p>
            </div>
            <Link
              to="/reports"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-brand hover:underline"
            >
              Full reports
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <RevenueTrendChart data={analytics.revenueSeries} currency={currency} height={240} />
        </div>

        <div className="lg:col-span-4 v-card p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-forest dark:text-white">
                {config.supportsVariants ? 'Best-Selling Designs' : t('dash_top_selling')}
              </h2>
              <p className="text-xs text-slate-brand dark:text-mint/70">Last 30 days by units sold</p>
            </div>
            <Link to="/insights" className="text-xs font-semibold text-emerald-brand hover:underline">
              Insights
            </Link>
          </div>

          {analytics.topProducts.length === 0 ? (
            <EmptyState
              icon={<ShoppingBag className="h-5 w-5" />}
              title="No sales recorded yet"
              description="Record your first sale to see top-selling rankings."
            />
          ) : (
            <div className="space-y-3 flex-1">
              {analytics.topProducts.map((tp, idx) => (
                <div
                  key={tp.productId}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-border/70 bg-ivory/40 px-3 py-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-forest text-[11px] font-bold text-mint tabular-nums">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-forest truncate">{tp.productName}</p>
                      <p className="text-[11px] text-slate-light truncate">
                        {tp.variantBreakdown ?? tp.category}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-forest tabular-nums">{tp.unitsSold}</p>
                    <p className="text-[11px] text-emerald-hover tabular-nums">
                      {formatCurrency(tp.revenue, currency)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Business-Specific Intelligence Row */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Grocery: Expiry Watch & Stockout Radar */}
        {business.businessType === 'grocery' && (
          <>
            <div className="v-card p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-forest">{t('dash_expiry_watch')}</h2>
                  <p className="text-xs text-slate-brand">
                    Expired &amp; items nearing expiry ({expiryDays}d window)
                  </p>
                </div>
                <Link to="/inventory" className="text-xs font-semibold text-emerald-brand hover:underline">
                  Manage
                </Link>
              </div>
              {analytics.groceryExpiring.length === 0 ? (
                <EmptyState
                  icon={<CalendarClock className="h-5 w-5" />}
                  title="No expiry risks"
                  description="All stocked groceries are outside your expiry warning window."
                />
              ) : (
                <div className="space-y-2.5">
                  {analytics.groceryExpiring.slice(0, 5).map(({ product, daysLeft }) => (
                    <div
                      key={product.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-border px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-forest truncate">{product.name}</p>
                        <p className="text-xs text-slate-light">
                          {product.quantity} {product.unit} · Exp {formatDate(product.expiryDate)}
                        </p>
                      </div>
                      <StatusBadge
                        status={daysLeft < 0 ? 'expired' : 'expiring_soon'}
                        labelOverride={
                          daysLeft < 0
                            ? `Expired ${Math.abs(daysLeft)}d ago`
                            : daysLeft === 0
                              ? 'Expires Today'
                              : `${daysLeft}d left`
                        }
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="v-card p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-forest">{t('dash_stockout_radar')}</h2>
                  <p className="text-xs text-slate-brand">
                    Estimated days remaining based on 14-day velocity
                  </p>
                </div>
                <Link to="/insights" className="text-xs font-semibold text-emerald-brand hover:underline">
                  View all
                </Link>
              </div>
              {analytics.depletion.length === 0 ? (
                <EmptyState
                  icon={<Clock className="h-5 w-5" />}
                  title="Add products to start"
                  description="Vendora estimates stockout timelines as soon as items and sales exist."
                />
              ) : (
                <div className="space-y-2.5">
                  {analytics.depletion.map((est) => (
                    <div
                      key={est.productId}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-border px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-forest truncate">{est.productName}</p>
                        <p className="text-xs text-slate-light">
                          {est.currentStock} {est.unitLabel} left · {est.avgDailySales.toFixed(1)}/day avg
                        </p>
                      </div>
                      <span
                        className={`v-badge tabular-nums ${
                          est.status === 'out_of_stock' || est.status === 'critical'
                            ? 'bg-danger-soft text-danger-text border border-danger/20'
                            : est.status === 'warning'
                              ? 'bg-amber-soft text-amber-text border border-amber-brand/25'
                              : 'bg-ivory text-slate-brand border border-slate-border'
                        }`}
                      >
                        {est.currentStock <= 0
                          ? 'Out of stock'
                          : est.daysRemaining === null
                            ? 'No sales data'
                            : `~${Math.floor(est.daysRemaining)}d est.`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* Stationery: Seasonal Demand & Slow Movers */}
        {business.businessType === 'stationery' && (
          <>
            <div className="v-card p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-forest">{t('dash_seasonal_demand')}</h2>
                  <p className="text-xs text-slate-brand">
                    Current 14 days vs prior 14 days (requires historical sales)
                  </p>
                </div>
                <Link to="/insights" className="text-xs font-semibold text-emerald-brand hover:underline">
                  Explore
                </Link>
              </div>
              <div className="space-y-2.5">
                {analytics.seasonal.map((s) => (
                  <div
                    key={s.seasonTag}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-border px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-forest truncate">{s.seasonTag}</p>
                      <p className="text-xs text-slate-light">
                        {s.recentUnits} units (14d) · {s.productCount} SKU(s)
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
                        Needs history
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="v-card p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-forest">{t('dash_slow_moving')}</h2>
                  <p className="text-xs text-slate-brand">
                    Low sales over the last {slowDays} days (new items excluded)
                  </p>
                </div>
                <Link to="/insights" className="text-xs font-semibold text-emerald-brand hover:underline">
                  Details
                </Link>
              </div>
              {analytics.slowMovers.length === 0 ? (
                <EmptyState
                  icon={<TrendingUp className="h-5 w-5" />}
                  title="Healthy turnover"
                  description="No aged stationery products are currently flagged as slow-moving."
                />
              ) : (
                <div className="space-y-2.5">
                  {analytics.slowMovers.map((sm) => (
                    <div
                      key={sm.productId}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-border px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-forest truncate">{sm.productName}</p>
                        <p className="text-xs text-slate-light">
                          {sm.currentStock} in stock · Value {formatCurrency(sm.stockValue, currency)}
                        </p>
                      </div>
                      <span className="v-badge bg-ivory text-slate-brand border border-slate-border tabular-nums">
                        {sm.unitsSold} sold
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* Boutique: Popular Sizes & Low-Stock Variants */}
        {business.businessType === 'boutique' && (
          <>
            <div className="v-card p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-forest">{t('dash_popular_sizes')}</h2>
                  <p className="text-xs text-slate-brand">Units sold by size over the last 30 days</p>
                </div>
                <Link to="/insights" className="text-xs font-semibold text-emerald-brand hover:underline">
                  Insights
                </Link>
              </div>
              {analytics.sizes.length === 0 ? (
                <EmptyState
                  icon={<Layers className="h-5 w-5" />}
                  title="No variant sales yet"
                  description="Sell size & color variants to see your fastest-moving sizes."
                />
              ) : (
                <HorizontalBarChart
                  labels={analytics.sizes.map((s) => `Size ${s.size}`)}
                  values={analytics.sizes.map((s) => s.unitsSold)}
                  height={210}
                  valueFormatter={(v) => `${v} units sold`}
                />
              )}
            </div>

            <div className="v-card p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-forest">{t('dash_variant_watch')}</h2>
                  <p className="text-xs text-slate-brand">
                    Specific size &amp; color combinations needing replenishment
                  </p>
                </div>
                <Link to="/restock" className="text-xs font-semibold text-emerald-brand hover:underline">
                  Reorder
                </Link>
              </div>
              {analytics.lowVariants.length === 0 ? (
                <EmptyState
                  icon={<CheckCircle2 className="h-5 w-5" />}
                  title="All variants well stocked"
                  description="Every size and color SKU is above its minimum threshold."
                />
              ) : (
                <div className="space-y-2.5">
                  {analytics.lowVariants.slice(0, 5).map(({ product, variant }) => (
                    <div
                      key={variant.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-border px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-forest truncate">
                          {product.name}
                        </p>
                        <p className="text-xs text-slate-light">
                          {variant.size} / {variant.color} · SKU {variant.sku}
                        </p>
                      </div>
                      <StatusBadge
                        status={getVariantStatus(variant)}
                        labelOverride={`${variant.quantity} left`}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* Pharmacy: Expiry Watch & Batch Inventory */}
        {business.businessType === 'pharmacy' && (
          <>
            <div className="v-card p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-forest">{t('dash_batch_expiry')}</h2>
                  <p className="text-xs text-slate-brand">
                    Expired batches are automatically blocked from sale
                  </p>
                </div>
                <Link to="/inventory" className="text-xs font-semibold text-emerald-brand hover:underline">
                  Manage batches
                </Link>
              </div>
              {analytics.expiredBatches.length === 0 && analytics.expiringBatches.length === 0 ? (
                <EmptyState
                  icon={<CalendarClock className="h-5 w-5" />}
                  title="All batches healthy"
                  description={`No batches expired or expiring within ${expiryDays} days.`}
                />
              ) : (
                <div className="space-y-2.5">
                  {analytics.expiredBatches.map(({ product, batch }) => (
                    <div
                      key={batch.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-danger/25 bg-danger-soft/35 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-forest truncate">{product.name}</p>
                        <p className="text-xs text-danger-text">
                          Batch {batch.batchNumber} · {batch.quantity} {product.unit} · Exp{' '}
                          {formatDate(batch.expiryDate)}
                        </p>
                      </div>
                      <StatusBadge status="expired" labelOverride="Blocked" />
                    </div>
                  ))}
                  {analytics.expiringBatches.slice(0, 4).map(({ product, batch, daysLeft }) => (
                    <div
                      key={batch.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-border px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-forest truncate">{product.name}</p>
                        <p className="text-xs text-slate-light">
                          Batch {batch.batchNumber} · {batch.quantity} {product.unit} · Exp{' '}
                          {formatDate(batch.expiryDate)}
                        </p>
                      </div>
                      <StatusBadge status="expiring_soon" labelOverride={`${daysLeft}d left`} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="v-card p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-forest">{t('dash_batch_summary')}</h2>
                  <p className="text-xs text-slate-brand">
                    Earliest-expiry-first (FEFO) eligible stock
                  </p>
                </div>
                <span className="v-badge bg-ivory text-slate-brand border border-slate-border">
                  Inventory only
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-border text-left text-xs font-semibold uppercase tracking-wider text-slate-light">
                      <th className="pb-2 pr-3">Medicine</th>
                      <th className="pb-2 px-3 text-right">Eligible</th>
                      <th className="pb-2 px-3 text-right">Batches</th>
                      <th className="pb-2 pl-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-border/60">
                    {products.slice(0, 6).map((p) => {
                      const expiredCount = (p.batches ?? []).filter(
                        (b) => b.quantity > 0 && isBatchExpired(b)
                      ).length;
                      return (
                        <tr key={p.id}>
                          <td className="py-2.5 pr-3 font-medium text-forest">{p.name}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-forest">
                            {p.quantity}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-slate-brand">
                            {p.batches?.length ?? 0}
                            {expiredCount > 0 && (
                              <span className="ml-1 text-[11px] text-danger font-medium">
                                ({expiredCount} exp)
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 pl-3 text-right">
                            <StatusBadge status={getProductStatus(p, 'pharmacy', expiryDays)} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Recent Sales */}
      <div className="v-card overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-border">
          <div>
            <h2 className="text-base font-bold text-forest dark:text-white">{t('dash_recent_sales')}</h2>
            <p className="text-xs text-slate-brand dark:text-mint/70">Latest recorded transactions</p>
          </div>
          <Link to="/sales" className="text-xs font-semibold text-emerald-brand hover:underline">
            {t('dash_view_all_sales')}
          </Link>
        </div>
        {sales.length === 0 ? (
          <EmptyState
            icon={<ShoppingCart className="h-5 w-5" />}
            title="No sales yet"
            description="Complete a sale to automatically deduct stock and populate revenue analytics."
            action={
              <Link to="/sales?action=new" className="v-btn-primary">
                Record First Sale
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-ivory/70 border-b border-slate-border text-left text-xs font-semibold uppercase tracking-wider text-slate-light">
                  <th className="px-5 py-3">{t('common_invoice')}</th>
                  <th className="px-4 py-3">{t('common_date_time')}</th>
                  <th className="px-4 py-3">{t('common_items')}</th>
                  <th className="px-4 py-3">{t('common_payment')}</th>
                  <th className="px-5 py-3 text-right">{t('common_total')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-border/70">
                {sales.slice(0, 6).map((s) => (
                  <tr key={s.id} className="hover:bg-ivory/40 transition-colors">
                    <td className="px-5 py-3 font-semibold text-forest">{s.invoiceNumber}</td>
                    <td className="px-4 py-3 text-xs text-slate-brand whitespace-nowrap">
                      {formatDateTime(s.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-brand max-w-xs truncate">
                      {s.items
                        .map((i) =>
                          i.variantLabel
                            ? `${i.productName} (${i.variantLabel}) ×${i.quantity}`
                            : `${i.productName} ×${i.quantity}`
                        )
                        .join(', ')}
                    </td>
                    <td className="px-4 py-3">
                      <span className="v-badge bg-ivory text-slate-brand border border-slate-border uppercase text-[10px]">
                        {s.paymentMethod}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right font-bold text-forest tabular-nums whitespace-nowrap">
                      {formatCurrency(s.total, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
