'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Link from 'next/link';
import { Loader2, ShieldCheck, BookOpen, AlertCircle, X, Plus, ChevronLeft, ArrowLeft, UserCheck, GraduationCap, Calendar } from 'lucide-react';
import { cn } from '@/lib/utils';

const applyTutorSchema = z.object({
  subjects: z.array(z.string().min(1)).min(1, 'Add at least one subject'),
  ratePesos: z.preprocess(
    (v) => (v === '' || v === null || v === undefined || (typeof v === 'number' && Number.isNaN(v)) ? undefined : v),
    z.number({ invalid_type_error: 'Enter a whole number' }).int('Must be a whole peso amount (no centavos)').nonnegative().optional()
  ),
  isFree: z.boolean().default(false),
  bio: z.string().min(50, 'Bio must be at least 50 characters').max(2000),
  integrityAgreed: z.boolean().refine(v => v === true, { message: 'You must agree to the Academic Integrity Policy' }),
  availability: z.array(z.object({
    weekday: z.number().int().min(0).max(6),
    startTime: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/),
    endTime: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/),
  })).optional(),
}).refine(data => {
  if (!data.isFree && (!data.ratePesos || data.ratePesos < 10)) {
    return false;
  }
  return true;
}, {
  message: 'Rate must be at least ₱10/hr if not free',
  path: ['ratePesos'],
});

type ApplyTutorForm = z.infer<typeof applyTutorSchema>;

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const COMMON_SUBJECTS = [
  'Mathematics', 'Algebra', 'Calculus', 'Statistics', 'Physics', 'Chemistry', 'Biology',
  'English', 'Academic Writing', 'Research Methods', 'Programming', 'Java', 'Python',
  'C/C++', 'Data Structures', 'Algorithms', 'Web Development', 'Database', 'Accounting',
  'Economics', 'Finance', 'Marketing', 'Management', 'Psychology', 'Sociology',
  'History', 'Political Science', 'Philosophy', 'Engineering Mechanics', 'Thermodynamics',
  'Electronics', 'Circuits', 'Digital Logic', 'Computer Architecture', 'Operating Systems',
  'Networks', 'Cybersecurity', 'Machine Learning', 'Data Science', 'UI/UX Design',
];

