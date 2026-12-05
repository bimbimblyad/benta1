'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Link from 'next/link';
import { Loader2, ShieldCheck, Upload, X, Image as ImageIcon, ArrowLeft, Building2, Globe, Users, Star, Loader, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const businessSchema = z.object({
  name: z.string().min(2, 'Business name must be at least 2 characters').max(80),
  slug: z.string().min(2, 'Slug must be at least 2 characters').max(50).regex(/^[a-z0-9-]+$/, 'Slug can only contain lowercase letters, numbers, and hyphens'),
  description: z.string().max(2000).optional(),
  categories: z.array(z.string()).optional(),
  socials: z.object({
    facebook: z.string().url().optional().or(z.literal('')),
    instagram: z.string().url().optional().or(z.literal('')),
    twitter: z.string().url().optional().or(z.literal('')),
    tiktok: z.string().url().optional().or(z.literal('')),
  }).optional(),
});

type BusinessForm = z.infer<typeof businessSchema>;

export default function NewBusinessPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const [submittedSlug, setSubmittedSlug] = useState<string | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<BusinessForm>({
    resolver: zodResolver(businessSchema),
    defaultValues: {
      name: '',
      slug: '',
      description: '',
      categories: [],
      socials: {},
    },
  });

  const name = watch('name');

  // Auto-generate slug from name
  useEffect(() => {
    if (name && !watch('slug')) {
      const slug = name
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-')
        .slice(0, 50);
      setValue('slug', slug);
    }
  }, [name, watch, setValue]);

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Only images allowed for logo');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Logo must be less than 2MB');
      return;
    }
    setLogoFile(file);
    const reader = new FileReader();
    reader.onload = e => setLogoPreview(e.target?.result as string);
    reader.readAsDataURL(file);
    setError(null);
  };

  const handleBannerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Only images allowed for banner');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Banner must be less than 5MB');
      return;
    }
    setBannerFile(file);
    const reader = new FileReader();
    reader.onload = e => setBannerPreview(e.target?.result as string);
    reader.readAsDataURL(file);
    setError(null);
  };

  const removeLogo = () => {
    setLogoPreview(null);
    setLogoFile(null);
  };

  const removeBanner = () => {
    setBannerPreview(null);
    setBannerFile(null);
  };

  const onSubmit = async (data: BusinessForm) => {
    setIsLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('name', data.name);
      formData.append('slug', data.slug);
      if (data.description) formData.append('description', data.description);
      if (data.categories?.length) formData.append('categories', JSON.stringify(data.categories));
      if (data.socials) formData.append('socials', JSON.stringify(data.socials));
      if (logoFile) formData.append('logo', logoFile);
      if (bannerFile) formData.append('banner', bannerFile);

      const res = await fetch('/api/businesses', {
        method: 'POST',
        body: formData,
      });

      const result = await res.json();

      if (!res.ok) throw new Error(result.error || 'Failed to create business');

      setSubmittedSlug(result.business?.slug || '');
      setIsLoading(false);
      return;
    } catch (e: any) {
      setError(e.message || 'Failed to create business');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-2xl mx-auto">
        {submittedSlug === null && (
          <>
            {/* Header */}
            <div className="mb-6 flex items-center gap-4">
              <Link href="/businesses" className="p-2 text-[#4b7a5e] hover:text-[#16a34a] rounded-lg hover:bg-[#f0fdf4] transition-colors">
                <ArrowLeft className="w-5 h-5" />
              </Link>
              <div>
                <h1 className="font-display text-2xl font-black text-[#0c1f13]">Create Business Profile</h1>
                <p className="text-sm text-[#4b7a5e]">Showcase your student venture on campus</p>
              </div>
            </div>

            {/* Progress Steps */}
            <div className="mb-6 flex items-center gap-2">
              <div className="flex-1 h-1.5 bg-[#16a34a] rounded-full" />
              <div className="w-8 h-8 rounded-full border-2 border-[#16a34a] bg-white flex items-center justify-center text-xs font-bold text-[#16a34a]">1</div>
              <div className="flex-1 h-1.5 bg-[#bbf7d0] rounded-full" />
              <div className="w-8 h-8 rounded-full border-2 border-[#bbf7d0] bg-white flex items-center justify-center text-xs font-bold text-[#bbf7d0]">2</div>
              <div className="flex-1 h-1.5 bg-[#bbf7d0] rounded-full" />
              <div className="w-8 h-8 rounded-full border-2 border-[#bbf7d0] bg-white flex items-center justify-center text-xs font-bold text-[#bbf7d0]">3</div>
            </div>
            <div className="flex justify-between text-xs text-[#4b7a5e] mb-8 px-2">
              <span className="font-semibold text-[#16a34a]">Details</span>
              <span>Branding</span>
              <span>Socials</span>
            </div>

            {error && (
              <div className="mb-6 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2" role="alert">
                <span className="flex-shrink-0">⚠</span>
                {error}
              </div>
            )}
          </>
        )}

        {submittedSlug !== null ? (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
            style={{ top: 'calc(-1 * env(safe-area-inset-top, 0px) - 24px)', paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px) + 24px)' }}
            role="dialog"
            aria-modal="true"
            aria-label="Submission successful"
          >
            <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#102216] border border-[#bbf7d0] dark:border-[#1f3d2b] shadow-xl p-6 space-y-4 overflow-hidden text-center">
              <div className="w-12 h-12 rounded-full bg-[#dcfce7] text-[#15803d] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-[#0c1f13] dark:text-white">Submitted!</h3>
                <p className="text-sm text-[#4b7a5e] dark:text-[#86a891] mt-1">An admin will review it before it appears publicly.</p>
              </div>
              <button
                type="button"
                onClick={() => { router.push('/businesses'); router.refresh(); }}
                className="w-full px-4 py-2.5 rounded-xl bg-[#16a34a] text-white text-sm font-semibold hover:bg-[#15803d] transition-colors"
              >
                OK
              </button>
            </div>
          </div>
        ) : (
          <>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
          {/* Basic Info */}
          <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-[#0c1f13] flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[#16a34a]" />
              Basic Information
            </h2>

            <div>
              <label htmlFor="name" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                Business Name <span className="text-rose-500">*</span>
              </label>
              <input
                {...register('name')}
                type="text"
                id="name"
                className={cn(
                  'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                  'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                  errors.name ? 'border-rose-300' : 'border-[#bbf7d0]'
                )}
                placeholder="e.g., Kentlee's Creative Studio"
                disabled={isLoading}
              />
              {errors.name && <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.name.message}</p>}
            </div>

            <div>
              <label htmlFor="slug" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                URL Slug <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4b7a5e] font-mono-data text-sm">ebentau.ph/business/</span>
                <input
                  {...register('slug')}
                  type="text"
                  id="slug"
                  className={cn(
                    'w-full pl-40 pr-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                    'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                    errors.slug ? 'border-rose-300' : 'border-[#bbf7d0]'
                  )}
                  placeholder="kentlee-creative"
                  disabled={isLoading}
                />
              </div>
              {errors.slug && <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.slug.message}</p>}
              <p className="text-[11px] text-[#4b7a5e]">Your business URL: ebentau.ph/business/<strong className="text-[#0c1f13]">{watch('slug') || 'your-slug'}</strong></p>
            </div>

            <div>
              <label htmlFor="description" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                Description
              </label>
              <textarea
                {...register('description')}
                id="description"
                rows={4}
                className={cn(
                  'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors resize-none',
                  'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                  'border-[#bbf7d0]'
                )}
                placeholder="Tell customers about your business, mission, and what makes you unique..."
                disabled={isLoading}
              />
              <p className="mt-1 text-[11px] text-[#4b7a5e]">Optional. Maximum 2000 characters.</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#0c1f13] mb-2">Categories</label>
              <div className="flex flex-wrap gap-2">
                {['Books & Notes', 'Electronics', 'Uniforms & Wear', 'Art & Crafts', 'Food & Treats', 'Dorm Items', 'Campus Services', 'Commissions', 'Others'].map(cat => (
                  <label key={cat} className={cn(
                    'px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer',
                    watch('categories')?.includes(cat)
                      ? 'bg-[#16a34a] text-white border-[#16a34a]'
                      : 'bg-white text-[#4b7a5e] border-[#bbf7d0] hover:border-[#16a34a]'
                  )}>
                    <input
                      type="checkbox"
                      value={cat}
                      checked={watch('categories')?.includes(cat) || false}
                      onChange={e => {
                        const current = watch('categories') || [];
                        if (e.target.checked) setValue('categories', [...current, cat]);
                        else setValue('categories', current.filter((c: string) => c !== cat));
                      }}
                      className="sr-only"
                      disabled={isLoading}
                    />
                    {cat}
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Branding */}
          <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6 space-y-6 pt-4 border-t border-[#bbf7d0]/60">
            <h2 className="font-display text-lg font-bold text-[#0c1f13] flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-[#16a34a]" />
              Branding
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {/* Logo */}
              <div>
                <label className="block text-sm font-medium text-[#0c1f13] mb-2 flex items-center gap-1">
                  <ImageIcon className="w-4 h-4" />
                  Logo <span className="text-rose-500">*</span>
                </label>
                <p className="text-xs text-[#4b7a5e] mb-3">Square image, max 2MB (JPG, PNG, WebP)</p>

                <div
                  className={cn(
                    'relative aspect-square border-2 border-dashed rounded-xl p-6 transition-colors',
                    logoPreview ? 'border-transparent' : 'border-[#bbf7d0] hover:border-[#16a34a]'
                  )}
                  onDragOver={e => { e.preventDefault(); e.currentTarget.classList.add('border-[#16a34a]', 'bg-[#f0fdf4]'); }}
                  onDragLeave={e => { e.currentTarget.classList.remove('border-[#16a34a]', 'bg-[#f0fdf4]'); }}
                  onDrop={e => { e.preventDefault(); e.currentTarget.classList.remove('border-[#16a34a]', 'bg-[#f0fdf4]'); handleLogoChange({ target: { files: e.dataTransfer.files } } as any); }}
                >
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    disabled={isLoading}
                  />

                  {logoPreview ? (
                    <>
                      <img src={logoPreview} alt="Logo preview" className="w-full h-full object-cover rounded-lg" />
                      <button type="button" onClick={removeLogo} className="absolute top-2 right-2 p-1 rounded-full bg-rose-500 text-white hover:bg-rose-600 transition-colors">
                        <X className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <div className="text-center space-y-2">
                      <ImageIcon className="w-10 h-10 text-[#bbf7d0] mx-auto" />
                      <p className="text-sm text-[#4b7a5e]">Click or drag & drop</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Banner */}
              <div>
                <label className="block text-sm font-medium text-[#0c1f13] mb-2 flex items-center gap-1">
                  <ImageIcon className="w-4 h-4" />
                  Banner (Optional)
                </label>
                <p className="text-xs text-[#4b7a5e] mb-3">Wide image, max 5MB (JPG, PNG, WebP). Recommended 16:9 ratio.</p>

                <div
                  className={cn(
                    'relative border-2 border-dashed rounded-xl transition-colors',
                    bannerPreview ? 'border-transparent h-48' : 'border-[#bbf7d0] hover:border-[#16a34a] h-48'
                  )}
                  onDragOver={e => { e.preventDefault(); e.currentTarget.classList.add('border-[#16a34a]', 'bg-[#f0fdf4]'); }}
                  onDragLeave={e => { e.currentTarget.classList.remove('border-[#16a34a]', 'bg-[#f0fdf4]'); }}
                  onDrop={e => { e.preventDefault(); e.currentTarget.classList.remove('border-[#16a34a]', 'bg-[#f0fdf4]'); handleBannerChange({ target: { files: e.dataTransfer.files } } as any); }}
                >
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleBannerChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    disabled={isLoading}
                  />

                  {bannerPreview ? (
                    <>
                      <img src={bannerPreview} alt="Banner preview" className="w-full h-full object-cover rounded-lg" />
                      <button type="button" onClick={removeBanner} className="absolute top-2 right-2 p-1 rounded-full bg-rose-500 text-white hover:bg-rose-600 transition-colors">
                        <X className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center space-y-2">
                      <ImageIcon className="w-10 h-10 text-[#bbf7d0]" />
                      <p className="text-sm text-[#4b7a5e]">Click or drag & drop</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Social Links */}
          <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6 space-y-5 pt-4 border-t border-[#bbf7d0]/60">
            <h2 className="font-display text-lg font-bold text-[#0c1f13] flex items-center gap-2">
              <Globe className="w-5 h-5 text-[#16a34a]" />
              Social Links (Optional)
            </h2>
            <p className="text-xs text-[#4b7a5e]">Add your social media profiles (full URLs)</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {([
                { key: 'facebook', label: 'Facebook', icon: Users },
                { key: 'instagram', label: 'Instagram', icon: ImageIcon },
                { key: 'twitter', label: 'X (Twitter)', icon: Globe },
                { key: 'tiktok', label: 'TikTok', icon: Star },
              ] as const).map(({ key, label, icon: Icon }) => (
                <div key={key}>
                  <label htmlFor={key} className="block text-sm font-medium text-[#0c1f13] mb-1.5 flex items-center gap-1">
                    <Icon className="w-4 h-4" />
                    {label}
                  </label>
                  <input
                    {...register(`socials.${key}`)}
                    type="url"
                    id={key}
                    className={cn(
                      'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                      'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                      'border-[#bbf7d0]'
                    )}
                    placeholder={`https://${key}.com/yourhandle`}
                    disabled={isLoading}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Submit */}
          <div className="pt-4 border-t border-[#bbf7d0]/60 flex gap-3">
            <Link
              href="/businesses"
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
                  ? 'bg-[#16a34a]/70 text-white cursor-not-allowed'
                  : 'bg-[#16a34a] text-white hover:bg-[#15803d]'
              )}
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader className="w-5 h-5 animate-spin" />
                  Creating...
                </span>
              ) : (
                'Create Business Profile'
              )}
            </button>
          </div>
        </form>

        {/* Guidelines */}
        <div className="mt-6 p-3 rounded-lg bg-[#f0fdf4] border border-[#bbf7d0] text-xs text-[#15803d]">
          <p className="font-semibold mb-1">Tips for a great business profile:</p>
          <ul className="list-disc list-inside space-y-1">
            <li>Use a clear, recognizable logo that works at small sizes</li>
            <li>Write a compelling description that tells your story</li>
            <li>Add social links so customers can follow you</li>
            <li>Choose relevant categories so people can find you</li>
            <li>Keep your profile updated with new listings and events</li>
          </ul>
        </div>
          </>
        )}

      </div>
    </div>
  );
}