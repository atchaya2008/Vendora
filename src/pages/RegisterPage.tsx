import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, CheckCircle2, Loader2, Sparkles } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { BusinessIcon } from '../components/BusinessIcon';
import { LanguageSelector } from '../components/LanguageSelector';
import { BUSINESS_LIST } from '../config/businesses';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { useI18n } from '../context/I18nContext';
import { BusinessType } from '../types';

const registerSchema = z
  .object({
    name: z.string().min(2, 'Owner name must be at least 2 characters'),
    email: z.string().email('Enter a valid email address'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string().min(6, 'Please confirm your password'),
    shopName: z.string().min(2, 'Enter your shop or business name'),
    contactNumber: z.string().optional(),
    businessType: z.enum(['grocery', 'stationery', 'boutique', 'pharmacy'], {
      required_error: 'Select a business type to configure your workspace',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export const RegisterPage: React.FC = () => {
  const { register: registerAccount, mode } = useApp();
  const toast = useToast();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
      shopName: '',
      contactNumber: '',
      businessType: 'grocery',
    },
  });

  const selectedType = watch('businessType') as BusinessType;

  const onSubmit = async (values: RegisterFormValues) => {
    setSubmitting(true);
    try {
      await registerAccount({
        name: values.name,
        email: values.email,
        password: values.password,
        shopName: values.shopName,
        contactNumber: values.contactNumber,
        businessType: values.businessType,
      });
      const cfg = BUSINESS_LIST.find((b) => b.type === values.businessType);
      toast.success(
        `Welcome to Vendora, ${values.name.split(' ')[0]}!`,
        `${values.shopName} is configured for ${cfg?.label}.`
      );
      navigate('/dashboard');
    } catch (err) {
      toast.error('Registration failed', (err as Error).message);
    } finally {
      setSubmitting(false);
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
            <LanguageSelector compact />
            <p className="text-sm text-slate-brand">
              Already have an account?{' '}
              <Link to="/login" className="font-semibold text-emerald-brand hover:underline">
                {t('landing_sign_in')}
              </Link>
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl w-full px-4 sm:px-6 py-8 sm:py-12">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-forest">
              {t('auth_register_title')}
            </h1>
            <p className="mt-1.5 text-sm text-slate-brand">
              {t('auth_register_sub')}
            </p>
          </div>
          {mode === 'demo' && (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-soft border border-amber-brand/30 px-2.5 py-1 text-xs font-semibold text-amber-text self-start">
              <Sparkles className="h-3.5 w-3.5" />
              Local Demo Mode (localStorage)
            </span>
          )}
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
          {/* Step 1: Business Type Selection */}
          <section className="v-card p-6">
            <div className="flex items-center gap-2.5 mb-4">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-forest text-xs font-bold text-mint">
                1
              </span>
              <h2 className="text-base font-bold text-forest">{t('auth_select_business')}</h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {BUSINESS_LIST.map((b) => {
                const isSelected = selectedType === b.type;
                return (
                  <button
                    key={b.type}
                    type="button"
                    onClick={() => setValue('businessType', b.type, { shouldValidate: true })}
                    className={`relative text-left rounded-xl border-2 p-4 transition-all ${
                      isSelected
                        ? 'border-emerald-brand bg-emerald-soft/60 shadow-sm'
                        : 'border-slate-border bg-white hover:border-[#C5CEC0] hover:bg-ivory/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                          isSelected
                            ? 'bg-emerald-brand text-white'
                            : 'bg-forest text-mint'
                        }`}
                      >
                        <BusinessIcon type={b.type} className="h-5 w-5" />
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="v-badge bg-white border border-slate-border text-slate-brand text-[11px]">
                          {b.accentBadge}
                        </span>
                        {isSelected && (
                          <CheckCircle2 className="h-5 w-5 text-emerald-brand shrink-0" />
                        )}
                      </div>
                    </div>
                    <h3 className="mt-3 text-sm font-bold text-forest">{b.label}</h3>
                    <p className="mt-1 text-xs text-slate-brand leading-relaxed">
                      {b.description}
                    </p>
                  </button>
                );
              })}
            </div>
            {errors.businessType && (
              <p className="mt-2 text-xs text-danger">{errors.businessType.message}</p>
            )}
          </section>

          {/* Step 2: Owner & Business Details */}
          <section className="v-card p-6">
            <div className="flex items-center gap-2.5 mb-5">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-forest text-xs font-bold text-mint">
                2
              </span>
              <h2 className="text-base font-bold text-forest">{t('auth_owner_details')}</h2>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="name" className="v-label">
                  {t('auth_owner_name')} *
                </label>
                <input
                  id="name"
                  {...register('name')}
                  placeholder="e.g. Karthik Sundaram"
                  className="v-input"
                />
                {errors.name && <p className="mt-1 text-xs text-danger">{errors.name.message}</p>}
              </div>

              <div>
                <label htmlFor="shopName" className="v-label">
                  {t('auth_shop_name')} *
                </label>
                <input
                  id="shopName"
                  {...register('shopName')}
                  placeholder="e.g. Sunrise Daily Mart"
                  className="v-input"
                />
                {errors.shopName && (
                  <p className="mt-1 text-xs text-danger">{errors.shopName.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="email" className="v-label">
                  {t('auth_email')} *
                </label>
                <input
                  id="email"
                  type="email"
                  {...register('email')}
                  placeholder="owner@yourshop.com"
                  className="v-input"
                />
                {errors.email && <p className="mt-1 text-xs text-danger">{errors.email.message}</p>}
              </div>

              <div>
                <label htmlFor="contactNumber" className="v-label">
                  {t('auth_contact_number')}
                </label>
                <input
                  id="contactNumber"
                  {...register('contactNumber')}
                  placeholder="+91 98400 00000"
                  className="v-input"
                />
              </div>

              <div>
                <label htmlFor="password" className="v-label">
                  {t('auth_password')} *
                </label>
                <input
                  id="password"
                  type="password"
                  {...register('password')}
                  placeholder="At least 6 characters"
                  className="v-input"
                />
                {errors.password && (
                  <p className="mt-1 text-xs text-danger">{errors.password.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="confirmPassword" className="v-label">
                  {t('auth_confirm_password')} *
                </label>
                <input
                  id="confirmPassword"
                  type="password"
                  {...register('confirmPassword')}
                  placeholder="Re-enter your password"
                  className="v-input"
                />
                {errors.confirmPassword && (
                  <p className="mt-1 text-xs text-danger">{errors.confirmPassword.message}</p>
                )}
              </div>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-t border-slate-border pt-5">
              <p className="text-xs text-slate-brand">
                Workspace will initialize with INR (₹) currency and{' '}
                <strong className="text-forest">
                  {BUSINESS_LIST.find((b) => b.type === selectedType)?.label}
                </strong>{' '}
                configuration.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="v-btn-primary px-6 py-2.5 text-sm font-semibold"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Setting up workspace...
                  </>
                ) : (
                  <>
                    {t('auth_launch_workspace')}
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </section>
        </form>
      </main>
    </div>
  );
};
