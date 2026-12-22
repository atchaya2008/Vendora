import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Package,
  SlidersHorizontal,
  ChevronDown,
  ChevronRight,
  Layers,
  CalendarClock,
  History,
  ArrowUpDown,
  Loader2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { useI18n } from '../context/I18nContext';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  PageHeader,
  StatusBadge,
} from '../components/UI';
import { ProductFormModal } from '../components/ProductFormModal';
import { InventoryStatus, Product } from '../types';
import {
  daysUntil,
  formatCurrency,
  formatDate,
  formatDateTime,
  offsetYMD,
  todayYMD,
} from '../utils/format';
import {
  getExpiredBatchQuantity,
  getProductStatus,
  getVariantStatus,
  isBatchExpired,
  isBatchExpiringSoon,
} from '../utils/inventory';

type SortKey = 'name' | 'quantity_asc' | 'quantity_desc' | 'price_desc' | 'expiry_asc';

export const InventoryPage: React.FC = () => {
  const {
    business,
    config,
    products,
    stockMovements,
    globalSearch,
    setGlobalSearch,
    saveProduct,
    removeProduct,
    adjustStock,
    addBatch,
  } = useApp();
  const toast = useToast();
  const { t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | InventoryStatus>('all');
  const [sizeFilter, setSizeFilter] = useState('all');
  const [colorFilter, setColorFilter] = useState('all');
  const [seasonFilter, setSeasonFilter] = useState('all');
  const [sortBy, setSortBy] = useState<SortKey>('name');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Stock adjustment modal
  const [adjustTarget, setAdjustTarget] = useState<{
    product: Product;
    variantId?: string;
    variantLabel?: string;
  } | null>(null);
  const [adjustMode, setAdjustMode] = useState<'add' | 'remove'>('add');
  const [adjustQty, setAdjustQty] = useState('10');
  const [adjustNote, setAdjustNote] = useState('');
  const [adjustBusy, setAdjustBusy] = useState(false);

  // Pharmacy add batch modal
  const [batchTarget, setBatchTarget] = useState<Product | null>(null);
  const [batchNum, setBatchNum] = useState('');
  const [batchQty, setBatchQty] = useState('25');
  const [batchExpiry, setBatchExpiry] = useState(offsetYMD(240));
  const [batchPurchaseDate, setBatchPurchaseDate] = useState(todayYMD());
  const [batchCost, setBatchCost] = useState('');
  const [batchBusy, setBatchBusy] = useState(false);

  // Movement history modal
  const [historyTarget, setHistoryTarget] = useState<Product | null>(null);

  useEffect(() => {
    if (searchParams.get('action') === 'add') {
      setEditing(null);
      setFormOpen(true);
      searchParams.delete('action');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const currency = business?.settings.currency ?? 'INR';
  const expiryDays = business?.settings.expiryAlertDays ?? 14;

  const availableSizes = useMemo(() => {
    const s = new Set<string>();
    products.forEach((p) => p.variants?.forEach((v) => s.add(v.size)));
    return [...s];
  }, [products]);

  const availableColors = useMemo(() => {
    const s = new Set<string>();
    products.forEach((p) => p.variants?.forEach((v) => s.add(v.color)));
    return [...s];
  }, [products]);

  const filtered = useMemo(() => {
    if (!business) return [];
    const q = globalSearch.trim().toLowerCase();

    return products
      .filter((p) => {
        if (q) {
          const hay = [
            p.name,
            p.sku,
            p.category,
            p.brand,
            p.supplier,
            p.genericName,
            p.seasonTag,
            ...(p.variants ?? []).map((v) => `${v.sku} ${v.size} ${v.color}`),
            ...(p.batches ?? []).map((b) => b.batchNumber),
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
        if (statusFilter !== 'all') {
          if (getProductStatus(p, business.businessType, expiryDays) !== statusFilter) return false;
        }
        if (business.businessType === 'boutique') {
          if (sizeFilter !== 'all' && !(p.variants ?? []).some((v) => v.size === sizeFilter)) {
            return false;
          }
          if (colorFilter !== 'all' && !(p.variants ?? []).some((v) => v.color === colorFilter)) {
            return false;
          }
        }
        if (business.businessType === 'stationery' && seasonFilter !== 'all') {
          if ((p.seasonTag || '') !== seasonFilter) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'quantity_asc') return a.quantity - b.quantity;
        if (sortBy === 'quantity_desc') return b.quantity - a.quantity;
        if (sortBy === 'price_desc') return b.sellingPrice - a.sellingPrice;
        if (sortBy === 'expiry_asc') {
          const ea = a.expiryDate ?? a.batches?.[0]?.expiryDate ?? '9999-12-31';
          const eb = b.expiryDate ?? b.batches?.[0]?.expiryDate ?? '9999-12-31';
          return ea.localeCompare(eb);
        }
        return a.name.localeCompare(b.name);
      });
  }, [
    business,
    products,
    globalSearch,
    categoryFilter,
    statusFilter,
    sizeFilter,
    colorFilter,
    seasonFilter,
    sortBy,
    expiryDays,
  ]);

  if (!business || !config) return null;

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSave = async (
    data: Omit<Product, 'id' | 'businessId' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => {
    await saveProduct(data);
    toast.success(
      data.id ? `${config.productNoun} updated` : `${config.productNoun} added`,
      `${data.name} saved to your ${config.shortLabel} inventory.`
    );
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await removeProduct(deleting.id);
      toast.success('Deleted', `${deleting.name} was removed from inventory.`);
      setDeleting(null);
    } catch (err) {
      toast.error('Delete failed', (err as Error).message);
    } finally {
      setDeleteBusy(false);
    }
  };

  const openAdjust = (product: Product, variantId?: string, variantLabel?: string) => {
    setAdjustTarget({ product, variantId, variantLabel });
    setAdjustMode('add');
    setAdjustQty(config.supportsBulk ? '50' : '10');
    setAdjustNote(config.supportsBulk ? 'Bulk stock purchase' : 'Manual stock adjustment');
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    const qty = Math.floor(Number(adjustQty));
    if (!Number.isFinite(qty) || qty <= 0) {
      toast.error('Invalid quantity', 'Enter a positive whole number.');
      return;
    }
    const delta = adjustMode === 'add' ? qty : -qty;
    setAdjustBusy(true);
    try {
      await adjustStock(
        adjustTarget.product.id,
        delta,
        adjustNote || 'Stock adjustment',
        adjustMode === 'add' ? (config.supportsBulk ? 'bulk_update' : 'restock') : 'adjustment',
        adjustTarget.variantId
      );
      toast.success(
        'Stock updated',
        `${adjustTarget.product.name}${adjustTarget.variantLabel ? ` (${adjustTarget.variantLabel})` : ''} ${delta > 0 ? `+${delta}` : delta}.`
      );
      setAdjustTarget(null);
    } catch (err) {
      toast.error('Adjustment failed', (err as Error).message);
    } finally {
      setAdjustBusy(false);
    }
  };

  const openAddBatch = (product: Product) => {
    setBatchTarget(product);
    setBatchNum(`B-${new Date().getFullYear().toString().slice(-2)}${Math.floor(10 + Math.random() * 89)}`);
    setBatchQty('25');
    setBatchExpiry(offsetYMD(240));
    setBatchPurchaseDate(todayYMD());
    setBatchCost(String(product.purchaseCost));
  };

  const handleBatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchTarget) return;
    if (!batchNum.trim()) return toast.error('Batch number required');
    const qty = Math.floor(Number(batchQty));
    if (!Number.isFinite(qty) || qty <= 0) return toast.error('Quantity must be > 0');
    setBatchBusy(true);
    try {
      await addBatch(batchTarget.id, {
        batchNumber: batchNum.trim(),
        quantity: qty,
        expiryDate: batchExpiry,
        purchaseDate: batchPurchaseDate,
        purchaseCost: Number(batchCost) || batchTarget.purchaseCost,
      });
      toast.success('Batch recorded', `Added ${qty} units to ${batchTarget.name} (${batchNum.trim()}).`);
      setBatchTarget(null);
      setExpandedIds((prev) => new Set(prev).add(batchTarget.id));
    } catch (err) {
      toast.error('Could not add batch', (err as Error).message);
    } finally {
      setBatchBusy(false);
    }
  };

  const productMovements = historyTarget
    ? stockMovements.filter((m) => m.productId === historyTarget.id)
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('page_inventory_title')}
        subtitle={`Showing ${filtered.length} of ${products.length} ${config.productNounPlural.toLowerCase()} in ${business.shopName}`}
        actions={
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            className="v-btn-primary"
          >
            <Plus className="h-4 w-4" />
            {t('common_add')} {config.productNoun}
          </button>
        }
      />

      {/* Filter Toolbar */}
      <div className="v-card p-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-light" />
            <input
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder={`Search name, SKU${config.supportsBatches ? ', batch' : ''}${config.supportsVariants ? ', size/color' : ''}...`}
              className="v-input pl-9"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="v-input"
            aria-label="Filter by category"
          >
            <option value="all">{t('common_all_categories')}</option>
            {config.categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | InventoryStatus)}
            className="v-input"
            aria-label="Filter by stock status"
          >
            <option value="all">{t('common_all_statuses')}</option>
            <option value="in_stock">{t('status_in_stock')}</option>
            <option value="low_stock">{t('status_low_stock')}</option>
            <option value="out_of_stock">{t('status_out_of_stock')}</option>
            {config.supportsExpiry && (
              <>
                <option value="expiring_soon">{t('status_expiring_soon')}</option>
                <option value="expired">{t('status_expired')}</option>
              </>
            )}
          </select>

          <div className="relative">
            <ArrowUpDown className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-light" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="v-input pl-8"
              aria-label="Sort products"
            >
              <option value="name">Sort: Name (A–Z)</option>
              <option value="quantity_asc">Sort: Stock (Low–High)</option>
              <option value="quantity_desc">Sort: Stock (High–Low)</option>
              <option value="price_desc">Sort: Price (High–Low)</option>
              {config.supportsExpiry && <option value="expiry_asc">Sort: Expiry (Soonest)</option>}
            </select>
          </div>
        </div>

        {/* Specialized secondary filters */}
        {(config.supportsVariants || config.supportsSeasons) && (
          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-border/70">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-light flex items-center gap-1">
              <SlidersHorizontal className="h-3 w-3" />
              {config.supportsVariants ? 'Variant Filters:' : 'Season Filter:'}
            </span>
            {config.supportsVariants && (
              <>
                <select
                  value={sizeFilter}
                  onChange={(e) => setSizeFilter(e.target.value)}
                  className="v-input w-auto py-1.5 text-xs"
                >
                  <option value="all">All Sizes</option>
                  {availableSizes.map((s) => (
                    <option key={s} value={s}>
                      Size {s}
                    </option>
                  ))}
                </select>
                <select
                  value={colorFilter}
                  onChange={(e) => setColorFilter(e.target.value)}
                  className="v-input w-auto py-1.5 text-xs"
                >
                  <option value="all">All Colors</option>
                  {availableColors.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </>
            )}
            {config.supportsSeasons && (
              <select
                value={seasonFilter}
                onChange={(e) => setSeasonFilter(e.target.value)}
                className="v-input w-auto py-1.5 text-xs"
              >
                <option value="all">All Seasons</option>
                {config.seasonTags?.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>

      {/* Inventory Table */}
      <div className="v-card overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Package className="h-6 w-6" />}
            title={`No ${config.productNounPlural.toLowerCase()} found`}
            description={
              products.length === 0
                ? `Start by adding your first ${config.productNoun.toLowerCase()} to unlock stock alerts, sales tracking, and intelligence.`
                : 'Try clearing your search or status filters.'
            }
            action={
              products.length === 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditing(null);
                    setFormOpen(true);
                  }}
                  className="v-btn-primary"
                >
                  <Plus className="h-4 w-4" />
                  Add First {config.productNoun}
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-ivory/75 border-b border-slate-border text-left text-xs font-semibold uppercase tracking-wider text-slate-light">
                  {(config.supportsVariants || config.supportsBatches) && (
                    <th className="pl-4 pr-1 py-3 w-8" />
                  )}
                  <th className="px-4 py-3">{config.productNoun}</th>
                  <th className="px-4 py-3">{t('common_category')}</th>
                  {config.supportsSeasons && <th className="px-4 py-3">Season</th>}
                  {config.type === 'grocery' && <th className="px-4 py-3">Expiry</th>}
                  {config.supportsVariants && <th className="px-4 py-3 text-center">Variants</th>}
                  {config.supportsBatches && <th className="px-4 py-3 text-center">Batches</th>}
                  <th className="px-4 py-3 text-right">{t('common_price')}</th>
                  <th className="px-4 py-3 text-right">
                    {config.supportsBatches ? 'Eligible Stock' : t('common_stock')}
                  </th>
                  <th className="px-4 py-3">{t('common_status')}</th>
                  <th className="px-4 py-3 text-right">{t('common_actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-border/70">
                {filtered.map((p) => {
                  const status = getProductStatus(p, business.businessType, expiryDays);
                  const isExpanded = expandedIds.has(p.id);
                  const expiredBatchQty =
                    config.supportsBatches && p.batches ? getExpiredBatchQuantity(p.batches) : 0;

                  return (
                    <React.Fragment key={p.id}>
                      <tr className="hover:bg-ivory/40 transition-colors">
                        {(config.supportsVariants || config.supportsBatches) && (
                          <td className="pl-4 pr-1 py-3">
                            <button
                              type="button"
                              onClick={() => toggleExpand(p.id)}
                              className="rounded p-1 text-slate-brand hover:bg-ivory hover:text-forest"
                              aria-label={isExpanded ? 'Collapse details' : 'Expand details'}
                            >
                              {isExpanded ? (
                                <ChevronDown className="h-4 w-4" />
                              ) : (
                                <ChevronRight className="h-4 w-4" />
                              )}
                            </button>
                          </td>
                        )}

                        <td className="px-4 py-3">
                          <div className="font-semibold text-forest">{p.name}</div>
                          <div className="text-[11px] text-slate-light font-mono">
                            {p.sku}
                            {p.brand ? ` · ${p.brand}` : ''}
                            {p.designStyle ? ` · ${p.designStyle}` : ''}
                            {p.strength ? ` · ${p.strength}` : ''}
                          </div>
                        </td>

                        <td className="px-4 py-3 text-xs text-slate-brand">{p.category}</td>

                        {config.supportsSeasons && (
                          <td className="px-4 py-3">
                            {p.seasonTag ? (
                              <span className="v-badge bg-ivory text-forest border border-slate-border">
                                {p.seasonTag}
                              </span>
                            ) : (
                              <span className="text-xs text-slate-light">—</span>
                            )}
                          </td>
                        )}

                        {config.type === 'grocery' && (
                          <td className="px-4 py-3 text-xs whitespace-nowrap">
                            {p.expiryDate ? (
                              <span
                                className={
                                  (daysUntil(p.expiryDate) ?? 99) < 0
                                    ? 'font-semibold text-danger'
                                    : (daysUntil(p.expiryDate) ?? 99) <= expiryDays
                                      ? 'font-semibold text-amber-text'
                                      : 'text-slate-brand'
                                }
                              >
                                {formatDate(p.expiryDate)}
                              </span>
                            ) : (
                              <span className="text-slate-light">—</span>
                            )}
                          </td>
                        )}

                        {config.supportsVariants && (
                          <td className="px-4 py-3 text-center">
                            <button
                              type="button"
                              onClick={() => toggleExpand(p.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-border bg-ivory px-2 py-0.5 text-xs font-medium text-forest hover:border-emerald-brand"
                            >
                              <Layers className="h-3 w-3 text-emerald-brand" />
                              {p.variants?.length ?? 0}
                            </button>
                          </td>
                        )}

                        {config.supportsBatches && (
                          <td className="px-4 py-3 text-center">
                            <button
                              type="button"
                              onClick={() => toggleExpand(p.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-border bg-ivory px-2 py-0.5 text-xs font-medium text-forest hover:border-emerald-brand"
                            >
                              <CalendarClock className="h-3 w-3 text-emerald-brand" />
                              {p.batches?.length ?? 0}
                            </button>
                          </td>
                        )}

                        <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                          <div className="font-semibold text-forest">
                            {formatCurrency(p.sellingPrice, currency)}
                          </div>
                          <div className="text-[11px] text-slate-light">
                            Cost {formatCurrency(p.purchaseCost, currency)}
                          </div>
                        </td>

                        <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                          <div className="font-bold text-forest">
                            {p.quantity}{' '}
                            <span className="text-xs font-normal text-slate-light">
                              {p.unit || 'pcs'}
                            </span>
                          </div>
                          {expiredBatchQty > 0 ? (
                            <div className="text-[11px] font-medium text-danger">
                              +{expiredBatchQty} expired
                            </div>
                          ) : (
                            <div className="text-[11px] text-slate-light">
                              Min {p.minimumStock}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          <StatusBadge status={status} />
                        </td>

                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {config.supportsBatches ? (
                              <button
                                type="button"
                                onClick={() => openAddBatch(p)}
                                className="rounded-lg border border-slate-border bg-white px-2.5 py-1 text-xs font-semibold text-emerald-brand hover:bg-emerald-soft"
                                title="Record new batch"
                              >
                                + Batch
                              </button>
                            ) : !config.supportsVariants ? (
                              <button
                                type="button"
                                onClick={() => openAdjust(p)}
                                className="rounded-lg border border-slate-border bg-white px-2.5 py-1 text-xs font-semibold text-forest hover:bg-ivory"
                                title={config.supportsBulk ? 'Bulk adjust stock' : 'Adjust stock'}
                              >
                                {config.supportsBulk ? 'Bulk ±' : '± Stock'}
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => setHistoryTarget(p)}
                              className="rounded-lg p-1.5 text-slate-light hover:bg-ivory hover:text-forest"
                              title="View stock history"
                              aria-label="View stock history"
                            >
                              <History className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditing(p);
                                setFormOpen(true);
                              }}
                              className="rounded-lg p-1.5 text-slate-light hover:bg-ivory hover:text-forest"
                              title="Edit"
                              aria-label="Edit"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleting(p)}
                              className="rounded-lg p-1.5 text-slate-light hover:bg-danger-soft hover:text-danger"
                              title="Delete"
                              aria-label="Delete"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Boutique Expanded Variant Sub-table */}
                      {config.supportsVariants && isExpanded && (
                        <tr className="bg-ivory/60">
                          <td colSpan={9} className="px-6 py-4">
                            <div className="rounded-xl border border-slate-border bg-white overflow-hidden">
                              <div className="px-4 py-2.5 border-b border-slate-border bg-ivory/50 flex items-center justify-between">
                                <span className="text-xs font-bold text-forest">
                                  Independent Variant Stock — {p.name}
                                </span>
                                <span className="text-[11px] text-slate-brand">
                                  {p.variants?.length ?? 0} size/color SKUs
                                </span>
                              </div>
                              <table className="w-full text-xs">
                                <thead>
                                  <tr className="border-b border-slate-border text-left uppercase text-slate-light">
                                    <th className="px-4 py-2">Size</th>
                                    <th className="px-4 py-2">Color</th>
                                    <th className="px-4 py-2">SKU</th>
                                    <th className="px-4 py-2 text-right">Stock</th>
                                    <th className="px-4 py-2 text-right">Min</th>
                                    <th className="px-4 py-2">Status</th>
                                    <th className="px-4 py-2 text-right">Quick Adjust</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-border/60">
                                  {(p.variants ?? []).map((v) => (
                                    <tr key={v.id}>
                                      <td className="px-4 py-2 font-semibold text-forest">{v.size}</td>
                                      <td className="px-4 py-2 text-forest">{v.color}</td>
                                      <td className="px-4 py-2 font-mono text-slate-light">{v.sku}</td>
                                      <td className="px-4 py-2 text-right font-bold tabular-nums text-forest">
                                        {v.quantity}
                                      </td>
                                      <td className="px-4 py-2 text-right tabular-nums text-slate-light">
                                        {v.minimumStock}
                                      </td>
                                      <td className="px-4 py-2">
                                        <StatusBadge status={getVariantStatus(v)} />
                                      </td>
                                      <td className="px-4 py-2 text-right">
                                        <button
                                          type="button"
                                          onClick={() => openAdjust(p, v.id, `${v.size} / ${v.color}`)}
                                          className="rounded border border-slate-border px-2 py-0.5 font-semibold text-emerald-brand hover:bg-emerald-soft"
                                        >
                                          ± Adjust
                                        </button>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}

                      {/* Pharmacy Expanded Batch Sub-table */}
                      {config.supportsBatches && isExpanded && (
                        <tr className="bg-ivory/60">
                          <td colSpan={9} className="px-6 py-4">
                            <div className="rounded-xl border border-slate-border bg-white overflow-hidden">
                              <div className="px-4 py-2.5 border-b border-slate-border bg-ivory/50 flex items-center justify-between">
                                <span className="text-xs font-bold text-forest">
                                  Batch Inventory — {p.name}{' '}
                                  {p.genericName && (
                                    <span className="font-normal text-slate-brand">
                                      ({p.genericName})
                                    </span>
                                  )}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => openAddBatch(p)}
                                  className="text-xs font-semibold text-emerald-brand hover:underline"
                                >
                                  + Record New Batch
                                </button>
                              </div>
                              <table className="w-full text-xs">
                                <thead>
                                  <tr className="border-b border-slate-border text-left uppercase text-slate-light">
                                    <th className="px-4 py-2">Batch Number</th>
                                    <th className="px-4 py-2">Purchase Date</th>
                                    <th className="px-4 py-2">Expiry Date</th>
                                    <th className="px-4 py-2 text-right">Cost</th>
                                    <th className="px-4 py-2 text-right">Available</th>
                                    <th className="px-4 py-2">Eligibility</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-border/60">
                                  {[...(p.batches ?? [])]
                                    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))
                                    .map((b) => {
                                      const expired = isBatchExpired(b);
                                      const expiring = isBatchExpiringSoon(b, expiryDays);
                                      const dLeft = daysUntil(b.expiryDate) ?? 0;
                                      return (
                                        <tr
                                          key={b.id}
                                          className={expired && b.quantity > 0 ? 'bg-danger-soft/30' : ''}
                                        >
                                          <td className="px-4 py-2 font-mono font-semibold text-forest">
                                            {b.batchNumber}
                                          </td>
                                          <td className="px-4 py-2 text-slate-brand">
                                            {formatDate(b.purchaseDate)}
                                          </td>
                                          <td className="px-4 py-2 font-medium text-forest">
                                            {formatDate(b.expiryDate)}
                                          </td>
                                          <td className="px-4 py-2 text-right tabular-nums text-slate-brand">
                                            {formatCurrency(b.purchaseCost || p.purchaseCost, currency)}
                                          </td>
                                          <td className="px-4 py-2 text-right font-bold tabular-nums text-forest">
                                            {b.quantity}
                                          </td>
                                          <td className="px-4 py-2">
                                            {b.quantity === 0 ? (
                                              <span className="v-badge bg-ivory text-slate-light border border-slate-border">
                                                Depleted
                                              </span>
                                            ) : expired ? (
                                              <StatusBadge
                                                status="expired"
                                                labelOverride="Expired · Sale Blocked"
                                              />
                                            ) : expiring ? (
                                              <StatusBadge
                                                status="expiring_soon"
                                                labelOverride={`Eligible · ${dLeft}d left`}
                                              />
                                            ) : (
                                              <StatusBadge
                                                status="in_stock"
                                                labelOverride="Eligible"
                                              />
                                            )}
                                          </td>
                                        </tr>
                                      );
                                    })}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Product Modal */}
      <ProductFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        config={config}
        defaultMinStock={business.settings.defaultMinStock}
        product={editing}
        onSave={handleSave}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title={`Delete ${deleting?.name ?? ''}?`}
        description="This removes the item from your active inventory. Historical sales snapshots will remain intact."
        confirmLabel="Delete"
        loading={deleteBusy}
      />

      {/* Stock Adjustment Modal */}
      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={config.supportsBulk ? 'Bulk Stock Adjustment' : 'Adjust Stock'}
        subtitle={
          adjustTarget
            ? `${adjustTarget.product.name}${adjustTarget.variantLabel ? ` — ${adjustTarget.variantLabel}` : ''}`
            : ''
        }
        maxWidth="sm"
      >
        <form onSubmit={handleAdjustSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setAdjustMode('add')}
              className={`rounded-lg border py-2 text-sm font-semibold transition-colors ${
                adjustMode === 'add'
                  ? 'border-emerald-brand bg-emerald-soft text-emerald-hover'
                  : 'border-slate-border text-slate-brand hover:bg-ivory'
              }`}
            >
              + Add Stock
            </button>
            <button
              type="button"
              onClick={() => setAdjustMode('remove')}
              className={`rounded-lg border py-2 text-sm font-semibold transition-colors ${
                adjustMode === 'remove'
                  ? 'border-danger bg-danger-soft text-danger-text'
                  : 'border-slate-border text-slate-brand hover:bg-ivory'
              }`}
            >
              − Remove Stock
            </button>
          </div>

          <div>
            <label className="v-label">Quantity</label>
            <input
              type="number"
              min="1"
              step="1"
              value={adjustQty}
              onChange={(e) => setAdjustQty(e.target.value)}
              className="v-input tabular-nums"
              required
            />
          </div>

          <div>
            <label className="v-label">Reason / Note</label>
            <input
              value={adjustNote}
              onChange={(e) => setAdjustNote(e.target.value)}
              placeholder="e.g. Supplier delivery, damaged goods"
              className="v-input"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAdjustTarget(null)}
              className="v-btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={adjustBusy} className="v-btn-primary">
              {adjustBusy && <Loader2 className="h-4 w-4 animate-spin" />}
              Update Stock
            </button>
          </div>
        </form>
      </Modal>

      {/* Pharmacy Add Batch Modal */}
      <Modal
        open={Boolean(batchTarget)}
        onClose={() => setBatchTarget(null)}
        title="Record New Medicine Batch"
        subtitle={batchTarget?.name}
        maxWidth="md"
      >
        <form onSubmit={handleBatchSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="v-label">Batch Number *</label>
              <input
                value={batchNum}
                onChange={(e) => setBatchNum(e.target.value)}
                className="v-input font-mono"
                required
              />
            </div>
            <div>
              <label className="v-label">Quantity *</label>
              <input
                type="number"
                min="1"
                value={batchQty}
                onChange={(e) => setBatchQty(e.target.value)}
                className="v-input tabular-nums"
                required
              />
            </div>
            <div>
              <label className="v-label">Expiry Date *</label>
              <input
                type="date"
                value={batchExpiry}
                onChange={(e) => setBatchExpiry(e.target.value)}
                className="v-input"
                required
              />
            </div>
            <div>
              <label className="v-label">Purchase Date *</label>
              <input
                type="date"
                value={batchPurchaseDate}
                onChange={(e) => setBatchPurchaseDate(e.target.value)}
                className="v-input"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="v-label">Purchase Cost per Unit</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={batchCost}
                onChange={(e) => setBatchCost(e.target.value)}
                className="v-input tabular-nums"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setBatchTarget(null)} className="v-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={batchBusy} className="v-btn-primary">
              {batchBusy && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Batch
            </button>
          </div>
        </form>
      </Modal>

      {/* Product Movement History Modal */}
      <Modal
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        title={`Stock History — ${historyTarget?.name ?? ''}`}
        subtitle="Immutable ledger of stock additions, adjustments, and sales"
        maxWidth="lg"
      >
        {productMovements.length === 0 ? (
          <EmptyState
            icon={<History className="h-5 w-5" />}
            title="No movements recorded"
            description="Stock adjustments, batches, and sales will appear here."
          />
        ) : (
          <div className="divide-y divide-slate-border/70">
            {productMovements.map((m) => (
              <div key={m.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-semibold text-forest capitalize">
                    {m.movementType.replace('_', ' ')}
                    {m.variantLabel && (
                      <span className="ml-1.5 text-xs font-normal text-slate-brand">
                        ({m.variantLabel})
                      </span>
                    )}
                    {m.batchNumber && (
                      <span className="ml-1.5 text-xs font-mono text-slate-brand">
                        [{m.batchNumber}]
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-slate-light">
                    {formatDateTime(m.createdAt)} {m.note ? `· ${m.note}` : ''}
                  </p>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  <span
                    className={`font-bold ${
                      m.quantityDelta > 0 ? 'text-emerald-hover' : 'text-danger'
                    }`}
                  >
                    {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                  </span>
                  <p className="text-[11px] text-slate-light">
                    {m.previousQuantity} → {m.newQuantity}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
};
