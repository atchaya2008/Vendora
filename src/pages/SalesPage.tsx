import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  Eye,
  ShieldAlert,
  CheckCircle2,
  Loader2,
  Calendar,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { useI18n } from '../context/I18nContext';
import { EmptyState, Modal, PageHeader } from '../components/UI';
import { PaymentMethod, Sale } from '../types';
import { formatCurrency, formatDate, formatDateTime, generateId } from '../utils/format';
import { getEligibleBatches, isBatchExpired } from '../utils/inventory';

interface DraftLine {
  key: string;
  productId: string;
  variantId?: string;
  batchId?: string; // '' = auto FEFO
  quantity: number;
}

export const SalesPage: React.FC = () => {
  const { business, config, products, sales, createSale } = useApp();
  const toast = useToast();
  const { t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);

  // New Sale modal state
  const [newSaleOpen, setNewSaleOpen] = useState(false);
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [discount, setDiscount] = useState('0');
  const [customerName, setCustomerName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [saleError, setSaleError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState('');

  useEffect(() => {
    if (searchParams.get('action') === 'new') {
      openNewSale();
      searchParams.delete('action');
      setSearchParams(searchParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const currency = business?.settings.currency ?? 'INR';
  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const openNewSale = () => {
    setSaleError(null);
    setDiscount('0');
    setCustomerName('');
    setPaymentMethod('upi');
    setNote('');
    setIdempotencyKey(generateId('idem'));
    const first = products.find((p) => p.quantity > 0) ?? products[0];
    if (first) {
      const firstVariant =
        config?.supportsVariants && first.variants
          ? (first.variants.find((v) => v.quantity > 0) ?? first.variants[0])
          : undefined;
      setLines([
        {
          key: generateId('ln'),
          productId: first.id,
          variantId: firstVariant?.id,
          batchId: '',
          quantity: 1,
        },
      ]);
    } else {
      setLines([]);
    }
    setNewSaleOpen(true);
  };

  const addLine = () => {
    const first = products.find((p) => p.quantity > 0) ?? products[0];
    if (!first) return;
    const firstVariant =
      config?.supportsVariants && first.variants
        ? (first.variants.find((v) => v.quantity > 0) ?? first.variants[0])
        : undefined;
    setLines((prev) => [
      ...prev,
      {
        key: generateId('ln'),
        productId: first.id,
        variantId: firstVariant?.id,
        batchId: '',
        quantity: 1,
      },
    ]);
  };

  const updateLine = (key: string, patch: Partial<DraftLine>) => {
    setLines((prev) =>
      prev.map((l) => {
        if (l.key !== key) return l;
        if (patch.productId && patch.productId !== l.productId) {
          const p = productMap.get(patch.productId);
          const firstVar =
            config?.supportsVariants && p?.variants
              ? (p.variants.find((v) => v.quantity > 0) ?? p.variants[0])
              : undefined;
          return {
            ...l,
            productId: patch.productId,
            variantId: firstVar?.id,
            batchId: '',
            quantity: 1,
          };
        }
        return { ...l, ...patch };
      })
    );
  };

  const removeLine = (key: string) => {
    setLines((prev) => prev.filter((l) => l.key !== key));
  };

  const getLineMeta = (l: DraftLine) => {
    const p = productMap.get(l.productId);
    if (!p) return { unitPrice: 0, available: 0, lineTotal: 0, expiredSelected: false };
    if (config?.supportsVariants && p.variants) {
      const v = p.variants.find((x) => x.id === l.variantId);
      const unitPrice = v?.sellingPrice ?? p.sellingPrice;
      const available = v?.quantity ?? 0;
      return {
        unitPrice,
        available,
        lineTotal: unitPrice * Math.max(0, l.quantity),
        expiredSelected: false,
      };
    }
    if (config?.supportsBatches && p.batches) {
      if (l.batchId) {
        const b = p.batches.find((x) => x.id === l.batchId);
        const expired = b ? isBatchExpired(b) : false;
        const available = b && !expired ? b.quantity : 0;
        return {
          unitPrice: p.sellingPrice,
          available,
          lineTotal: p.sellingPrice * Math.max(0, l.quantity),
          expiredSelected: expired,
        };
      }
      const eligibleQty = getEligibleBatches(p.batches).reduce((s, b) => s + b.quantity, 0);
      return {
        unitPrice: p.sellingPrice,
        available: eligibleQty,
        lineTotal: p.sellingPrice * Math.max(0, l.quantity),
        expiredSelected: false,
      };
    }
    return {
      unitPrice: p.sellingPrice,
      available: p.quantity,
      lineTotal: p.sellingPrice * Math.max(0, l.quantity),
      expiredSelected: false,
    };
  };

  const subtotal = lines.reduce((sum, l) => sum + getLineMeta(l).lineTotal, 0);
  const discountNum = Math.max(0, Math.min(Number(discount) || 0, subtotal));
  const finalTotal = Math.max(0, subtotal - discountNum);

  const handleCompleteSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSaleError(null);

    if (lines.length === 0) {
      return setSaleError('Add at least one item to complete this sale.');
    }

    // Client-side pre-validation (backed by atomic transaction check in dataService)
    for (const l of lines) {
      const meta = getLineMeta(l);
      const p = productMap.get(l.productId);
      if (meta.expiredSelected) {
        return setSaleError(
          `Blocked: Selected batch for ${p?.name ?? 'medicine'} is expired and cannot be sold.`
        );
      }
      if (l.quantity <= 0) {
        return setSaleError(`Quantity for ${p?.name ?? 'item'} must be at least 1.`);
      }
      if (l.quantity > meta.available) {
        return setSaleError(
          `Cannot sell ${l.quantity} of ${p?.name ?? 'item'}. Only ${meta.available} eligible unit(s) available.`
        );
      }
    }

    setSubmitting(true);
    try {
      const sale = await createSale({
        items: lines.map((l) => ({
          productId: l.productId,
          quantity: Math.floor(l.quantity),
          variantId: l.variantId,
          batchId: l.batchId || undefined,
        })),
        discount: discountNum,
        customerName,
        paymentMethod,
        note,
        idempotencyKey,
      });
      toast.success(
        `Sale ${sale.invoiceNumber} completed`,
        `Recorded ${formatCurrency(sale.total, currency)} and deducted inventory.`
      );
      setNewSaleOpen(false);
    } catch (err) {
      setSaleError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((s) => {
      if (dateFilter && s.createdAt.slice(0, 10) !== dateFilter) return false;
      if (q) {
        const hay = [
          s.invoiceNumber,
          s.customerName,
          s.paymentMethod,
          ...s.items.map((i) => `${i.productName} ${i.sku} ${i.variantLabel ?? ''}`),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sales, search, dateFilter]);

  const filteredTotal = filteredSales.reduce((sum, s) => sum + s.total, 0);

  if (!business || !config) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('page_sales_title')}
        subtitle={`${filteredSales.length} transaction(s) · Total ${formatCurrency(filteredTotal, currency)}`}
        actions={
          <button
            type="button"
            onClick={openNewSale}
            disabled={products.length === 0}
            className="v-btn-primary"
          >
            <Plus className="h-4 w-4" />
            {t('dash_new_sale')}
          </button>
        }
      />

      {/* Filters */}
      <div className="v-card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-light" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice, product, SKU, or customer..."
            className="v-input pl-9"
          />
        </div>
        <div className="relative sm:w-52">
          <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-light" />
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="v-input pl-9"
            aria-label="Filter by date"
          />
        </div>
        {dateFilter && (
          <button
            type="button"
            onClick={() => setDateFilter('')}
            className="v-btn-secondary text-xs"
          >
            Clear date
          </button>
        )}
      </div>

      {/* Sales Table */}
      <div className="v-card overflow-hidden">
        {filteredSales.length === 0 ? (
          <EmptyState
            icon={<ShoppingCart className="h-6 w-6" />}
            title="No sales transactions found"
            description="Record a sale to automatically deduct inventory and power Vendora analytics."
            action={
              products.length > 0 ? (
                <button type="button" onClick={openNewSale} className="v-btn-primary">
                  <Plus className="h-4 w-4" />
                  Record Sale
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-ivory/75 border-b border-slate-border text-left text-xs font-semibold uppercase tracking-wider text-slate-light">
                  <th className="px-5 py-3">{t('common_invoice')}</th>
                  <th className="px-4 py-3">{t('common_date_time')}</th>
                  <th className="px-4 py-3">{t('common_customer')}</th>
                  <th className="px-4 py-3">{t('common_items')}</th>
                  <th className="px-4 py-3">{t('common_payment')}</th>
                  <th className="px-4 py-3 text-right">{t('common_discount')}</th>
                  <th className="px-4 py-3 text-right">{t('common_total')}</th>
                  <th className="px-5 py-3 text-right">{t('common_actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-border/70">
                {filteredSales.map((s) => (
                  <tr key={s.id} className="hover:bg-ivory/40 transition-colors">
                    <td className="px-5 py-3 font-semibold text-forest whitespace-nowrap">
                      {s.invoiceNumber}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-brand whitespace-nowrap">
                      {formatDateTime(s.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-xs text-forest">
                      {s.customerName || <span className="text-slate-light">Walk-in</span>}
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
                    <td className="px-4 py-3 text-right text-xs text-slate-light tabular-nums">
                      {s.discount > 0 ? `-${formatCurrency(s.discount, currency)}` : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-forest tabular-nums whitespace-nowrap">
                      {formatCurrency(s.total, currency)}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedSale(s)}
                        className="rounded-lg border border-slate-border bg-white px-2.5 py-1 text-xs font-semibold text-forest hover:bg-ivory inline-flex items-center gap-1"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* New Sale Modal */}
      <Modal
        open={newSaleOpen}
        onClose={() => setNewSaleOpen(false)}
        title="Record New Sale"
        subtitle={
          config.supportsBatches
            ? 'Earliest-expiry-first (FEFO) batch deduction. Expired batches are blocked.'
            : config.supportsVariants
              ? 'Inventory deducts strictly from the selected size & color variant.'
              : 'Stock availability is validated before saving.'
        }
        maxWidth="2xl"
      >
        <form onSubmit={handleCompleteSale} className="space-y-4">
          {saleError && (
            <div className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger-text">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{saleError}</span>
            </div>
          )}

          <div className="space-y-2.5">
            {lines.map((l) => {
              const p = productMap.get(l.productId);
              const meta = getLineMeta(l);
              const oversell = l.quantity > meta.available;

              return (
                <div
                  key={l.key}
                  className="rounded-xl border border-slate-border bg-ivory/40 p-3 space-y-2.5"
                >
                  <div className="grid grid-cols-12 gap-2.5 items-end">
                    <div className="col-span-12 sm:col-span-6">
                      <label className="text-[10px] font-semibold uppercase text-slate-light">
                        {config.productNoun}
                      </label>
                      <select
                        value={l.productId}
                        onChange={(e) => updateLine(l.key, { productId: e.target.value })}
                        className="v-input py-1.5 text-xs"
                      >
                        {products.map((prod) => (
                          <option key={prod.id} value={prod.id}>
                            {prod.name} — {formatCurrency(prod.sellingPrice, currency)} (
                            {prod.quantity} {config.supportsBatches ? 'elig.' : 'avail.'})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-span-5 sm:col-span-2">
                      <label className="text-[10px] font-semibold uppercase text-slate-light">
                        Qty
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={l.quantity}
                        onChange={(e) =>
                          updateLine(l.key, {
                            quantity: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                          })
                        }
                        className={`v-input py-1.5 text-xs tabular-nums ${
                          oversell || meta.expiredSelected ? 'border-danger focus:border-danger' : ''
                        }`}
                      />
                    </div>

                    <div className="col-span-5 sm:col-span-3 text-right">
                      <p className="text-[10px] font-semibold uppercase text-slate-light">Line Total</p>
                      <p className="py-1.5 text-sm font-bold text-forest tabular-nums">
                        {formatCurrency(meta.lineTotal, currency)}
                      </p>
                    </div>

                    <div className="col-span-2 sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => removeLine(l.key)}
                        disabled={lines.length <= 1}
                        className="rounded-lg p-1.5 text-slate-light hover:bg-danger-soft hover:text-danger disabled:opacity-35"
                        aria-label="Remove line"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Boutique variant selector */}
                  {config.supportsVariants && p?.variants && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                      <select
                        value={l.variantId ?? ''}
                        onChange={(e) => updateLine(l.key, { variantId: e.target.value })}
                        className="v-input py-1.5 text-xs"
                      >
                        {p.variants.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.size} / {v.color} ({v.sku}) — {v.quantity} in stock
                          </option>
                        ))}
                      </select>
                      <span
                        className={`text-[11px] font-medium ${
                          oversell ? 'text-danger' : 'text-slate-brand'
                        }`}
                      >
                        {oversell
                          ? `Exceeds available variant stock (${meta.available})`
                          : `Available in this variant: ${meta.available}`}
                      </span>
                    </div>
                  )}

                  {/* Pharmacy batch selector */}
                  {config.supportsBatches && p?.batches && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                      <select
                        value={l.batchId ?? ''}
                        onChange={(e) => updateLine(l.key, { batchId: e.target.value })}
                        className="v-input py-1.5 text-xs"
                      >
                        <option value="">
                          Auto: Earliest-Expiry-First (FEFO) — {meta.available} eligible
                        </option>
                        {[...p.batches]
                          .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))
                          .map((b) => {
                            const expired = isBatchExpired(b);
                            return (
                              <option key={b.id} value={b.id} disabled={expired || b.quantity === 0}>
                                {b.batchNumber} · Exp {formatDate(b.expiryDate)} · {b.quantity} left
                                {expired ? ' [EXPIRED - BLOCKED]' : ''}
                              </option>
                            );
                          })}
                      </select>
                      <span
                        className={`text-[11px] font-medium ${
                          oversell || meta.expiredSelected ? 'text-danger' : 'text-emerald-hover'
                        }`}
                      >
                        {oversell
                          ? `Insufficient eligible stock (${meta.available} available)`
                          : 'Expired batches automatically blocked'}
                      </span>
                    </div>
                  )}

                  {!config.supportsVariants && !config.supportsBatches && oversell && (
                    <p className="text-[11px] font-medium text-danger">
                      Exceeds available stock ({meta.available} {p?.unit || 'units'}).
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <button type="button" onClick={addLine} className="v-btn-secondary py-1.5 text-xs">
            <Plus className="h-3.5 w-3.5" />
            Add Another Item
          </button>

          <div className="grid gap-3 sm:grid-cols-3 pt-3 border-t border-slate-border">
            <div>
              <label className="v-label">Customer Name (Optional)</label>
              <input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Walk-in customer"
                className="v-input py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="v-label">Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="v-input py-1.5 text-xs"
              >
                <option value="upi">UPI</option>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="wallet">Digital Wallet</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="v-label">Discount ({currency})</label>
              <input
                type="number"
                min="0"
                step="1"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="v-input py-1.5 text-xs tabular-nums"
              />
            </div>
          </div>

          {/* Totals Box */}
          <div className="rounded-xl bg-forest text-white p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-xs text-white/75 space-y-0.5">
              <p>Subtotal: {formatCurrency(subtotal, currency)}</p>
              <p>Discount: −{formatCurrency(discountNum, currency)}</p>
            </div>
            <div className="text-right">
              <p className="text-[11px] uppercase tracking-wider text-mint/80 font-semibold">
                Final Total
              </p>
              <p className="text-2xl font-bold tabular-nums">
                {formatCurrency(finalTotal, currency)}
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setNewSaleOpen(false)}
              className="v-btn-secondary"
              disabled={submitting}
            >
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="v-btn-primary px-6">
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Completing sale...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Complete Sale
                </>
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* Sale Detail Modal */}
      <Modal
        open={Boolean(selectedSale)}
        onClose={() => setSelectedSale(null)}
        title={`Invoice ${selectedSale?.invoiceNumber ?? ''}`}
        subtitle={selectedSale ? formatDateTime(selectedSale.createdAt) : ''}
        maxWidth="lg"
      >
        {selectedSale && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs rounded-xl bg-ivory p-3.5 border border-slate-border">
              <div>
                <p className="text-slate-light font-semibold uppercase text-[10px]">Customer</p>
                <p className="mt-0.5 font-semibold text-forest">
                  {selectedSale.customerName || 'Walk-in'}
                </p>
              </div>
              <div>
                <p className="text-slate-light font-semibold uppercase text-[10px]">Payment</p>
                <p className="mt-0.5 font-semibold text-forest uppercase">
                  {selectedSale.paymentMethod}
                </p>
              </div>
              <div>
                <p className="text-slate-light font-semibold uppercase text-[10px]">Items</p>
                <p className="mt-0.5 font-semibold text-forest">
                  {selectedSale.items.reduce((s, i) => s + i.quantity, 0)} units
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-border overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-ivory/70 border-b border-slate-border text-left uppercase text-slate-light">
                    <th className="px-4 py-2.5">Item Snapshot</th>
                    <th className="px-3 py-2.5 text-right">Price</th>
                    <th className="px-3 py-2.5 text-right">Qty</th>
                    <th className="px-4 py-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-border/60">
                  {selectedSale.items.map((item, idx) => (
                    <tr key={idx}>
                      <td className="px-4 py-2.5">
                        <p className="font-semibold text-forest">{item.productName}</p>
                        <p className="text-[11px] text-slate-light font-mono">
                          {item.sku}
                          {item.variantLabel ? ` · ${item.variantLabel}` : ''}
                        </p>
                        {item.batchDeductions && item.batchDeductions.length > 0 && (
                          <p className="text-[10px] text-emerald-hover mt-0.5">
                            Batches:{' '}
                            {item.batchDeductions
                              .map((b) => `${b.batchNumber} (×${b.quantity}, exp ${b.expiryDate})`)
                              .join(', ')}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-brand">
                        {formatCurrency(item.unitPrice, currency)}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums font-medium text-forest">
                        {item.quantity}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-bold text-forest">
                        {formatCurrency(item.lineTotal, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col items-end gap-1 text-sm pt-2">
              <p className="text-xs text-slate-brand">
                Subtotal: {formatCurrency(selectedSale.subtotal, currency)}
              </p>
              {selectedSale.discount > 0 && (
                <p className="text-xs text-slate-brand">
                  Discount: −{formatCurrency(selectedSale.discount, currency)}
                </p>
              )}
              <p className="text-lg font-bold text-forest tabular-nums">
                Total: {formatCurrency(selectedSale.total, currency)}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
