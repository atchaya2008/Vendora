import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { LanguageSelector } from '../components/LanguageSelector';
import { ThemeToggle } from '../components/ThemeToggle';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/I18nContext';

export const LandingPage: React.FC = () => {
  const { user } = useApp();
  const { t } = useI18n();

  return (
    <div className="min-h-screen bg-ivory dark:bg-forest-dark text-forest dark:text-white flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-border dark:border-white/10 bg-white/90 dark:bg-forest/90 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <BrandLogo variant="dark" size="md" />
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <LanguageSelector compact />
            {user ? (
              <Link to="/dashboard" className="v-btn-primary">
                {t('landing_open_workspace')}
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-sm font-medium text-slate-brand dark:text-mint/80 hover:text-forest dark:hover:text-white px-2 py-1.5"
                >
                  {t('landing_sign_in')}
                </Link>
                <Link to="/register" className="v-btn-primary">
                  {t('landing_get_started')}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-4xl px-4 sm:px-6 py-20 lg:py-28 w-full text-center flex-1 flex flex-col justify-center">
        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-forest dark:text-white leading-[1.1]">
          {t('landing_hero_1')}
          <br />
          <span className="text-emerald-brand">{t('landing_hero_2')}</span>
        </h1>
        <p className="mt-6 max-w-2xl mx-auto text-base sm:text-lg text-slate-brand dark:text-mint/80 leading-relaxed">
          {t('landing_subtitle')}
        </p>
        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <Link to="/register" className="v-btn-primary px-7 py-3 text-sm font-semibold">
            {t('landing_cta_create')}
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link to="/login" className="v-btn-secondary px-7 py-3 text-sm font-semibold">
            {t('landing_sign_in')}
          </Link>
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-brand dark:text-mint/75">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-brand" />
            Real-time stock &amp; expiry alerts
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-brand" />
            WhatsApp &amp; AI Assistant ready
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-brand" />
            Multi-language &amp; multi-currency
          </span>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-border dark:border-white/10 bg-white dark:bg-forest py-6">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-brand dark:text-mint/70">
          <BrandLogo variant="dark" size="sm" />
          <p>Vendora — Intelligent inventory &amp; retail management for modern businesses.</p>
        </div>
      </footer>
    </div>
  );
};
