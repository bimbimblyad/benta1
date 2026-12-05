'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, ShieldCheck, Eye, EyeOff, Upload, FileText, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import AuthThemeToggle from '@/components/layout/AuthThemeToggle';

const registerSchema = z.object({
  role: z.enum(['STUDENT', 'EMPLOYEE']),
  fullName: z.string().min(2, 'Full name must be at least 2 characters').max(100),
  username: z.string()
    .min(3, 'Username must be at least 3 characters')
    .max(20, 'Username must be 20 characters or less')
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9._]*$/, 'Use letters, numbers, dots or underscores only'),
  email: z.string().email('Invalid email address'),
  schoolIdNumber: z.string().min(5, 'School ID number is required'),
  courseOrDept: z.string().min(2, 'Course/Year or Department/Office is required'),
  phone: z.string().regex(/^(\+63|0)9\d{9}$/, 'Invalid PH phone format (e.g., 09171234567 or +639171234567)'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
  agreedToTerms: z.boolean().refine((v) => v === true, { message: 'You must agree to the Terms of Service' }),
  agreedToPrivacy: z.boolean().refine((v) => v === true, { message: 'You must agree to the Privacy Notice' }),
  agreedToAcademicIntegrity: z.boolean().refine((v) => v === true, { message: 'You must agree to the Academic Integrity Policy' }),
  agreedToSafeMeetup: z.boolean().refine((v) => v === true, { message: 'You must agree to the Safe Meetup Policy' }),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

type RegisterForm = z.infer<typeof registerSchema>;

type RegisterFormErrors = {
  role?: { message: string };
  fullName?: { message: string };
  username?: { message: string };
  email?: { message: string };
  schoolIdNumber?: { message: string };
  courseOrDept?: { message: string };
  phone?: { message: string };
  password?: { message: string };
  confirmPassword?: { message: string };
  agreedToTerms?: { message: string };
  agreedToPrivacy?: { message: string };
  agreedToAcademicIntegrity?: { message: string };
  agreedToSafeMeetup?: { message: string };
};

const ROLE_OPTIONS = [
  { value: 'STUDENT', label: 'Student', description: 'TAU undergraduate or graduate student' },
  { value: 'EMPLOYEE', label: 'Employee', description: 'TAU faculty, staff, or administrator' },
];

const CONSENT_ITEMS = [
  { key: 'agreedToTerms' as const, label: 'Terms of Service', href: '/policies/terms' },
  { key: 'agreedToPrivacy' as const, label: 'Privacy Notice (RA 10173)', href: '/policies/privacy' },
  { key: 'agreedToAcademicIntegrity' as const, label: 'Academic Integrity Policy', href: '/policies/academic-integrity' },
  { key: 'agreedToSafeMeetup' as const, label: 'Safe Meetup Policy', href: '/policies/safe-meetup' },
];

export default function RegisterPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [idPhoto, setIdPhoto] = useState<File | null>(null);
  const [idPhotoPreview, setIdPhotoPreview] = useState<string | null>(null);
  const [idPhotoError, setIdPhotoError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: 'STUDENT',
      fullName: '',
      username: '',
      email: '',
      schoolIdNumber: '',
      courseOrDept: '',
      phone: '',
      password: '',
      confirmPassword: '',
      agreedToTerms: false,
      agreedToPrivacy: false,
      agreedToAcademicIntegrity: false,
      agreedToSafeMeetup: false,
    },
  });

  const getErrorMessage = (key: keyof RegisterFormErrors): string | undefined => {
    return errors[key as keyof typeof errors]?.message;
  };

  const selectedRole = watch('role');

  const handleIdPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type and size (max 5MB)
    if (!file.type.startsWith('image/')) {
      setIdPhotoError('ID photo must be an image file');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setIdPhotoError('ID photo must be less than 5MB');
      return;
    }

    setIdPhoto(file);
    setIdPhotoPreview(URL.createObjectURL(file));
    setIdPhotoError(null);
  };

  const removeIdPhoto = () => {
    setIdPhoto(null);
    setIdPhotoPreview(null);
  };

  const onSubmit = async (data: RegisterForm) => {
    setIsLoading(true);
    setError(null);

    try {
      // Create FormData for file upload
      const formData = new FormData();
      formData.append('role', data.role);
      formData.append('fullName', data.fullName);
      formData.append('username', data.username.toLowerCase());
      formData.append('email', data.email);
      formData.append('schoolIdNumber', data.schoolIdNumber);
      formData.append('courseOrDept', data.courseOrDept);
      formData.append('phone', data.phone);
      formData.append('password', data.password);
      formData.append('confirmPassword', data.confirmPassword);
      formData.append('agreedToTerms', 'true');
      formData.append('agreedToPrivacy', 'true');
      formData.append('agreedToAcademicIntegrity', 'true');
      formData.append('agreedToSafeMeetup', 'true');
      if (idPhoto) {
        formData.append('idPhoto', idPhoto);
      }

      const res = await fetch('/api/auth/register', {
        method: 'POST',
        body: formData,
      });

      const result = await res.json();

      if (!res.ok) {
        setError(result.error || 'Registration failed. Please try again.');
        return;
      }

      // Redirect to pending approval page
      router.push('/pending-approval');
      router.refresh();
    } catch {
      setError('An unexpected error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-gradient-to-b from-[#f0fdf4] via-[#f5faf6] to-white dark:from-[#0a1410] dark:via-[#0d1b13] dark:to-[#122018] px-4 py-8 sm:py-10 overflow-hidden">
      <AuthThemeToggle />
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            'radial-gradient(circle at 12% 8%, rgba(22,163,74,0.10) 0%, transparent 38%), radial-gradient(circle at 88% 92%, rgba(13,148,136,0.08) 0%, transparent 38%)',
        }}
      />
      <div className="relative max-w-2xl mx-auto">
        {/* Brand Header */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center mb-6 group">
            <span className="font-display font-black text-4xl tracking-tight text-black dark:text-white transition-colors">
              e-ben<span className="text-[#16a34a] dark:text-[#4ade80]">TAU</span>
            </span>
          </Link>
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#dcfce7] text-[#15803d] font-mono-data text-xs uppercase tracking-wider font-bold">
              <ShieldCheck className="w-4 h-4" />
              Verified TAU Campus Network
            </div>
          </div>
        </div>

        {/* Progress Indicator */}
        <div className="mb-6 flex items-center gap-2">
          <div className="flex-1 h-1.5 bg-[#16a34a] rounded-full" />
          <div className="w-8 h-8 rounded-full border-2 border-[#16a34a] bg-white flex items-center justify-center text-xs font-bold text-[#16a34a]">1</div>
          <div className="flex-1 h-1.5 bg-[#bbf7d0] rounded-full" />
          <div className="w-8 h-8 rounded-full border-2 border-[#bbf7d0] bg-white flex items-center justify-center text-xs font-bold text-[#bbf7d0]">2</div>
          <div className="flex-1 h-1.5 bg-[#bbf7d0] rounded-full" />
          <div className="w-8 h-8 rounded-full border-2 border-[#bbf7d0] bg-white flex items-center justify-center text-xs font-bold text-[#bbf7d0]">3</div>
        </div>
        <div className="flex justify-between text-xs text-[#4b7a5e] mb-8 px-2">
          <span className="font-semibold text-[#16a34a]">Register</span>
          <span>Admin Review</span>
          <span>Get Verified</span>
        </div>

        {/* Register Card */}
        <div className="bg-white rounded-2xl border border-[#bbf7d0] shadow-xl shadow-emerald-950/5 p-5 sm:p-8 space-y-6">
          <div className="text-center space-y-2">
            <h1 className="font-display text-2xl font-black text-[#0c1f13]">Create your account</h1>
            <p className="text-sm text-[#4b7a5e]">Join the TAU community marketplace — exclusive for verified students and employees</p>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2" role="alert">
              <span className="flex-shrink-0">⚠</span>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            {/* Role Selection */}
            <div>
              <label className="block text-sm font-medium text-[#0c1f13] mb-2">I am a</label>
              <div className="grid grid-cols-2 gap-3">
                {ROLE_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setValue('role', option.value as 'STUDENT' | 'EMPLOYEE')}
                    className={cn(
                      'p-4 rounded-xl border-2 text-left transition-all',
                      selectedRole === option.value
                        ? 'border-[#16a34a] bg-[#f0fdf4]'
                        : 'border-[#bbf7d0] hover:border-[#16a34a] hover:bg-[#f0fdf4]'
                    )}
                  >
                    <p className="font-semibold text-sm text-[#0c1f13]">{option.label}</p>
                    <p className="text-[11px] text-[#4b7a5e] mt-0.5">{option.description}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Full Name */}
            <div>
              <label htmlFor="fullName" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                Full Name <span className="text-rose-500">*</span>
              </label>
              <input
                {...register('fullName')}
                type="text"
                id="fullName"
                autoComplete="name"
                className={cn(
                  'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                  'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                  errors.fullName ? 'border-rose-300' : 'border-[#bbf7d0]'
                )}
                placeholder="Juan Dela Cruz"
                disabled={isLoading}
              />
              {errors.fullName && (
                <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.fullName.message}</p>
              )}
            </div>

            {/* Username */}
            <div>
              <label htmlFor="username" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                Username <span className="text-rose-500">*</span>
              </label>
              <input
                {...register('username')}
                type="text"
                id="username"
                autoComplete="username"
                className={cn(
                  'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                  'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                  errors.username ? 'border-rose-300' : 'border-[#bbf7d0]'
                )}
                placeholder="juandc"
                disabled={isLoading}
              />
              <p className="mt-1 text-[11px] text-[#4b7a5e]">
                This will be your profile link: e-benTAU.com/profile/your-username
              </p>
              {errors.username && (
                <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.username.message}</p>
              )}
            </div>

            {/* Email */}
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                Email Address <span className="text-rose-500">*</span>
              </label>
              <input
                {...register('email')}
                type="email"
                id="email"
                autoComplete="email"
                className={cn(
                  'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                  'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                  errors.email ? 'border-rose-300' : 'border-[#bbf7d0]'
                )}
                placeholder="yourname@gmail.com"
                disabled={isLoading}
              />
              <p className="mt-1 text-[11px] text-[#4b7a5e]">
                Use any active email address — Gmail, Yahoo, or your school email.
              </p>
              {errors.email && (
                <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.email.message}</p>
              )}
            </div>

            {/* School ID Number */}
            <div>
              <label htmlFor="schoolIdNumber" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                School ID Number <span className="text-rose-500">*</span>
              </label>
              <input
                {...register('schoolIdNumber')}
                type="text"
                id="schoolIdNumber"
                className={cn(
                  'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                  'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                  errors.schoolIdNumber ? 'border-rose-300' : 'border-[#bbf7d0]'
                )}
                placeholder={selectedRole === 'STUDENT' ? '2021-12345' : 'EMP-2021-001'}
                disabled={isLoading}
              />
              {errors.schoolIdNumber && (
                <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.schoolIdNumber.message}</p>
              )}
              <p className="mt-1.5 text-[11px] text-[#4b7a5e]">
                This will be verified by TAU administrators
              </p>
            </div>

            {/* Course/Year or Department/Office */}
            <div>
              <label htmlFor="courseOrDept" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                {selectedRole === 'STUDENT' ? 'Course & Year' : 'Department / Office'} <span className="text-rose-500">*</span>
              </label>
              <input
                {...register('courseOrDept')}
                type="text"
                id="courseOrDept"
                className={cn(
                  'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                  'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                  errors.courseOrDept ? 'border-rose-300' : 'border-[#bbf7d0]'
                )}
                placeholder={selectedRole === 'STUDENT' ? 'BSIT 3A' : 'College of Engineering / IT Department'}
                disabled={isLoading}
              />
              {errors.courseOrDept && (
                <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.courseOrDept.message}</p>
              )}
            </div>

            {/* Phone */}
            <div>
              <label htmlFor="phone" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                Phone Number <span className="text-rose-500">*</span>
              </label>
              <input
                {...register('phone')}
                type="tel"
                id="phone"
                autoComplete="tel"
                className={cn(
                  'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                  'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                  errors.phone ? 'border-rose-300' : 'border-[#bbf7d0]'
                )}
                placeholder="09171234567"
                disabled={isLoading}
              />
              {errors.phone && (
                <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.phone.message}</p>
              )}
              <p className="mt-1.5 text-[11px] text-[#4b7a5e]">Philippine format: 09XX XXX XXXX or +639XX XXX XXXX</p>
            </div>

            {/* ID Photo Upload */}
            <div>
              <label className="block text-sm font-medium text-[#0c1f13] mb-1.5 flex items-center gap-1.5">
                <Upload className="w-4 h-4" />
                School ID Photo <span className="text-rose-500">*</span>
              </label>
              <div className="border-2 border-dashed rounded-xl p-6 transition-colors relative"
                onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add('border-[#16a34a]', 'bg-[#f0fdf4]'); }}
                onDragLeave={(e) => { e.currentTarget.classList.remove('border-[#16a34a]', 'bg-[#f0fdf4]'); }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.currentTarget.classList.remove('border-[#16a34a]', 'bg-[#f0fdf4]');
                  const file = e.dataTransfer.files[0];
                  if (file) {
                    const dt = new DataTransfer();
                    dt.items.add(file);
                    (document.getElementById('id-photo-input') as HTMLInputElement).files = dt.files;
                    handleIdPhotoChange({ target: { files: dt.files } } as any);
                  }
                }}
              >
                <input
                  id="id-photo-input"
                  type="file"
                  accept="image/*"
                  onChange={handleIdPhotoChange}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  disabled={isLoading}
                  required
                />

                {idPhotoPreview ? (
                  <div className="relative max-w-xs mx-auto">
                    <img src={idPhotoPreview} alt="ID Photo Preview" className="w-full h-auto rounded-lg border border-[#bbf7d0]" />
                    <button
                      type="button"
                      onClick={removeIdPhoto}
                      className="absolute top-2 right-2 p-1.5 rounded-full bg-rose-500 text-white hover:bg-rose-600 transition-colors"
                      aria-label="Remove ID photo"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="text-center space-y-2">
                    <FileText className="w-10 h-10 text-[#bbf7d0] mx-auto" />
                    <p className="text-sm text-[#4b7a5e]">Drag & drop or click to upload your school ID</p>
                    <p className="text-[11px] text-[#4b7a5e]">JPG, PNG up to 5MB. Photo will be used for verification only.</p>
                  </div>
                )}
              </div>
              {idPhotoError && (
                <p className="mt-1.5 text-xs text-rose-600" role="alert">{idPhotoError}</p>
              )}
            </div>

            {/* Password */}
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  {...register('password')}
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  autoComplete="new-password"
                  className={cn(
                    'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors pr-12',
                    'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                    errors.password ? 'border-rose-300' : 'border-[#bbf7d0]'
                  )}
                  placeholder="••••••••"
                  disabled={isLoading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#4b7a5e] hover:text-[#16a34a] transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.password.message}</p>
              )}
              <p className="mt-1.5 text-[11px] text-[#4b7a5e]">At least 8 characters</p>
            </div>

            {/* Confirm Password */}
            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                Confirm Password <span className="text-rose-500">*</span>
              </label>
              <input
                {...register('confirmPassword')}
                type={showPassword ? 'text' : 'password'}
                id="confirmPassword"
                autoComplete="new-password"
                className={cn(
                  'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                  'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                  errors.confirmPassword ? 'border-rose-300' : 'border-[#bbf7d0]'
                )}
                placeholder="••••••••"
                disabled={isLoading}
              />
              {errors.confirmPassword && (
                <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.confirmPassword.message}</p>
              )}
            </div>

            {/* Consent Checkboxes */}
            <div className="space-y-3 pt-2 border-t border-[#bbf7d0]/60">
              <p className="text-xs text-[#4b7a5e]">Please agree to all policies to continue</p>
              {CONSENT_ITEMS.map((item) => (
                <div key={item.key} className="flex items-start gap-3">
                  <input
                    {...register(item.key)}
                    type="checkbox"
                    id={item.key}
                    className="mt-1 w-4 h-4 rounded border-[#bbf7d0] text-[#16a34a] focus:ring-2 focus:ring-[#16a34a]/30 focus:ring-offset-2"
                    disabled={isLoading}
                  />
                  <label htmlFor={item.key} className="text-sm text-[#0c1f13] cursor-pointer leading-relaxed">
                    I agree to the <Link href={item.href} className="text-[#16a34a] hover:underline font-medium">{item.label}</Link>
                  </label>
                  {getErrorMessage(item.key as keyof RegisterFormErrors) && (
                    <p className="mt-1.5 text-xs text-rose-600 ml-7" role="alert">{getErrorMessage(item.key as keyof RegisterFormErrors)}</p>
                  )}
                </div>
              ))}
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading || !idPhoto}
              className={cn(
                'w-full py-3.5 px-4 rounded-xl font-semibold text-sm transition-all shadow-sm',
                'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:ring-offset-2',
                (isLoading || !idPhoto)
                  ? 'bg-[#16a34a]/70 cursor-not-allowed'
                  : 'bg-[#16a34a] text-white hover:bg-[#15803d]'
              )}
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Creating account...
                </span>
              ) : !idPhoto ? (
                'Upload your school ID photo to continue'
              ) : (
                'Submit for Verification'
              )}
            </button>
          </form>

          {/* Login Link */}
          <div className="text-center text-sm text-[#4b7a5e] pt-4 border-t border-[#bbf7d0]/60">
            <span>Already have an account? </span>
            <Link href="/login" className="font-semibold text-[#16a34a] hover:underline">
              Sign in
            </Link>
          </div>

          {/* Info Note */}
          <div className="p-3 rounded-lg bg-[#f0fdf4] border border-[#bbf7d0] text-xs text-[#15803d]">
            <p className="font-semibold mb-1">What happens next?</p>
            <ol className="space-y-1 list-decimal list-inside">
              <li>TAU admins review your school ID and details</li>
              <li>You'll receive an email once approved (usually within 24 hours)</li>
              <li>After approval, sign in to access the full marketplace</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}