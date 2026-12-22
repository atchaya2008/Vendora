import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Loader2, Sparkles } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { BusinessIcon } from '../components/BusinessIcon';
import { LanguageSelector } from '../components/LanguageSelector';
import { ThemeToggle } from '../components/ThemeToggle';
import { BUSINESS_LIST } from '../config/businesses';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { useI18n } from '../context/I18nContext';
import { BusinessType } from '../types';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  const { login, switchDemoBusiness, mode } = useApp();
  const toast = useToast();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setSubmitting(true);
    try {
      await login(values.email, values.password);
      toast.success('Welcome back!', 'Loaded your Vendora workspace.');
      navigate('/dashboard');
    } catch (err) {
      toast.error('Sign in failed', (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickDemo = async (type: BusinessType) => {
    try {
      await switchDemoBusiness(type);
      const cfg = BUSINESS_LIST.find((b) => b.type === type);
      toast.success(
        `Signed in to ${cfg?.shortLabel} demo`,
        `Using sample workspace ${cfg?.demoShopName}.`
      );
      navigate('/dashboard');
    } catch (err) {
      toast.error('Demo launch failed', (err as Error).message);
    }
  };

  return (
    <div className="min-h-screen bg-ivory flex flex-col">
      <header className="border-b border-slate-border bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link to="/">
            <BrandLogo variant="dark" size="md" />
          </Link>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <LanguageSelector compact />
            <p className="text-sm text-slate-brand">
              New to Vendora?{' '}
              <Link to="/register" className="font-semibold text-emerald-brand hover:underline">
                Create account
              </Link>
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl w-full px-4 sm:px-6 py-10 sm:py-16 grid gap-8 lg:grid-cols-12 items-start">
        <div className="lg:col-span-5 v-card p-6 sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-forest">{t('auth_sign_in_title')}</h1>
          <p className="mt-1.5 text-sm text-slate-brand">
            {t('auth_sign_in_sub')}
          </p>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="v-label">
                {t('auth_email')}
              </label>
              <input
                id="email"
                type="email"
                {...register('email')}
                placeholder="you@yourshop.com"
                className="v-input"
              />
              {errors.email && <p className="mt-1 text-xs text-danger">{errors.email.message}</p>}
            </div>

            <div>
              <label htmlFor="password" className="v-label">
                {t('auth_password')}
              </label>
              <input
                id="password"
                type="password"
                {...register('password')}
                placeholder="Enter password"
                className="v-input"
              />
              {errors.password && (
                <p className="mt-1 text-xs text-danger">{errors.password.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full v-btn-primary py-2.5 text-sm font-semibold"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign In
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-border pt-4 text-center">
            <p className="text-xs text-slate-brand">
              Don&apos;t have a workspace yet?{' '}
              <Link to="/register" className="font-semibold text-emerald-brand hover:underline">
                Register &amp; choose your business type
              </Link>
            </p>
          </div>
        </div>

        {/* Demo Mode Quick Access */}
        <div className="lg:col-span-7 v-card p-6 sm:p-8 bg-white">
          <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-soft text-amber-brand">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-forest">
                  {t('auth_demo_workspaces')}
                </h2>
                <p className="text-xs text-slate-brand">
                  {mode === 'demo'
                    ? 'Running in local Demo Mode (localStorage). Password: '
                    : 'Firebase connected. Local demo accounts are available in Demo Mode. '}
                  {mode === 'demo' && <code className="font-semibold text-forest">demo1234</code>}
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 mt-4">
            {BUSINESS_LIST.map((b) => (
              <button
                key={b.type}
                type="button"
                onClick={() => handleQuickDemo(b.type)}
                className="group text-left rounded-xl border border-slate-border bg-ivory/50 p-4 transition-all hover:border-emerald-brand hover:bg-emerald-soft/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-forest text-mint group-hover:bg-emerald-brand group-hover:text-white transition-colors">
                    <BusinessIcon type={b.type} className="h-4.5 w-4.5" />
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-light group-hover:text-emerald-brand transition-colors" />
                </div>
                <p className="mt-3 text-sm font-bold text-forest">{b.demoShopName}</p>
                <p className="text-xs font-medium text-emerald-hover">{b.label}</p>
                <p className="mt-1.5 text-[11px] text-slate-light font-mono truncate">
                  {b.demoEmail}
                </p>
              </button>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
};
