import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, CheckCircle2, Info, ArrowRight, Plus, Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { useI18n } from '../context/I18nContext';
import { EmptyState, Modal, PageHeader, StatCard } from '../components/UI';
import { ReorderRecommendation } from '../types';
import { computeReorderRecommendations } from '../utils/intelligence';
import { formatCurrency, offsetYMD, todayYMD } from '../utils/format';

export const RestockPage: React.FC = () => {
  const { business, config, products, sales, adjustStock, addBatch } = useApp();
  const toast = useToast();
  const { t } = useI18n();

  const [periodDays, setPeriodDays] = useState(14);
  const [restockTarget, setRestockTarget] = useState<ReorderRecommendation | null>(null);
  const [restockQty, setRestockQty] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState(offsetYMD(240));
  const [busy, setBusy] = useState(false);

  const currency = business?.settings.currency ?? 'INR';
  const coverDays = business?.settings.targetCoverDays ?? 14;

  const recs = useMemo(() => {
    if (!business) return [];
    return computeReorderRecommendations(
      products,
      sales,
      business.businessType,
      coverDays,
      periodDays
    );
  }, [business, products, sales, coverDays, periodDays]);

  const totalCost = recs.reduce((sum, r) => sum + r.estimatedCost, 0);
  const criticalCount = recs.filter((r) => r.priority === 'critical').length;

  const openRestock = (rec: ReorderRecommendation) => {
    setRestockTarget(rec);
    setRestockQty(String(rec.recommendedQty));
    setBatchNumber(`R-${new Date().getFullYear().toString().slice(-2)}${Math.floor(10 + Math.random() * 89)}`);
    setExpiryDate(offsetYMD(240));
  };

  const handleConfirmRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockTarget || !business) return;
    const qty = Math.floor(Number(restockQty));
    if (!Number.isFinite(qty) || qty <= 0) {
      return toast.error('Invalid quantity', 'Enter a positive whole number.');
    }

    setBusy(true);
    try {
      if (business.businessType === 'pharmacy') {
        if (!batchNumber.trim()) {
          setBusy(false);
          return toast.error('Batch number required');
        }
        await addBatch(restockTarget.productId, {
          batchNumber: batchNumber.trim(),
          quantity: qty,
          expiryDate,
          purchaseDate: todayYMD(),
          purchaseCost: restockTarget.unitCost,
        });
      } else {
        await adjustStock(
          restockTarget.productId,
          qty,
          `Smart reorder (${coverDays}d target coverage)`,
          'restock',
          restockTarget.variantId
        );
      }
      toast.success(
        'Stock replenished',
        `Added ${qty} units to ${restockTarget.productName}${restockTarget.variantLabel ? ` (${restockTarget.variantLabel})` : ''}.`
      );
      setRestockTarget(null);
    } catch (err) {
      toast.error('Restock failed', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!business || !config) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('page_restock_title')}
        subtitle={`Smart Reorder Assistant · Target coverage: ${coverDays} days (editable in Settings)`}
        actions={
          <>
            <select
              value={periodDays}
              onChange={(e) => setPeriodDays(Number(e.target.value))}
              className="v-input w-auto py-2 text-xs font-medium"
              aria-label="Sales velocity window"
            >
              <option value={7}>Velocity: Last 7 days</option>
              <option value={14}>Velocity: Last 14 days</option>
              <option value={30}>Velocity: Last 30 days</option>
            </select>
            <Link to="/settings" className="v-btn-secondary text-xs">
              Configure Targets
            </Link>
          </>
        }
      />

      {/* Explainable Formula Notice */}
      <div className="rounded-xl border border-emerald-brand/25 bg-emerald-soft/50 p-4 flex items-start gap-3">
        <Info className="h-4.5 w-4.5 text-emerald-hover shrink-0 mt-0.5" />
        <p className="text-xs text-forest leading-relaxed">
          <strong>Transparent rule-based math:</strong>{' '}
          Target Stock = Avg Daily Sales × {coverDays} days. Recommended Reorder = max(0, Target
          Stock − {config.supportsBatches ? 'Eligible Non-Expired Stock' : 'Current Stock'}). When
          an item has no recent sales history, Vendora falls back to your minimum-stock threshold.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label={t('restock_items_count')}
          value={recs.length}
          sublabel={config.supportsVariants ? 'Variant-level SKUs' : config.productNounPlural}
          icon={<RefreshCw className="h-5 w-5" />}
          tone={recs.length > 0 ? 'amber' : 'emerald'}
        />
        <StatCard
          label={t('restock_critical')}
          value={criticalCount}
          sublabel="Out of stock or ≤ 4 days left"
          icon={<ArrowRight className="h-5 w-5" />}
          tone={criticalCount > 0 ? 'danger' : 'default'}
        />
        <StatCard
          label={t('restock_budget')}
          value={formatCurrency(totalCost, currency)}
          sublabel="Based on stored purchase costs"
          icon={<Plus className="h-5 w-5" />}
          tone="emerald"
        />
      </div>

      <div className="v-card overflow-hidden">
        {recs.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="h-6 w-6 text-emerald-brand" />}
            title="You are well stocked!"
            description={`No ${config.productNounPlural.toLowerCase()} currently fall below your ${coverDays}-day target coverage or minimum stock threshold.`}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-ivory/75 border-b border-slate-border text-left text-xs font-semibold uppercase tracking-wider text-slate-light">
                  <th className="px-5 py-3">{config.supportsVariants ? 'Style / Variant' : config.productNoun}</th>
                  <th className="px-3 py-3 text-right">Current</th>
                  <th className="px-3 py-3 text-right">Avg / Day</th>
                  <th className="px-3 py-3 text-right">Days Left</th>
                  <th className="px-3 py-3 text-right">Suggested</th>
                  <th className="px-3 py-3 text-right">Est. Cost</th>
                  <th className="px-4 py-3">Why Recommended</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-border/70">
                {recs.map((r) => (
                  <tr key={`${r.productId}_${r.variantId ?? 'base'}`} className="hover:bg-ivory/40">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 rounded-full shrink-0 ${
                            r.priority === 'critical'
                              ? 'bg-danger'
                              : r.priority === 'high'
                                ? 'bg-amber-brand'
                                : 'bg-emerald-brand'
                          }`}
                        />
                        <div>
                          <p className="font-semibold text-forest">{r.productName}</p>
                          <p className="text-[11px] text-slate-light font-mono">
                            {r.variantLabel ? `${r.variantLabel} · ` : ''}
                            {r.sku}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-semibold tabular-nums text-forest">
                      {r.currentStock}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-slate-brand">
                      {r.avgDailySales.toFixed(1)}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">
                      {r.currentStock <= 0 ? (
                        <span className="text-xs font-semibold text-danger">0d (Out)</span>
                      ) : r.daysRemaining === null ? (
                        <span className="text-xs text-slate-light">—</span>
                      ) : (
                        <span className="text-xs font-semibold text-forest">
                          ~{Math.floor(r.daysRemaining)}d
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right font-bold text-emerald-hover tabular-nums">
                      +{r.recommendedQty}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-slate-brand whitespace-nowrap">
                      {formatCurrency(r.estimatedCost, currency)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-brand max-w-xs leading-snug">
                      {r.reason}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openRestock(r)}
                        className="v-btn-primary py-1.5 px-3 text-xs"
                      >
                        {config.supportsBatches ? '+ Batch' : 'Restock'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quick Restock Modal */}
      <Modal
        open={Boolean(restockTarget)}
        onClose={() => setRestockTarget(null)}
        title={config.supportsBatches ? 'Restock via New Batch' : 'Apply Restock'}
        subtitle={
          restockTarget
            ? `${restockTarget.productName}${restockTarget.variantLabel ? ` (${restockTarget.variantLabel})` : ''}`
            : ''
        }
        maxWidth="sm"
      >
        <form onSubmit={handleConfirmRestock} className="space-y-4">
          <div>
            <label className="v-label">Quantity to Add</label>
            <input
              type="number"
              min="1"
              step="1"
              value={restockQty}
              onChange={(e) => setRestockQty(e.target.value)}
              className="v-input tabular-nums"
              required
            />
          </div>
          {config.supportsBatches && (
            <>
              <div>
                <label className="v-label">Batch Number *</label>
                <input
                  value={batchNumber}
                  onChange={(e) => setBatchNumber(e.target.value)}
                  className="v-input font-mono"
                  required
                />
              </div>
              <div>
                <label className="v-label">Expiry Date *</label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="v-input"
                  required
                />
              </div>
            </>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRestockTarget(null)} className="v-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="v-btn-primary">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirm Restock
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