export default function ApplyTutorPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(1); // 1: Subjects & Rate, 2: Bio & Availability, 3: Agreement & Submit
  const [subjectQuery, setSubjectQuery] = useState('');
  const [showSubjectSuggestions, setShowSubjectSuggestions] = useState(false);
  const [agreements, setAgreements] = useState([false, false, false, false]);

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<ApplyTutorForm>({
    resolver: zodResolver(applyTutorSchema),
    defaultValues: {
      subjects: [],
      ratePesos: undefined,
      isFree: false,
      bio: '',
      integrityAgreed: false,
      availability: [],
    },
  });

  const { fields: availFields, append: appendAvail, remove: removeAvail } = useFieldArray({ control, name: 'availability' });

  const isFree = watch('isFree');
  const ratePesos = watch('ratePesos');
  const subjects = watch('subjects');
  const integrityAgreed = watch('integrityAgreed');
  const allAgreementsChecked = agreements.every(Boolean) && !!integrityAgreed;

  const formatTime = (time: string) => {
    const [h, m] = time.split(':');
    const hour = parseInt(h);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${m} ${ampm}`;
  };

  const onSubmit = async (data: ApplyTutorForm) => {
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/tutoring/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjects: data.subjects,
          rateCentavos: data.isFree ? 0 : Math.round((data.ratePesos || 0) * 100),
          isFree: data.isFree,
          bio: data.bio,
          availability: data.availability,
        }),
      });

      const result = await res.json();

      if (!res.ok) throw new Error(result.error || 'Failed to submit application');

      router.push('/tutoring');
      router.refresh();
    } catch (e: any) {
      setError(e.message || 'Failed to submit application');
    } finally {
      setIsLoading(false);
    }
  };

  const onInvalid = (errs: Record<string, any>) => {
    const step1Keys = ['subjects', 'ratePesos', 'isFree'];
    const step2Keys = ['bio', 'availability'];
    if (step1Keys.some((k) => errs[k])) {
      setStep(1);
      setError(errs.subjects?.message || errs.ratePesos?.message || 'Please complete the Subjects & Rate section.');
      return;
    }
    if (step2Keys.some((k) => errs[k])) {
      setStep(2);
      setError(errs.bio?.message || 'Please complete the Bio & Availability section.');
      return;
    }
    if (errs.integrityAgreed) {
      setError(errs.integrityAgreed.message || 'You must agree to the Academic Integrity Policy.');
      return;
    }
    setError('Please check the form for errors and try again.');
  };

  const addCommonSubject = (subject: string) => {
    const current = watch('subjects') || [];
    if (!current.includes(subject)) {
      setValue('subjects', [...current, subject], { shouldValidate: true });
    }
  };

  const removeSubject = (index: number) => {
    const current = watch('subjects') || [];
    setValue('subjects', current.filter((_, i) => i !== index), { shouldValidate: true });
  };

  const goNext = () => {
    if (step === 1 && subjects.length === 0) {
      setError('Please add at least one subject');
      return;
    }
    if (step === 1 && !isFree && (!ratePesos || ratePesos < 10)) {
      setError('Please set a rate of at least ₱10/hr or mark as free');
      return;
    }
    setError(null);
    setStep(s => Math.min(s + 1, 3));
  };

  const goBack = () => setStep(s => Math.max(s - 1, 1));

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="mb-6 flex items-center gap-4">
          <Link href="/tutoring" className="p-2 text-[#4b7a5e] hover:text-[#16a34a] rounded-lg hover:bg-[#f0fdf4] transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="font-display text-2xl font-black text-[#0c1f13]">Become a Tutor</h1>
            <p className="text-sm text-[#4b7a5e]">Share your knowledge and help fellow TAU students</p>
          </div>
        </div>

        {/* Progress Steps */}
        <div className="mb-6 flex items-center gap-2">
          <div className={`flex-1 h-1.5 rounded-full ${step >= 1 ? 'bg-[#16a34a]' : 'bg-[#bbf7d0]'}`} />
          <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-bold ${step >= 1 ? 'border-[#16a34a] bg-white text-[#16a34a]' : 'border-[#bbf7d0] bg-white text-[#bbf7d0]'}`}>1</div>
          <div className={`flex-1 h-1.5 rounded-full ${step >= 2 ? 'bg-[#16a34a]' : 'bg-[#bbf7d0]'}`} />
          <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-bold ${step >= 2 ? 'border-[#16a34a] bg-white text-[#16a34a]' : 'border-[#bbf7d0] bg-white text-[#bbf7d0]'}`}>2</div>
          <div className={`flex-1 h-1.5 rounded-full ${step >= 3 ? 'bg-[#16a34a]' : 'bg-[#bbf7d0]'}`} />
          <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-bold ${step >= 3 ? 'border-[#16a34a] bg-white text-[#16a34a]' : 'border-[#bbf7d0] bg-white text-[#bbf7d0]'}`}>3</div>
        </div>
        <div className="flex justify-between text-xs text-[#4b7a5e] mb-8 px-2">
          <span className={step >= 1 ? 'font-semibold text-[#16a34a]' : ''}>Subjects & Rate</span>
          <span className={step >= 2 ? 'font-semibold text-[#16a34a]' : ''}>Bio & Schedule</span>
          <span className={step >= 3 ? 'font-semibold text-[#16a34a]' : ''}>Agreement</span>
        </div>

        {error && (
          <div className="mb-6 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2" role="alert">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-6" noValidate>
          {/* Step 1: Subjects & Rate */}
          {step === 1 && (
            <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6 space-y-6 animate-in fade-in-0" id="step1">
              <h2 className="font-display text-lg font-bold text-[#0c1f13] flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#16a34a]" />
                Subjects & Rate
              </h2>

              {/* Subjects */}
              <div>
                <label className="block text-sm font-medium text-[#0c1f13] mb-2">Subjects You Can Tutor <span className="text-rose-500">*</span></label>
                <p className="text-xs text-[#4b7a5e] mb-3">Type a subject and select a suggestion, or press Enter to add it.</p>

                <div className="relative">
                  <input
                    type="text"
                    value={subjectQuery}
                    onChange={(e) => { setSubjectQuery(e.target.value); setShowSubjectSuggestions(true); }}
                    onFocus={() => setShowSubjectSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowSubjectSuggestions(false), 150)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const val = subjectQuery.trim();
                        if (!val) return;
                        const match = COMMON_SUBJECTS.find(s => s.toLowerCase() === val.toLowerCase());
                        addCommonSubject(match || val);
                        setSubjectQuery('');
                        setShowSubjectSuggestions(false);
                      }
                    }}
                    className="w-full px-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]"
                    placeholder="Type a subject..."
                    disabled={isLoading}
                  />

                  {showSubjectSuggestions && subjectQuery.trim().length > 0 && (() => {
                    const q = subjectQuery.trim().toLowerCase();
                    const suggestions = COMMON_SUBJECTS.filter(s => s.toLowerCase().includes(q) && !subjects.includes(s)).slice(0, 8);
                    if (suggestions.length === 0) return null;
                    return (
                      <div className="absolute z-20 mt-1 w-full rounded-xl border border-[#bbf7d0] bg-white shadow-lg max-h-56 overflow-auto">
                        {suggestions.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onMouseDown={(ev) => ev.preventDefault()}
                            onClick={() => { addCommonSubject(s); setSubjectQuery(''); setShowSubjectSuggestions(false); }}
                            className="w-full text-left px-4 py-2 text-sm text-[#0c1f13] hover:bg-[#f0fdf4] transition-colors"
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    );
                  })()}
                </div>

                <div className="flex flex-wrap gap-2 mt-3">
                  {subjects.map((subject, index) => (
                    <div key={`${subject}-${index}`} className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#f0fdf4] border border-[#bbf7d0]">
                      <span className="text-sm text-[#0c1f13]">{subject}</span>
                      <button
                        type="button"
                        onClick={() => removeSubject(index)}
                        className="p-0.5 text-rose-500 hover:text-rose-700"
                        aria-label={`Remove ${subject}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  {subjects.length === 0 && (
                    <p className="text-sm text-[#4b7a5e]">No subjects added yet. Type above to add.</p>
                  )}
                </div>

                {errors.subjects && <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.subjects.message}</p>}
              </div>

              {/* Rate */}
              <div className="pt-4 border-t border-[#bbf7d0]/60">
                <label className="block text-sm font-medium text-[#0c1f13] mb-2 flex items-center gap-1">
                  Hourly Rate (PHP) <span className="text-rose-500">*</span>
                </label>

                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      {...register('isFree')}
                      className="w-4 h-4 rounded border-[#bbf7d0] text-[#16a34a] focus:ring-[#16a34a]"
                    />
                    <span className="text-sm font-medium text-[#0c1f13]">I offer free tutoring</span>
                  </label>
                </div>

                {!isFree && (
                  <div className="mt-3 relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4b7a5e] font-mono-data">₱</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      className={cn(
                        'w-full sm:w-48 pl-8 pr-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                        'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                        errors.ratePesos ? 'border-rose-300' : 'border-[#bbf7d0]'
                      )}
                      placeholder="150"
                      disabled={isLoading}
                      value={watch('ratePesos') == null || Number.isNaN(watch('ratePesos') as any) ? '' : Number(watch('ratePesos')).toLocaleString('en-PH')}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/[^0-9]/g, '');
                        setValue('ratePesos', raw === '' ? undefined : Number(raw), { shouldValidate: true, shouldDirty: true });
                      }}
                    />
                  </div>
                )}

                {errors.ratePesos && <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.ratePesos.message}</p>}

                <p className="mt-1 text-[11px] text-[#4b7a5e]">
                  {isFree ? 'You offer free tutoring sessions.' : 'Minimum ₱10/hr. Enter whole pesos only (no centavos).'}
                </p>
              </div>
            </div>
        )}

        {/* Step 2: Bio & Availability */}
        {step === 2 && (
          <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6 space-y-6 animate-in fade-in-0" id="step2">
            <h2 className="font-display text-lg font-bold text-[#0c1f13] flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-[#16a34a]" />
              Bio & Availability
            </h2>

            {/* Bio */}
            <div>
              <label htmlFor="bio" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                Your Bio <span className="text-rose-500">*</span>
              </label>
              <textarea
                {...register('bio')}
                id="bio"
                rows={5}
                className={cn(
                  'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors resize-none',
                  'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                  errors.bio ? 'border-rose-300' : 'border-[#bbf7d0]'
                )}
                placeholder="Tell students about your background, teaching style, and what makes you a great tutor..."
                disabled={isLoading}
              />
              {errors.bio && <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.bio.message}</p>}
              <p className="mt-1 text-[11px] text-[#4b7a5e]">Minimum 50 characters. Highlight your expertise and teaching approach.</p>
            </div>

            {/* Availability */}
            <div className="pt-4 border-t border-[#bbf7d0]/60">
              <label className="block text-sm font-medium text-[#0c1f13] mb-2 flex items-center gap-1">
                <Calendar className="w-4 h-4" />
                Weekly Availability
              </label>
              <p className="text-xs text-[#4b7a5e] mb-4">Set your available time slots (1-hour increments). Students can book these times.</p>

              {availFields.map((field, index) => (
                <div key={field.id} className="flex flex-col sm:flex-row gap-3 mb-3 items-end">
                  <div className="flex-1">
                    <label className="block text-sm font-medium text-[#0c1f13] mb-1.5">Day</label>
                    <select
                      {...register(`availability.${index}.weekday`, { valueAsNumber: true })}
                      className={cn(
                        'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                        'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                        'border-[#bbf7d0]'
                      )}
                    >
                      <option value="">Select day</option>
                      {WEEKDAYS.map((day, i) => (
                        <option key={i} value={i}>{day}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex-1">
                    <label className="block text-sm font-medium text-[#0c1f13] mb-1.5">Start Time</label>
                    <input
                      type="time"
                      {...register(`availability.${index}.startTime`)}
                      className={cn(
                        'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                        'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                        'border-[#bbf7d0]'
                      )}
                    />
                  </div>
                  <div className="flex-1">
                    <label className="block text-sm font-medium text-[#0c1f13] mb-1.5">End Time</label>
                    <input
                      type="time"
                      {...register(`availability.${index}.endTime`)}
                      className={cn(
                        'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                        'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                        'border-[#bbf7d0]'
                      )}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeAvail(index)}
                    className="p-2 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors self-end mb-6"
                    aria-label="Remove availability"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              ))}

              {availFields.length === 0 && (
                <p className="text-sm text-[#4b7a5e] text-center py-4">No availability slots added yet.</p>
              )}

              <button
                type="button"
                onClick={() => appendAvail({ weekday: 0, startTime: '09:00', endTime: '10:00' })}
                className="px-4 py-2 rounded-xl border border-[#bbf7d0] text-[#4b7a5e] font-semibold text-sm hover:border-[#16a34a] hover:text-[#16a34a] transition-colors flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Add Time Slot
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Agreement & Submit */}
        {step === 3 && (
          <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6 space-y-6 animate-in fade-in-0" id="step3">
            <h2 className="font-display text-lg font-bold text-[#0c1f13] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#16a34a]" />
              Academic Integrity Agreement
            </h2>

            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
              <p className="text-xs text-amber-800 mb-4"><strong>Important:</strong> Please read carefully before agreeing.</p>

              <div className="space-y-3 text-xs text-amber-800">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input type="checkbox" checked={agreements[0]} onChange={(e) => setAgreements((prev) => { const next = [...prev]; next[0] = e.target.checked; return next; })} className="w-4 h-4 mt-0.5 rounded border-[#bbf7d0] text-[#16a34a] focus:ring-[#16a34a]" />
                  <span>I understand that tutoring on e-benTAU is for <strong>concept explanations, review sessions, and study support only</strong>.</span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input type="checkbox" checked={agreements[1]} onChange={(e) => setAgreements((prev) => { const next = [...prev]; next[1] = e.target.checked; return next; })} className="w-4 h-4 mt-0.5 rounded border-[#bbf7d0] text-[#16a34a] focus:ring-[#16a34a]" />
                  <span>I will <strong>NOT</strong> complete assignments, answer exams, write papers, or create any academic submissions for students.</span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input type="checkbox" checked={agreements[2]} onChange={(e) => setAgreements((prev) => { const next = [...prev]; next[2] = e.target.checked; return next; })} className="w-4 h-4 mt-0.5 rounded border-[#bbf7d0] text-[#16a34a] focus:ring-[#16a34a]" />
                  <span>I will <strong>NOT</strong> help students cheat, plagiarize, or violate TAU's academic integrity policies.</span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input type="checkbox" checked={agreements[3]} onChange={(e) => setAgreements((prev) => { const next = [...prev]; next[3] = e.target.checked; return next; })} className="w-4 h-4 mt-0.5 rounded border-[#bbf7d0] text-[#16a34a] focus:ring-[#16a34a]" />
                  <span>I understand that violating this policy may result in <strong>account suspension, removal from the tutor program, and reporting to TAU administration</strong>.</span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input type="checkbox" {...register('integrityAgreed')} className="w-4 h-4 mt-0.5 rounded border-[#bbf7d0] text-[#16a34a] focus:ring-[#16a34a]" />
                  <span>I agree to the <a href="/policies/academic-integrity" target="_blank" rel="noopener noreferrer" className="underline hover:text-amber-700">Academic Integrity Policy</a> and <a href="/policies/terms" target="_blank" rel="noopener noreferrer" className="underline hover:text-amber-700">Terms of Service</a>.</span>
                </label>
              </div>
            </div>

            {errors.integrityAgreed && <p className="text-xs text-rose-600" role="alert">{errors.integrityAgreed.message}</p>}
            {!allAgreementsChecked && <p className="text-xs text-amber-700" role="status">Please check all agreement boxes before submitting your application.</p>}

            {/* Summary */}
            <div className="p-4 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0]">
              <h3 className="font-semibold text-sm text-[#0c1f13] mb-3">Application Summary</h3>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-[#4b7a5e]">Subjects:</dt><dd className="font-medium text-[#0c1f13]">{subjects.join(', ') || 'None'}</dd></div>
                <div className="flex justify-between"><dt className="text-[#4b7a5e]">Rate:</dt><dd className="font-medium text-[#0c1f13]">{isFree ? 'Free' : `₱${Number(ratePesos ?? 0).toLocaleString('en-PH')}/hr`}</dd></div>
                <div className="flex justify-between"><dt className="text-[#4b7a5e]">Availability:</dt><dd className="font-medium text-[#0c1f13]">{watch('availability')?.length || 0} time slots</dd></div>
              </dl>
            </div>

            {/* Actions */}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={goBack}
                className="flex-1 px-5 py-3 rounded-xl border border-[#bbf7d0] text-center text-sm font-semibold text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a] transition-colors"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={isLoading || !allAgreementsChecked}
                className={cn(
                  'flex-1 px-5 py-3 rounded-xl font-semibold text-sm transition-all shadow-sm',
                  'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:ring-offset-2',
                  isLoading || !allAgreementsChecked
                    ? 'bg-[#16a34a]/50 text-white cursor-not-allowed'
                    : 'bg-[#16a34a] text-white hover:bg-[#15803d]'
                )}
              >
                {isLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Submitting...
                  </span>
                ) : (
                  'Submit Application'
                )}
              </button>
            </div>
          </div>
        )}

        {/* Navigation Buttons for Steps 1 & 2 */}
        {(step === 1 || step === 2) && (
          <div className="flex gap-3 pt-4 border-t border-[#bbf7d0]/60">
            {step === 2 && (
              <button
                type="button"
                onClick={goBack}
                className="flex-1 px-5 py-3 rounded-xl border border-[#bbf7d0] text-center text-sm font-semibold text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a] transition-colors"
              >
                Back
              </button>
            )}
            <button
              type="button"
              onClick={goNext}
              disabled={isLoading}
              className={cn(
                'flex-1 px-5 py-3 rounded-xl font-semibold text-sm transition-all shadow-sm',
                'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:ring-offset-2',
                isLoading
                  ? 'bg-[#16a34a]/70 text-white cursor-not-allowed'
                  : 'bg-[#16a34a] text-white hover:bg-[#15803d]'
              )}
            >
              {step === 1 ? 'Continue to Bio & Schedule' : 'Continue to Agreement'}
            </button>
          </div>
        )}
      </form>
      </div>
    </div>
  );
}