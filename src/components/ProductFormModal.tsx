import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Loader2 } from 'lucide-react';
import { Modal } from './UI';
import { BusinessConfig, Product, ProductBatch, ProductVariant } from '../types';
import { generateId, offsetYMD, todayYMD } from '../utils/format';

interface ProductFormModalProps {
  open: boolean;
  onClose: () => void;
  config: BusinessConfig;
  defaultMinStock: number;
  product?: Product | null;
  onSave: (
    data: Omit<Product, 'id' | 'businessId' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<void>;
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  open,
  onClose,
  config,
  defaultMinStock,
  product,
  onSave,
}) => {
  const isEdit = Boolean(product);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState(config.categories[0] ?? '');
  const [sellingPrice, setSellingPrice] = useState('0');
  const [purchaseCost, setPurchaseCost] = useState('0');
  const [quantity, setQuantity] = useState('0');
  const [minimumStock, setMinimumStock] = useState(String(defaultMinStock));
  const [unit, setUnit] = useState(config.defaultUnits[0] ?? 'pcs');
  const [supplier, setSupplier] = useState('');
  // Specialized fields
  const [expiryDate, setExpiryDate] = useState('');
  const [brand, setBrand] = useState('');
  const [seasonTag, setSeasonTag] = useState(config.seasonTags?.[0] ?? '');
  const [designStyle, setDesignStyle] = useState('');
  const [genericName, setGenericName] = useState('');
  const [strength, setStrength] = useState('');

  // Boutique variants
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  // Pharmacy batches
  const [batches, setBatches] = useState<ProductBatch[]>([]);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (product) {
      setName(product.name);
      setSku(product.sku);
      setCategory(product.category);
      setSellingPrice(String(product.sellingPrice));
      setPurchaseCost(String(product.purchaseCost));
      setQuantity(String(product.quantity));
      setMinimumStock(String(product.minimumStock));
      setUnit(product.unit || config.defaultUnits[0] || 'pcs');
      setSupplier(product.supplier || '');
      setExpiryDate(product.expiryDate || '');
      setBrand(product.brand || '');
      setSeasonTag(product.seasonTag || '');
      setDesignStyle(product.designStyle || '');
      setGenericName(product.genericName || '');
      setStrength(product.strength || '');
      setVariants(product.variants ? product.variants.map((v) => ({ ...v })) : []);
      setBatches(product.batches ? product.batches.map((b) => ({ ...b })) : []);
    } else {
      setName('');
      const prefix = config.shortLabel.slice(0, 2).toUpperCase();
      setSku(`${prefix}-${Math.floor(100 + Math.random() * 900)}`);
      setCategory(config.categories[0] ?? '');
      setSellingPrice('');
      setPurchaseCost('');
      setQuantity('0');
      setMinimumStock(String(defaultMinStock));
      setUnit(config.defaultUnits[0] ?? 'pcs');
      setSupplier('');
      setExpiryDate('');
      setBrand('');
      setSeasonTag(config.seasonTags?.[0] ?? '');
      setDesignStyle('');
      setGenericName('');
      setStrength('');
      setVariants(
        config.supportsVariants
          ? [
              {
                id: generateId('var'),
                sku: '',
                size: 'M',
                color: 'Black',
                quantity: 5,
                minimumStock: 3,
              },
            ]
          : []
      );
      setBatches(
        config.supportsBatches
          ? [
              {
                id: generateId('bat'),
                batchNumber: `B-${new Date().getFullYear().toString().slice(-2)}01`,
                quantity: 20,
                expiryDate: offsetYMD(180),
                purchaseDate: todayYMD(),
                purchaseCost: 0,
              },
            ]
          : []
      );
    }
  }, [open, product, config, defaultMinStock]);

  const addVariantRow = () => {
    const used = new Set(variants.map((v) => `${v.size}_${v.color}`));
    const sizes = config.sizeOptions ?? ['S', 'M', 'L', 'XL'];
    const colors = config.colorOptions ?? ['Black', 'White'];
    let pickedSize = sizes[0];
    let pickedColor = colors[0];
    for (const s of sizes) {
      for (const c of colors) {
        if (!used.has(`${s}_${c}`)) {
          pickedSize = s;
          pickedColor = c;
          break;
        }
      }
      if (!used.has(`${pickedSize}_${pickedColor}`)) break;
    }
    const autoSku = `${sku || 'VAR'}-${pickedSize.slice(0, 2).toUpperCase()}-${pickedColor.slice(0, 3).toUpperCase()}`;
    setVariants((prev) => [
      ...prev,
      {
        id: generateId('var'),
        sku: autoSku,
        size: pickedSize,
        color: pickedColor,
        quantity: 0,
        minimumStock: defaultMinStock,
      },
    ]);
  };

  const updateVariant = (idx: number, patch: Partial<ProductVariant>) => {
    setVariants((prev) => prev.map((v, i) => (i === idx ? { ...v, ...patch } : v)));
  };

  const removeVariant = (idx: number) => {
    setVariants((prev) => prev.filter((_, i) => i !== idx));
  };

  const addBatchRow = () => {
    setBatches((prev) => [
      ...prev,
      {
        id: generateId('bat'),
        batchNumber: '',
        quantity: 10,
        expiryDate: offsetYMD(180),
        purchaseDate: todayYMD(),
        purchaseCost: Number(purchaseCost) || 0,
      },
    ]);
  };

  const updateBatch = (idx: number, patch: Partial<ProductBatch>) => {
    setBatches((prev) => prev.map((b, i) => (i === idx ? { ...b, ...patch } : b)));
  };

  const removeBatch = (idx: number) => {
    setBatches((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) return setError(`${config.productNoun} name is required.`);
    if (!sku.trim()) return setError('SKU / barcode is required.');
    const sp = Number(sellingPrice);
    const pc = Number(purchaseCost);
    const minS = Number(minimumStock);

    if (!Number.isFinite(sp) || sp < 0) return setError('Selling price must be 0 or greater.');
    if (!Number.isFinite(pc) || pc < 0) return setError('Purchase cost must be 0 or greater.');
    if (!Number.isFinite(minS) || minS < 0)
      return setError('Minimum stock threshold must be 0 or greater.');

    if (config.supportsVariants) {
      if (variants.length === 0) {
        return setError('Add at least one size / color variant.');
      }
      for (const v of variants) {
        if (!v.size.trim() || !v.color.trim()) {
          return setError('Every variant must specify a size and color.');
        }
        if (v.quantity < 0) return setError('Variant stock cannot be negative.');
      }
    }

    if (config.supportsBatches) {
      if (batches.length === 0) {
        return setError('Add at least one batch for this medicine.');
      }
      for (const b of batches) {
        if (!b.batchNumber.trim()) return setError('Every batch needs a batch number.');
        if (!b.expiryDate) return setError('Every batch needs an expiry date.');
        if (b.quantity < 0) return setError('Batch quantity cannot be negative.');
      }
    }

    if (!config.supportsVariants && !config.supportsBatches) {
      const q = Number(quantity);
      if (!Number.isFinite(q) || q < 0) return setError('Quantity cannot be negative.');
    }

    setSaving(true);
    try {
      const payload: Omit<Product, 'id' | 'businessId' | 'createdAt' | 'updatedAt'> & {
        id?: string;
      } = {
        ...(product ? { id: product.id } : {}),
        name: name.trim(),
        sku: sku.trim(),
        category: category.trim() || config.categories[0],
        sellingPrice: sp,
        purchaseCost: pc,
        quantity: Number(quantity) || 0,
        minimumStock: Math.floor(minS),
        unit,
        supplier: supplier.trim() || undefined,
      };

      if (config.type === 'grocery' && expiryDate) {
        payload.expiryDate = expiryDate;
      }
      if (config.type === 'stationery') {
        payload.brand = brand.trim() || undefined;
        payload.seasonTag = seasonTag || undefined;
      }
      if (config.type === 'boutique') {
        payload.designStyle = designStyle.trim() || undefined;
        payload.brand = brand.trim() || undefined;
        payload.variants = variants.map((v) => ({
          ...v,
          sku:
            v.sku.trim() ||
            `${sku.trim()}-${v.size.slice(0, 2).toUpperCase()}-${v.color.slice(0, 3).toUpperCase()}`,
          quantity: Math.max(0, Math.floor(Number(v.quantity) || 0)),
          minimumStock: Math.max(0, Math.floor(Number(v.minimumStock) || 0)),
        }));
      }
      if (config.type === 'pharmacy') {
        payload.brand = brand.trim() || undefined;
        payload.genericName = genericName.trim() || undefined;
        payload.strength = strength.trim() || undefined;
        payload.batches = batches.map((b) => ({
          ...b,
          batchNumber: b.batchNumber.trim(),
          quantity: Math.max(0, Math.floor(Number(b.quantity) || 0)),
          purchaseCost: Number(b.purchaseCost) || pc,
        }));
      }

      await onSave(payload);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`${isEdit ? 'Edit' : 'Add'} ${config.productNoun}`}
      subtitle={`Configured for ${config.label}`}
      maxWidth={config.supportsVariants || config.supportsBatches ? '2xl' : 'lg'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger-text">
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="v-label">{config.productNoun} Name *</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                config.type === 'pharmacy'
                  ? 'e.g. Paracetamol 500mg'
                  : config.type === 'boutique'
                    ? 'e.g. Classic Cotton Shirt'
                    : config.type === 'stationery'
                      ? 'e.g. A4 Spiral Notebook'
                      : 'e.g. Fresh Toned Milk'
              }
              className="v-input"
              required
            />
          </div>

          <div>
            <label className="v-label">SKU / Barcode *</label>
            <input
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="e.g. GR-101"
              className="v-input font-mono"
              required
            />
          </div>

          <div>
            <label className="v-label">Category *</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="v-input"
            >
              {config.categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="v-label">Selling Price *</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={sellingPrice}
              onChange={(e) => setSellingPrice(e.target.value)}
              placeholder="0.00"
              className="v-input tabular-nums"
              required
            />
          </div>

          <div>
            <label className="v-label">Purchase Cost *</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={purchaseCost}
              onChange={(e) => setPurchaseCost(e.target.value)}
              placeholder="0.00"
              className="v-input tabular-nums"
              required
            />
          </div>

          {!config.supportsVariants && !config.supportsBatches && (
            <div>
              <label className="v-label">Current Quantity *</label>
              <input
                type="number"
                min="0"
                step="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="v-input tabular-nums"
                required
              />
            </div>
          )}

          <div>
            <label className="v-label">Minimum Stock Threshold *</label>
            <input
              type="number"
              min="0"
              step="1"
              value={minimumStock}
              onChange={(e) => setMinimumStock(e.target.value)}
              className="v-input tabular-nums"
              required
            />
          </div>

          {!config.supportsVariants && (
            <div>
              <label className="v-label">Unit</label>
              <select value={unit} onChange={(e) => setUnit(e.target.value)} className="v-input">
                {config.defaultUnits.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="v-label">Supplier</label>
            <input
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              placeholder="Optional supplier name"
              className="v-input"
            />
          </div>

          {/* Grocery expiry date */}
          {config.type === 'grocery' && (
            <div>
              <label className="v-label">Expiry Date (Optional)</label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="v-input"
              />
            </div>
          )}

          {/* Stationery brand & season */}
          {config.type === 'stationery' && (
            <>
              <div>
                <label className="v-label">Brand</label>
                <input
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="e.g. Classmate, Reynolds"
                  className="v-input"
                />
              </div>
              <div>
                <label className="v-label">Academic / Season Tag</label>
                <select
                  value={seasonTag}
                  onChange={(e) => setSeasonTag(e.target.value)}
                  className="v-input"
                >
                  <option value="">None</option>
                  {config.seasonTags?.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {/* Boutique design & brand */}
          {config.type === 'boutique' && (
            <>
              <div>
                <label className="v-label">Design / Style</label>
                <input
                  value={designStyle}
                  onChange={(e) => setDesignStyle(e.target.value)}
                  placeholder="e.g. A-Line Handblock"
                  className="v-input"
                />
              </div>
              <div>
                <label className="v-label">Brand (Optional)</label>
                <input
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="e.g. Atelier Loom"
                  className="v-input"
                />
              </div>
            </>
          )}

          {/* Pharmacy specific */}
          {config.type === 'pharmacy' && (
            <>
              <div>
                <label className="v-label">Brand</label>
                <input
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="e.g. Calpol, Limcee"
                  className="v-input"
                />
              </div>
              <div>
                <label className="v-label">Generic Name (Optional)</label>
                <input
                  value={genericName}
                  onChange={(e) => setGenericName(e.target.value)}
                  placeholder="e.g. Acetaminophen"
                  className="v-input"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="v-label">Strength / Formulation (Optional)</label>
                <input
                  value={strength}
                  onChange={(e) => setStrength(e.target.value)}
                  placeholder="e.g. 500mg Tablet (15s)"
                  className="v-input"
                />
              </div>
            </>
          )}
        </div>

        {/* Boutique Variant Editor */}
        {config.supportsVariants && (
          <div className="rounded-xl border border-slate-border bg-ivory/50 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-forest">Size &amp; Color Variants *</h3>
                <p className="text-[11px] text-slate-brand">
                  Each variant keeps its own independent SKU and stock count.
                </p>
              </div>
              <button type="button" onClick={addVariantRow} className="v-btn-secondary py-1.5 px-3 text-xs">
                <Plus className="h-3.5 w-3.5" />
                Add Variant
              </button>
            </div>

            <div className="space-y-2">
              {variants.map((v, idx) => (
                <div
                  key={v.id}
                  className="grid grid-cols-12 gap-2 items-end rounded-lg bg-white border border-slate-border p-2.5"
                >
                  <div className="col-span-6 sm:col-span-2">
                    <label className="text-[10px] font-semibold uppercase text-slate-light">Size</label>
                    <select
                      value={v.size}
                      onChange={(e) => updateVariant(idx, { size: e.target.value })}
                      className="v-input py-1.5 px-2 text-xs"
                    >
                      {(config.sizeOptions ?? ['S', 'M', 'L', 'XL']).map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <label className="text-[10px] font-semibold uppercase text-slate-light">Color</label>
                    <select
                      value={v.color}
                      onChange={(e) => updateVariant(idx, { color: e.target.value })}
                      className="v-input py-1.5 px-2 text-xs"
                    >
                      {(config.colorOptions ?? ['Black', 'White']).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-12 sm:col-span-3">
                    <label className="text-[10px] font-semibold uppercase text-slate-light">Variant SKU</label>
                    <input
                      value={v.sku}
                      onChange={(e) => updateVariant(idx, { sku: e.target.value })}
                      placeholder="Auto"
                      className="v-input py-1.5 px-2 text-xs font-mono"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-2">
                    <label className="text-[10px] font-semibold uppercase text-slate-light">Stock</label>
                    <input
                      type="number"
                      min="0"
                      value={v.quantity}
                      onChange={(e) =>
                        updateVariant(idx, { quantity: Math.max(0, Number(e.target.value)) })
                      }
                      className="v-input py-1.5 px-2 text-xs tabular-nums"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-1">
                    <label className="text-[10px] font-semibold uppercase text-slate-light">Min</label>
                    <input
                      type="number"
                      min="0"
                      value={v.minimumStock}
                      onChange={(e) =>
                        updateVariant(idx, { minimumStock: Math.max(0, Number(e.target.value)) })
                      }
                      className="v-input py-1.5 px-2 text-xs tabular-nums"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => removeVariant(idx)}
                      disabled={variants.length <= 1}
                      className="rounded-lg p-1.5 text-slate-light hover:bg-danger-soft hover:text-danger disabled:opacity-40"
                      aria-label="Remove variant"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Pharmacy Batch Editor */}
        {config.supportsBatches && (
          <div className="rounded-xl border border-slate-border bg-ivory/50 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-forest">Medicine Batches *</h3>
                <p className="text-[11px] text-slate-brand">
                  Stock is tracked per batch. Expired batches are excluded from sellable stock.
                </p>
              </div>
              <button type="button" onClick={addBatchRow} className="v-btn-secondary py-1.5 px-3 text-xs">
                <Plus className="h-3.5 w-3.5" />
                Add Batch
              </button>
            </div>

            <div className="space-y-2">
              {batches.map((b, idx) => (
                <div
                  key={b.id}
                  className="grid grid-cols-12 gap-2 items-end rounded-lg bg-white border border-slate-border p-2.5"
                >
                  <div className="col-span-6 sm:col-span-3">
                    <label className="text-[10px] font-semibold uppercase text-slate-light">
                      Batch No.
                    </label>
                    <input
                      value={b.batchNumber}
                      onChange={(e) => updateBatch(idx, { batchNumber: e.target.value })}
                      placeholder="PC-2501A"
                      className="v-input py-1.5 px-2 text-xs font-mono"
                    />
                  </div>
                  <div className="col-span-6 sm:col-span-2">
                    <label className="text-[10px] font-semibold uppercase text-slate-light">Qty</label>
                    <input
                      type="number"
                      min="0"
                      value={b.quantity}
                      onChange={(e) =>
                        updateBatch(idx, { quantity: Math.max(0, Number(e.target.value)) })
                      }
                      className="v-input py-1.5 px-2 text-xs tabular-nums"
                    />
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <label className="text-[10px] font-semibold uppercase text-slate-light">
                      Expiry Date
                    </label>
                    <input
                      type="date"
                      value={b.expiryDate}
                      onChange={(e) => updateBatch(idx, { expiryDate: e.target.value })}
                      className="v-input py-1.5 px-2 text-xs"
                    />
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <label className="text-[10px] font-semibold uppercase text-slate-light">
                      Purchase Date
                    </label>
                    <input
                      type="date"
                      value={b.purchaseDate}
                      onChange={(e) => updateBatch(idx, { purchaseDate: e.target.value })}
                      className="v-input py-1.5 px-2 text-xs"
                    />
                  </div>
                  <div className="col-span-12 sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => removeBatch(idx)}
                      disabled={batches.length <= 1}
                      className="rounded-lg p-1.5 text-slate-light hover:bg-danger-soft hover:text-danger disabled:opacity-40"
                      aria-label="Remove batch"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-border">
          <button type="button" onClick={onClose} className="v-btn-secondary" disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="v-btn-primary" disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEdit ? 'Save Changes' : `Add ${config.productNoun}`}
          </button>
        </div>
      </form>
    </Modal>
  );
};
