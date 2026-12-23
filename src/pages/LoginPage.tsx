import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Loader2 } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { LanguageSelector } from '../components/LanguageSelector';
import { ThemeToggle } from '../components/ThemeToggle';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { useI18n } from '../context/I18nContext';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  const { login } = useApp();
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

  return (
    <div className="min-h-screen bg-ivory dark:bg-forest-dark flex flex-col">
      <header className="border-b border-slate-border dark:border-white/10 bg-white dark:bg-forest">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link to="/">
            <BrandLogo variant="dark" size="md" />
          </Link>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <LanguageSelector compact />
            <p className="text-sm text-slate-brand dark:text-mint/80 hidden sm:block">
              New to Vendora?{' '}
              <Link to="/register" className="font-semibold text-emerald-brand hover:underline">
                Create account
              </Link>
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-md w-full px-4 sm:px-6 py-14 sm:py-20 flex-1 flex flex-col justify-center">
        <div className="v-card p-6 sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-forest dark:text-white">
            {t('auth_sign_in_title')}
          </h1>
          <p className="mt-1.5 text-sm text-slate-brand dark:text-mint/80">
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
                  {t('landing_sign_in')}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-border dark:border-white/10 pt-4 text-center">
            <p className="text-xs text-slate-brand dark:text-mint/75">
              Don&apos;t have a workspace yet?{' '}
              <Link to="/register" className="font-semibold text-emerald-brand hover:underline">
                Create your store account
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};
