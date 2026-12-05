'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, ShieldCheck, FileText, ArrowLeft, DollarSign } from 'lucide-react';
import { cn } from '@/lib/utils';

const optionalPeso = z.preprocess(
  (v) => (v === '' || v === null || v === undefined || (typeof v === 'number' && Number.isNaN(v)) ? undefined : v),
  z.number({ invalid_type_error: 'Enter a whole number' }).int('Must be a whole peso amount (no centavos)').nonnegative('Cannot be negative').optional()
);

const createNeedSchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters').max(100),
  body: z.string().min(20, 'Description must be at least 20 characters').max(5000),
  categoryId: z.string().min(1, 'Category is required'),
  budgetMinPesos: optionalPeso,
  budgetMaxPesos: optionalPeso,
}).refine((data) => {
  if (data.budgetMinPesos != null && data.budgetMaxPesos != null) {
    return data.budgetMaxPesos >= data.budgetMinPesos;
  }
  return true;
}, {
  message: 'Max budget must be greater than or equal to min budget',
  path: ['budgetMaxPesos'],
});

type NeedForm = z.infer<typeof createNeedSchema>;

interface Category {
  id: string;
  name: string;
  slug: string;
}

export default function NewNeedPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<NeedForm>({
    resolver: zodResolver(createNeedSchema),
    defaultValues: {
      title: '',
      body: '',
      categoryId: '',
      budgetMinPesos: undefined,
      budgetMaxPesos: undefined,
    },
  });

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await fetch('/api/categories?type=NEED');
        if (res.ok) {
          const data = await res.json();
          setCategories(data.categories || []);
        }
      } catch (e) {
        console.error('Failed to fetch categories:', e);
      }
    };
    fetchCategories();
  }, []);


  const onSubmit = async (data: NeedForm) => {
    setIsLoading(true);
    setError(null);

    try {
      // Create need first
      const needRes = await fetch('/api/needs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: data.title,
          body: data.body,
          categoryId: data.categoryId,
          budgetMinCentavos: data.budgetMinPesos != null ? Math.round(data.budgetMinPesos * 100) : undefined,
          budgetMaxCentavos: data.budgetMaxPesos != null ? Math.round(data.budgetMaxPesos * 100) : undefined,
        }),
      });

      const needResult = await needRes.json();
      if (!needRes.ok) throw new Error(needResult.error || 'Failed to create need');

      const needId = needResult.need.id;

      router.push(`/needs/${needId}`);
      router.refresh();
    } catch (e: any) {
      setError(e.message || 'Failed to create need');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <Link href="/needs" className="inline-flex items-center gap-2 mb-6">
            <span className="font-display font-black text-3xl tracking-tight text-black dark:text-white">
              e-ben<span className="text-[#16a34a] dark:text-[#4ade80]">TAU</span>
            </span>
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#dcfce7] text-[#15803d] font-mono-data text-xs uppercase tracking-wider font-bold">
            <ShieldCheck className="w-4 h-4" />
            Verified TAU Campus Network
          </div>
        </div>

        {/* Progress Indicator */}
        <div className="mb-6 flex items-center gap-2">
          <div className="flex-1 h-1.5 bg-[#16a34a] rounded-full" />
          <div className="w-8 h-8 rounded-full border-2 border-[#16a34a] bg-white flex items-center justify-center text-xs font-bold text-[#16a34a]">1</div>
          <div className="flex-1 h-1.5 bg-[#bbf7d0] rounded-full" />
          <div className="w-8 h-8 rounded-full border-2 border-[#bbf7d0] bg-white flex items-center justify-center text-xs font-bold text-[#bbf7d0]">2</div>
        </div>
        <div className="flex justify-between text-xs text-[#4b7a5e] mb-8 px-2">
          <span className="font-semibold text-[#16a34a]">Details</span>
          <span>Publish</span>
        </div>

        {/* Form */}
        <div className="bg-white rounded-2xl border border-[#bbf7d0] shadow-sm p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-2">
            <h1 className="font-display text-2xl font-black text-[#0c1f13]">Post a Need</h1>
            <p className="text-sm text-[#4b7a5e]">Describe what you need — sellers and creators will reply with proposals</p>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2" role="alert">
              <span className="flex-shrink-0">⚠</span>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            {/* Title */}
            <div>
              <label htmlFor="title" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                Title <span className="text-rose-500">*</span>
              </label>
              <input
                {...register('title')}
                type="text"
                id="title"
                className={cn(
                  'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                  'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                  errors.title ? 'border-rose-300' : 'border-[#bbf7d0]'
                )}
                placeholder="e.g., Need a working Arduino Uno for thesis project"
                disabled={isLoading}
              />
              {errors.title && (
                <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.title.message}</p>
              )}
            </div>

            {/* Category */}
            <div>
              <label htmlFor="categoryId" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                Category <span className="text-rose-500">*</span>
              </label>
              <select
                {...register('categoryId')}
                id="categoryId"
                className={cn(
                  'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                  'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                  errors.categoryId ? 'border-rose-300' : 'border-[#bbf7d0]'
                )}
                disabled={isLoading}
              >
                <option value="">Select a category</option>
                {categories.map(cat => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
              {errors.categoryId && (
                <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.categoryId.message}</p>
              )}
            </div>

            {/* Description */}
            <div>
              <label htmlFor="body" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                Description <span className="text-rose-500">*</span>
              </label>
              <textarea
                {...register('body')}
                id="body"
                rows={5}
                className={cn(
                  'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors resize-none',
                  'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                  errors.body ? 'border-rose-300' : 'border-[#bbf7d0]'
                )}
                placeholder="Describe what you need in detail: what it is, specifications, condition preferences, urgency, etc."
                disabled={isLoading}
              />
              {errors.body && (
                <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.body.message}</p>
              )}
              <p className="mt-1 text-[11px] text-[#4b7a5e]">Minimum 20 characters. Be detailed to attract better proposals.</p>
            </div>

            {/* Budget */}
            <div className="pt-4 border-t border-[#bbf7d0]/60">
              <label className="block text-sm font-medium text-[#0c1f13] mb-2 flex items-center gap-1">
                <DollarSign className="w-4 h-4" />
                Budget Range
              </label>
              <p className="text-xs text-[#4b7a5e] mb-3">Enter whole pesos only (no centavos). Setting a budget helps sellers give accurate proposals.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="budgetMinPesos" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                    Minimum Budget (₱)
                  </label>
                  <input
                    type="text"
                    id="budgetMinPesos"
                    inputMode="numeric"
                    className={cn(
                      'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                      'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                      errors.budgetMinPesos ? 'border-rose-300' : 'border-[#bbf7d0]'
                    )}
                    placeholder="0"
                    disabled={isLoading}
                    value={watch('budgetMinPesos') == null || Number.isNaN(watch('budgetMinPesos')) ? '' : Number(watch('budgetMinPesos')).toLocaleString('en-PH')}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/[^0-9]/g, '');
                      setValue('budgetMinPesos', raw === '' ? undefined : Number(raw), { shouldValidate: true, shouldDirty: true });
                    }}
                  />
                  {errors.budgetMinPesos && (
                    <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.budgetMinPesos.message}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="budgetMaxPesos" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                    Maximum Budget (₱)
                  </label>
                  <input
                    type="text"
                    id="budgetMaxPesos"
                    inputMode="numeric"
                    className={cn(
                      'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                      'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                      errors.budgetMaxPesos ? 'border-rose-300' : 'border-[#bbf7d0]'
                    )}
                    placeholder="0"
                    disabled={isLoading}
                    value={watch('budgetMaxPesos') == null || Number.isNaN(watch('budgetMaxPesos')) ? '' : Number(watch('budgetMaxPesos')).toLocaleString('en-PH')}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/[^0-9]/g, '');
                      setValue('budgetMaxPesos', raw === '' ? undefined : Number(raw), { shouldValidate: true, shouldDirty: true });
                    }}
                  />
                  {errors.budgetMaxPesos && (
                    <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.budgetMaxPesos.message}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Submit */}
            <div className="pt-4 border-t border-[#bbf7d0]/60 flex gap-3">
              <Link
                href="/needs"
                className="flex-1 px-5 py-3 rounded-xl border border-[#bbf7d0] text-center text-sm font-semibold text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a] transition-colors"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={isLoading}
                className={cn(
                  'flex-1 px-5 py-3 rounded-xl font-semibold text-sm transition-all shadow-sm',
                  'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:ring-offset-2',
                  isLoading
                    ? 'bg-[#16a34a]/70 cursor-not-allowed'
                    : 'bg-[#16a34a] text-white hover:bg-[#15803d]'
                )}
              >
                {isLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Posting...
                  </span>
                ) : (
                  'Post Need'
                )}
              </button>
            </div>
          </form>

          {/* Guidelines */}
          <div className="p-3 rounded-lg bg-[#f0fdf4] border border-[#bbf7d0] text-xs text-[#15803d]">
            <p className="font-semibold mb-1">Guidelines for a good need post:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>Be specific about what you need (model, size, condition, etc.)</li>
              <li>Set a realistic budget range to attract serious proposals</li>
              <li>Check Academic Integrity Policy before posting academic-related needs</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}