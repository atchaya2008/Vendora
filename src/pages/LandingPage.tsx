import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  TrendingUp,
  Layers,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { BusinessIcon } from '../components/BusinessIcon';
import { BUSINESS_LIST } from '../config/businesses';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { BusinessType } from '../types';

export const LandingPage: React.FC = () => {
  const { user, mode, switchDemoBusiness } = useApp();
  const toast = useToast();
  const navigate = useNavigate();

  const handleLaunchDemo = async (type: BusinessType) => {
    try {
      await switchDemoBusiness(type);
      const cfg = BUSINESS_LIST.find((b) => b.type === type);
      toast.success(
        `Opened ${cfg?.shortLabel} Demo`,
        `Exploring ${cfg?.demoShopName} with local sample data.`
      );
      navigate('/dashboard');
    } catch (err) {
      toast.error('Could not launch demo', (err as Error).message);
    }
  };

  return (
    <div className="min-h-screen bg-ivory text-forest flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-border bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <BrandLogo variant="dark" size="md" />
          <div className="flex items-center gap-3">
            {mode === 'demo' && (
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-md bg-amber-soft border border-amber-brand/30 px-2.5 py-1 text-xs font-semibold text-amber-text">
                <Sparkles className="h-3.5 w-3.5" />
                Demo Mode Ready
              </span>
            )}
            {user ? (
              <Link to="/dashboard" className="v-btn-primary">
                Open Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-sm font-medium text-slate-brand hover:text-forest px-2 py-1.5"
                >
                  Sign In
                </Link>
                <Link to="/register" className="v-btn-primary">
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-14 pb-16 lg:pt-20 lg:pb-20 w-full">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-md border border-emerald-brand/25 bg-emerald-soft px-3 py-1 text-xs font-semibold text-emerald-hover mb-5">
              <Layers className="h-3.5 w-3.5" />
              One Platform. Four Specialized Business Experiences.
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-forest leading-[1.1]">
              Know your stock.
              <br />
              <span className="text-emerald-brand">Own your growth.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base sm:text-lg text-slate-brand leading-relaxed">
              Vendora is an intelligent inventory and retail management workspace built for
              small businesses. Choose your store type once—Vendora adapts product fields,
              alerts, analytics, and sales workflows to match how you actually operate.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/register" className="v-btn-primary px-6 py-3 text-sm font-semibold">
                Create Your Store
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/login" className="v-btn-secondary px-6 py-3 text-sm font-semibold">
                Explore Demo Accounts
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-brand">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-brand" />
                Explainable rule-based intelligence
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-brand" />
                Oversell &amp; expired-batch protection
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-brand" />
                Works in local Demo Mode or Firebase
              </span>
            </div>
          </div>

          {/* Right summary panel */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-forest p-6 text-white shadow-modal border border-forest-muted">
              <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-mint/80">
                    Live Intelligence Engine
                  </p>
                  <p className="mt-0.5 text-lg font-bold">Adaptive Store Snapshots</p>
                </div>
                <span className="rounded-md bg-emerald-brand/25 px-2.5 py-1 text-xs font-semibold text-mint">
                  4 Verticals
                </span>
              </div>
              <div className="space-y-3">
                {[
                  {
                    icon: AlertTriangle,
                    title: 'Expiry & Batch Safeguards',
                    desc: 'Grocery expiry watch & Pharmacy earliest-expiry-first deduction that blocks expired sales.',
                  },
                  {
                    icon: Layers,
                    title: 'Independent Variant Stock',
                    desc: 'Boutique inventory tracked per size × color SKU so selling Medium Black never touches Large White.',
                  },
                  {
                    icon: TrendingUp,
                    title: 'Stockout Radar & Reorder Assistant',
                    desc: 'Transparent daily velocity math estimating remaining days and target reorder quantities.',
                  },
                  {
                    icon: ShieldCheck,
                    title: 'Isolated Multi-Business Workspaces',
                    desc: 'Every account persists strictly scoped products, sales history, and settings.',
                  },
                ].map((f) => {
                  const Icon = f.icon;
                  return (
                    <div
                      key={f.title}
                      className="flex items-start gap-3 rounded-xl bg-forest-light/80 border border-white/10 p-3.5"
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-brand/20 text-mint mt-0.5">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-white">{f.title}</p>
                        <p className="mt-0.5 text-xs text-white/70 leading-relaxed">{f.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Four specialized experiences */}
      <section className="border-t border-slate-border bg-white py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-brand">
              Business Configuration Architecture
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-forest">
              Try any of our four specialized workspaces
            </h2>
            <p className="mt-2 text-sm text-slate-brand">
              Each demo workspace comes pre-seeded with realistic INR inventory and historical sales
              stored locally in your browser so you can explore instantly.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {BUSINESS_LIST.map((b) => (
              <div
                key={b.type}
                className="v-card-interactive p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-forest text-mint">
                      <BusinessIcon type={b.type} className="h-5 w-5" />
                    </div>
                    <span className="v-badge bg-emerald-soft text-emerald-hover border border-emerald-brand/20">
                      {b.accentBadge}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-forest">{b.label}</h3>
                  <p className="mt-1.5 text-xs text-slate-brand leading-relaxed">
                    {b.description}
                  </p>
                  <ul className="mt-4 space-y-1.5">
                    {b.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2 text-xs text-forest">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-brand mt-0.5" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-border">
                  <button
                    type="button"
                    onClick={() => handleLaunchDemo(b.type)}
                    className="w-full v-btn-secondary justify-between text-xs font-semibold hover:border-emerald-brand hover:text-emerald-hover"
                  >
                    <span>Launch {b.shortLabel} Demo</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-border bg-ivory py-8">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-brand">
          <BrandLogo variant="dark" size="sm" />
          <p>
            Vendora — Inventory intelligence for Grocery, Stationery, Boutique, and Pharmacy stores.
          </p>
        </div>
      </footer>
    </div>
  );
};
