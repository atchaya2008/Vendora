import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Loader2 } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { LanguageSelector } from '../components/LanguageSelector';
import { ThemeToggle } from '../components/ThemeToggle';
import { COMMON_BUSINESS_TYPES } from '../config/businesses';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { useI18n } from '../context/I18nContext';

const registerSchema = z
  .object({
    name: z.string().min(2, 'Owner name must be at least 2 characters'),
    email: z.string().email('Enter a valid email address'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string().min(6, 'Please confirm your password'),
    shopName: z.string().min(2, 'Enter your shop or business name'),
    contactNumber: z.string().optional(),
    businessTypeSelect: z.string().min(1, 'Select your business type'),
    customBusinessType: z.string().optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
  .refine(
    (data) =>
      data.businessTypeSelect !== 'Other' ||
      Boolean(data.customBusinessType && data.customBusinessType.trim().length >= 2),
    {
      message: 'Please enter your business type',
      path: ['customBusinessType'],
    }
  );

type RegisterFormValues = z.infer<typeof registerSchema>;

export const RegisterPage: React.FC = () => {
  const { register: registerAccount } = useApp();
  const toast = useToast();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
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
      businessTypeSelect: COMMON_BUSINESS_TYPES[0],
      customBusinessType: '',
    },
  });

  const selectedType = watch('businessTypeSelect');

  const onSubmit = async (values: RegisterFormValues) => {
    setSubmitting(true);
    const resolvedBusinessType =
      values.businessTypeSelect === 'Other'
        ? (values.customBusinessType || 'Retail Store').trim()
        : values.businessTypeSelect;

    try {
      await registerAccount({
        name: values.name,
        email: values.email,
        password: values.password,
        shopName: values.shopName,
        contactNumber: values.contactNumber,
        businessType: resolvedBusinessType,
      });
      toast.success(
        `Welcome to Vendora, ${values.name.split(' ')[0]}!`,
        `${values.shopName} workspace is ready.`
      );
      navigate('/dashboard');
    } catch (err) {
      toast.error('Registration failed', (err as Error).message);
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
              Already have an account?{' '}
              <Link to="/login" className="font-semibold text-emerald-brand hover:underline">
                {t('landing_sign_in')}
              </Link>
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl w-full px-4 sm:px-6 py-10 sm:py-14">
        <div className="mb-6 text-center">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-forest dark:text-white">
            {t('auth_register_title')}
          </h1>
          <p className="mt-1.5 text-sm text-slate-brand dark:text-mint/80">
            {t('auth_register_sub')}
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="v-card p-6 sm:p-8 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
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
                placeholder="e.g. Sunrise Retail Mart"
                className="v-input"
              />
              {errors.shopName && (
                <p className="mt-1 text-xs text-danger">{errors.shopName.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="businessTypeSelect" className="v-label">
                {t('auth_select_business')} *
              </label>
              <select
                id="businessTypeSelect"
                {...register('businessTypeSelect')}
                className="v-input"
              >
                {COMMON_BUSINESS_TYPES.map((bt) => (
                  <option key={bt} value={bt}>
                    {bt}
                  </option>
                ))}
                <option value="Other">Other (Type your own)</option>
              </select>
              {errors.businessTypeSelect && (
                <p className="mt-1 text-xs text-danger">{errors.businessTypeSelect.message}</p>
              )}
            </div>

            {selectedType === 'Other' ? (
              <div>
                <label htmlFor="customBusinessType" className="v-label">
                  Enter Your Business Type *
                </label>
                <input
                  id="customBusinessType"
                  {...register('customBusinessType')}
                  placeholder="e.g. Pet Supplies, Organic Farm"
                  className="v-input"
                />
                {errors.customBusinessType && (
                  <p className="mt-1 text-xs text-danger">{errors.customBusinessType.message}</p>
                )}
              </div>
            ) : (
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
            )}

            {selectedType === 'Other' && (
              <div className="sm:col-span-2">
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
            )}

            <div className="sm:col-span-2">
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

          <button
            type="submit"
            disabled={submitting}
            className="w-full v-btn-primary py-2.5 text-sm font-semibold"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating workspace...
              </>
            ) : (
              <>
                {t('auth_launch_workspace')}
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>

          <p className="text-center text-xs text-slate-brand dark:text-mint/75">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-emerald-brand hover:underline">
              {t('landing_sign_in')}
            </Link>
          </p>
        </form>
      </main>
    </div>
  );
};
