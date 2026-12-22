import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, LogOut, RotateCcw, Loader2, ShieldCheck, MessageCircle, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { useI18n } from '../context/I18nContext';
import { ConfirmDialog, PageHeader } from '../components/UI';
import { BusinessIcon } from '../components/BusinessIcon';
import { LanguageSelector } from '../components/LanguageSelector';
import { ThemeToggle } from '../components/ThemeToggle';
import { CurrencyCode } from '../types';

export const SettingsPage: React.FC = () => {
  const { user, business, config, mode, alerts, saveSettings, logout, resetDemoData } = useApp();
  const toast = useToast();
  const { t } = useI18n();
  const navigate = useNavigate();

  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [defaultMinStock, setDefaultMinStock] = useState('10');
  const [targetCoverDays, setTargetCoverDays] = useState('14');
  const [expiryAlertDays, setExpiryAlertDays] = useState('14');
  const [slowMovingDays, setSlowMovingDays] = useState('14');
  const [saving, setSaving] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    if (!business) return;
    setShopName(business.shopName);
    setOwnerName(business.ownerName);
    setContactNumber(business.contactNumber || '');
    setCurrency(business.settings.currency);
    setDefaultMinStock(String(business.settings.defaultMinStock));
    setTargetCoverDays(String(business.settings.targetCoverDays));
    setExpiryAlertDays(String(business.settings.expiryAlertDays));
    setSlowMovingDays(String(business.settings.slowMovingDays));
  }, [business]);

  if (!business || !config || !user) return null;

  const isSeedDemo = mode === 'demo' && business.id.startsWith('demo_biz_');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopName.trim() || !ownerName.trim()) {
      return toast.error('Required fields missing', 'Shop name and owner name cannot be empty.');
    }
    setSaving(true);
    try {
      await saveSettings({
        shopName: shopName.trim(),
        ownerName: ownerName.trim(),
        contactNumber: contactNumber.trim(),
        settings: {
          currency,
          defaultMinStock: Math.max(0, Math.floor(Number(defaultMinStock) || 0)),
          targetCoverDays: Math.max(1, Math.floor(Number(targetCoverDays) || 14)),
          expiryAlertDays: Math.max(1, Math.floor(Number(expiryAlertDays) || 14)),
          slowMovingDays: Math.max(1, Math.floor(Number(slowMovingDays) || 14)),
        },
      });
      toast.success('Settings saved', 'Your preferences and alert windows have been updated.');
    } catch (err) {
      toast.error('Failed to save', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      await resetDemoData();
      toast.success('Demo data reset', `Restored fresh sample records for ${config.label}.`);
      setResetOpen(false);
    } catch (err) {
      toast.error('Reset failed', (err as Error).message);
    } finally {
      setResetting(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const handleSendWhatsAppAlerts = () => {
    const phone = (contactNumber || business.contactNumber || '').replace(/\D/g, '');
    if (!phone) {
      toast.error('Phone number required', 'Enter your mobile WhatsApp number above and save.');
      return;
    }
    const topAlerts = alerts.slice(0, 5).map((a) => `• ${a.title}`).join('\n') || '• All stock levels healthy';
    const msg = `Vendora Alert for ${business.shopName}:\n${topAlerts}`;
    const url = `https://wa.me/${phone.length === 10 ? `91${phone}` : phone}?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    toast.success('WhatsApp alert ready', 'Opened WhatsApp with your live store alerts.');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title={t('page_settings_title')}
        subtitle={t('page_settings_sub')}
      />

      {/* Active Business Banner */}
      <div className="v-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-forest text-mint">
            <BusinessIcon type={business.businessType} className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-light">
              Workspace Configuration
            </p>
            <p className="text-base font-bold text-forest">{config.label}</p>
            <p className="text-xs text-slate-brand">{config.description}</p>
          </div>
        </div>
        <span
          className={`v-badge self-start sm:self-center ${
            mode === 'firebase'
              ? 'bg-emerald-soft text-emerald-hover border border-emerald-brand/20'
              : 'bg-amber-soft text-amber-text border border-amber-brand/30'
          }`}
        >
          {mode === 'firebase' ? (
            <>
              <ShieldCheck className="h-3.5 w-3.5" />
              Cloud Firestore
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5" />
              Local Demo Mode
            </>
          )}
        </span>
      </div>

      <form onSubmit={handleSave} className="v-card p-6 space-y-6">
        <div>
          <h2 className="text-base font-bold text-forest mb-4">{t('settings_shop_profile')}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="v-label">Shop / Business Name</label>
              <input
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                className="v-input"
                required
              />
            </div>
            <div>
              <label className="v-label">Owner Name</label>
              <input
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="v-input"
                required
              />
            </div>
            <div>
              <label className="v-label">Email Address</label>
              <input value={user.email} disabled className="v-input bg-ivory text-slate-light" />
            </div>
            <div>
              <label className="v-label">Contact Number</label>
              <input
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
                placeholder="+91 98400 00000"
                className="v-input"
              />
            </div>
          </div>
        </div>

        <div className="border-t border-slate-border pt-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
            <h2 className="text-base font-bold text-forest">
              {t('settings_preferences')}
            </h2>
            <div className="flex items-center gap-3 flex-wrap">
              <ThemeToggle />
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-brand">{t('common_language')}:</span>
                <LanguageSelector />
              </div>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="v-label">Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="v-input"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>
            <div>
              <label className="v-label">Default Min Stock</label>
              <input
                type="number"
                min="0"
                value={defaultMinStock}
                onChange={(e) => setDefaultMinStock(e.target.value)}
                className="v-input tabular-nums"
              />
            </div>
            <div>
              <label className="v-label">Target Cover (Days)</label>
              <input
                type="number"
                min="1"
                max="180"
                value={targetCoverDays}
                onChange={(e) => setTargetCoverDays(e.target.value)}
                className="v-input tabular-nums"
              />
            </div>
            <div>
              <label className="v-label">Slow-Moving (Days)</label>
              <input
                type="number"
                min="3"
                max="180"
                value={slowMovingDays}
                onChange={(e) => setSlowMovingDays(e.target.value)}
                className="v-input tabular-nums"
              />
            </div>
            {config.supportsExpiry && (
              <div>
                <label className="v-label">Expiry Alert Window (Days)</label>
                <input
                  type="number"
                  min="1"
                  max="365"
                  value={expiryAlertDays}
                  onChange={(e) => setExpiryAlertDays(e.target.value)}
                  className="v-input tabular-nums"
                />
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end pt-4 border-t border-slate-border">
          <button type="submit" disabled={saving} className="v-btn-primary px-6">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {t('settings_save_changes')}
          </button>
        </div>
      </form>

      {/* Account & Demo Data Management */}
      <div className="v-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-forest">{t('settings_account_actions')}</h2>
          <p className="mt-0.5 text-xs text-slate-brand">
            {isSeedDemo
              ? 'Reset this sample demo profile back to its original seeded products and sales.'
              : 'Sign out of this Vendora session safely.'}
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleSendWhatsAppAlerts}
            className="v-btn-secondary text-xs"
          >
            <MessageCircle className="h-3.5 w-3.5 text-emerald-brand" />
            Send WhatsApp Alerts
          </button>
          {isSeedDemo && (
            <button
              type="button"
              onClick={() => setResetOpen(true)}
              className="v-btn-secondary text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t('settings_reset_demo')}
            </button>
          )}
          <button type="button" onClick={handleLogout} className="v-btn-danger text-xs">
            <LogOut className="h-3.5 w-3.5" />
            {t('nav_sign_out')}
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={handleResetDemo}
        title={`Reset ${config.shortLabel} Demo Data?`}
        description="This will restore the original sample products, variants/batches, and historical sales for this demo workspace. Other demo profiles are unaffected."
        confirmLabel="Reset Data"
        danger={false}
        loading={resetting}
      />
    </div>
  );
};
