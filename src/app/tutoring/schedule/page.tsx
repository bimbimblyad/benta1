'use client';

import React, { useEffect, useState , Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { formatPHP } from '@/lib/utils';
import {
  Calendar,
  Clock,
  MapPin,
  ShieldCheck,
  Star,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  BookOpen,
  User,
  Loader2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface Tutor {
  id: string;
  subjects: string[];
  rateCentavos: number;
  isFree: boolean;
  bio: string;
  user: {
    id: string;
    fullName: string;
    courseOrDept: string;
    trustScore: number;
    avatarUrl: string | null;
  };
  availability: { weekday: number; startTime: string; endTime: string }[];
}

interface SafeSpot {
  id: string;
  name: string;
  note: string;
  hours: string | null;
}

interface TimeSlot {
  date: string;
  startTime: string;
  endTime: string;
  available: boolean;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function TutoringSchedulePageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const tutorId = searchParams.get('tutorId');

  const [tutor, setTutor] = useState<Tutor | null>(null);
  const [safeSpots, setSafeSpots] = useState<SafeSpot[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [selectedSpotId, setSelectedSpotId] = useState<string>('');
  const [mode, setMode] = useState<'SAFE_SPOT' | 'ONLINE'>('SAFE_SPOT');
  const [onlineLink, setOnlineLink] = useState('');
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [weekOffset, setWeekOffset] = useState(0);

  useEffect(() => {
    if (tutorId) {
      fetchTutor();
      fetchSafeSpots();
    }
  }, [tutorId]);

  const fetchTutor = async () => {
    if (!tutorId) return;
    try {
      const res = await fetch(`/api/tutoring/${tutorId}`);
      if (res.ok) {
        const data = await res.json();
        setTutor(data.tutor);
      }
    } catch (e) {
      console.error('Failed to fetch tutor:', e);
    } finally {
      setLoading(false);
    }
  };

  const fetchSafeSpots = async () => {
    try {
      const res = await fetch('/api/safe-spots');
      if (res.ok) {
        const data = await res.json();
        setSafeSpots(data.spots || []);
      }
    } catch (e) {
      console.error('Failed to fetch safe spots:', e);
    }
  };

  const getWeekDates = (offset: number) => {
    const today = new Date();
    today.setDate(today.getDate() + offset * 7);
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay()); // Sunday

    return Array.from({ length: 7 }, (_, i) => {
      const date = new Date(startOfWeek);
      date.setDate(startOfWeek.getDate() + i);
      return date.toISOString().split('T')[0];
    });
  };

  const weekDates = getWeekDates(weekOffset);
  const todayStr = new Date().toISOString().split('T')[0];

  const getAvailableSlots = (dateStr: string) => {
    if (!tutor) return [];

    const date = new Date(dateStr);
    const weekday = date.getDay(); // 0 = Sunday
    const dayAvailability = tutor.availability.filter(a => a.weekday === weekday);

    if (dayAvailability.length === 0) return [];

    // Check for existing bookings on this date
    // In real app, fetch from API
    const bookedSlots: string[] = []; // Would come from API

    const slots: TimeSlot[] = [];
    dayAvailability.forEach(avail => {
      const [startHour, startMin] = avail.startTime.split(':').map(Number);
      const [endHour, endMin] = avail.endTime.split(':').map(Number);

      // Create 1-hour slots
      let currentHour = startHour;
      let currentMin = startMin;

      while (currentHour < endHour || (currentHour === endHour && currentMin < endMin)) {
        const slotStart = `${currentHour.toString().padStart(2, '0')}:${currentMin.toString().padStart(2, '0')}`;
        const nextHour = currentMin + 60 >= 60 ? currentHour + 1 : currentHour;
        const nextMin = (currentMin + 60) % 60;
        const slotEnd = `${nextHour.toString().padStart(2, '0')}:${nextMin.toString().padStart(2, '0')}`;

        const slotKey = `${dateStr}T${slotStart}`;
        const isBooked = bookedSlots.includes(slotKey);
        const isPast = dateStr === todayStr && new Date(`${dateStr}T${slotStart}`) < new Date();

        slots.push({
          date: dateStr,
          startTime: slotStart,
          endTime: slotEnd,
          available: !isBooked && !isPast,
        });

        currentHour = nextHour;
        currentMin = nextMin;
      }
    });

    return slots;
  };

  const handleBookSlot = async () => {
    if (!selectedSlot || !tutor) return;
    setBooking(true);
    setError(null);

    try {
      const meetupAt = new Date(`${selectedSlot.date}T${selectedSlot.startTime}`);
      const endsAt = new Date(`${selectedSlot.date}T${selectedSlot.endTime}`);

      const res = await fetch('/api/tutoring/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tutorId: tutor.id,
          subject: tutor.subjects[0], // Default to first subject, could be selected
          startsAt: meetupAt.toISOString(),
          endsAt: endsAt.toISOString(),
          mode,
          spotId: mode === 'SAFE_SPOT' ? selectedSpotId : undefined,
          onlineLink: mode === 'ONLINE' ? onlineLink : undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Failed to book session');

      if (data.needsPayment && data.orderId) {
        // Redirect to checkout
        window.location.href = `/checkout?orderId=${data.orderId}`;
      } else {
        setShowConfirm(true);
      }
    } catch (e: any) {
      setError(e.message || 'Booking failed. Please try again.');
    } finally {
      setBooking(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f5faf6] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#16a34a]" />
      </div>
    );
  }

  if (!tutor) {
    return (
      <div className="min-h-screen bg-[#f5faf6] flex items-center justify-center px-4">
        <div className="text-center space-y-4 max-w-md">
          <AlertCircle className="w-16 h-16 text-rose-500 mx-auto" />
          <h1 className="font-display text-xl font-bold text-[#0c1f13]">Tutor not found</h1>
          <Link
            href="/tutoring"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Tutors
          </Link>
        </div>
      </div>
    );
  }

  const todaySlots = getAvailableSlots(todayStr);
  const hasAvailabilityToday = todaySlots.some(s => s.available);

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Link href="/tutoring" className="p-2 text-[#4b7a5e] hover:text-[#16a34a] rounded-lg hover:bg-[#f0fdf4] transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="flex-1">
            <h1 className="font-display text-2xl font-black text-[#0c1f13]">Book a Session</h1>
            <p className="text-sm text-[#4b7a5e]">with {tutor.user.fullName}</p>
          </div>
        </div>

        {/* Tutor Summary */}
        <div className="bg-white rounded-2xl border border-[#bbf7d0] p-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-[#16a34a] text-white font-bold text-lg flex items-center justify-center font-mono-data">
              {tutor.user.fullName.split(' ').map(n => n[0]).join('').slice(0, 2)}
            </div>
            <div className="flex-1">
              <h2 className="font-semibold text-base text-[#0c1f13]">{tutor.user.fullName}</h2>
              <p className="text-sm text-[#4b7a5e]">{tutor.user.courseOrDept}</p>
              <div className="flex items-center gap-3 mt-2">
                <span className="flex items-center gap-1 font-mono-data text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                  <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                  {tutor.user.trustScore.toFixed(1)}
                </span>
                <span className={tutor.isFree ? 'px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold' : 'px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#15803d] text-xs font-bold'}>
                  {tutor.isFree ? 'Free' : `₱${(tutor.rateCentavos / 100).toLocaleString()}/hr`}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Academic Integrity Reminder */}
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
          <p className="text-xs text-amber-800 flex items-start gap-2">
            <BookOpen className="w-4 h-4 shrink-0 mt-0.5" />
            <strong className="block font-semibold mb-1">Academic Integrity:</strong>
            Tutoring is for concept explanations, review sessions, and study support only.
            Doing assignments, answering exams, or creating academic submissions is strictly prohibited.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2" role="alert">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {error}
          </div>
        )}

        {/* Week Navigation */}
        <div className="bg-white rounded-2xl border border-[#bbf7d0] p-4">
          <div className="flex items-center justify-between mb-4">
            <button
              onClick={() => setWeekOffset(w => w - 1)}
              className="p-2 rounded-lg border border-[#bbf7d0] text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a] transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h2 className="font-display text-lg font-bold text-[#0c1f13]">
              {new Date(weekDates[0]).toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })}
              {weekOffset !== 0 && ` (Week ${weekOffset > 0 ? '+' : ''}${weekOffset})`}
            </h2>
            <button
              onClick={() => setWeekOffset(w => w + 1)}
              disabled={weekOffset >= 4} // Limit to 4 weeks ahead
              className={`p-2 rounded-lg transition-colors ${weekOffset >= 4 ? 'border-[#bbf7d0]/50 text-[#bbf7d0] cursor-not-allowed' : 'border border-[#bbf7d0] text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a]'}`}
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Week Grid */}
          <div className="grid grid-cols-7 gap-1">
            {WEEKDAYS.map((day, i) => (
              <div key={day} className="text-center py-2 px-1 text-[10px] font-semibold text-[#4b7a5e] uppercase tracking-wider">
                {day.slice(0, 3)}
              </div>
            ))}
            {weekDates.map((dateStr, dayIndex) => {
              const slots = getAvailableSlots(dateStr);
              const availableCount = slots.filter(s => s.available).length;
              const isToday = dateStr === todayStr;
              const isPast = dateStr < todayStr;

              return (
                <button
                  key={dateStr}
                  onClick={() => {
                    if (!isPast) {
                      setSelectedDate(dateStr);
                      setSelectedSlot(null);
                    }
                  }}
                  disabled={isPast}
                  className={cn(
                    'relative aspect-square rounded-xl border p-2 transition-colors text-left',
                    isPast ? 'bg-gray-50 border-gray-200 text-gray-400' :
                    selectedDate === dateStr ? 'border-[#16a34a] bg-[#f0fdf4]' :
                    'border-[#bbf7d0] hover:border-[#16a34a] hover:bg-[#f0fdf4]'
                  )}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className={cn('text-sm font-semibold', isToday && 'text-[#16a34a]')}>
                      {new Date(dateStr).getDate()}
                    </span>
                    {isToday && <span className="px-1.5 py-0.5 rounded-full bg-[#16a34a] text-white text-[10px] font-bold">Today</span>}
                  </div>
                  <div className="text-[10px] text-[#4b7a5e]">
                    {availableCount} slot{availableCount !== 1 ? 's' : ''}
                  </div>
                  {slots.length > 0 && (
                    <div className="absolute bottom-1 left-1 right-1 flex gap-0.5">
                      {slots.slice(0, 3).map(slot => (
                        <div
                          key={slot.startTime}
                          className={cn(
                            'flex-1 h-1.5 rounded',
                            slot.available ? 'bg-[#16a34a]' : 'bg-gray-300'
                          )}
                        />
                      ))}
                      {slots.length > 3 && <span className="text-[8px] text-gray-400">+{slots.length - 3}</span>}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Time Slots for Selected Date */}
        {selectedDate && tutor && (
          <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6">
            <h3 className="font-display text-lg font-bold text-[#0c1f13] mb-4">
              Available Slots for {new Date(selectedDate).toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric' })}
            </h3>

            {getAvailableSlots(selectedDate).length === 0 ? (
              <div className="text-center py-8 text-[#4b7a5e]">
                <Calendar className="w-12 h-12 text-[#bbf7d0] mx-auto mb-3" />
                <p>No availability for this day.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {getAvailableSlots(selectedDate).map(slot => (
                  <button
                    key={`${slot.date}-${slot.startTime}`}
                    onClick={() => slot.available && setSelectedSlot(slot)}
                    disabled={!slot.available}
                    className={cn(
                      'p-4 rounded-xl border text-center transition-colors',
                      slot.available
                        ? selectedSlot?.startTime === slot.startTime
                          ? 'border-[#16a34a] bg-[#f0fdf4]'
                          : 'border-[#bbf7d0] hover:border-[#16a34a] hover:bg-[#f0fdf4]'
                        : 'border-gray-200 bg-gray-50 text-gray-400 cursor-not-allowed'
                    )}
                  >
                    <div className="font-semibold text-sm text-[#0c1f13]">
                      {slot.startTime} – {slot.endTime}
                    </div>
                    <div className="text-xs text-[#4b7a5e] mt-1">1 hour</div>
                    {!slot.available && <div className="text-xs text-gray-400 mt-1">Booked</div>}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Booking Form */}
        {selectedSlot && tutor && (
          <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6 space-y-6">
            <h3 className="font-display text-lg font-bold text-[#0c1f13]">Confirm Booking</h3>

            <div className="p-4 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0]">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold text-sm text-[#0c1f13]">{tutor.user.fullName}</p>
                  <p className="text-xs text-[#4b7a5e] mt-1">
                    {new Date(selectedSlot.date).toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric' })}
                    · {selectedSlot.startTime} – {selectedSlot.endTime}
                  </p>
                </div>
                <p className="font-display font-black text-lg text-[#15803d]">
                  {tutor.isFree ? 'Free' : formatPHP(tutor.rateCentavos)}
                </p>
              </div>
            </div>

            {/* Mode Selection */}
            <div>
              <label className="block text-sm font-medium text-[#0c1f13] mb-2">Meeting Mode</label>
              <div className="grid grid-cols-2 gap-3">
                <label className={cn(
                  'p-4 rounded-xl border-2 text-center cursor-pointer transition-all',
                  mode === 'SAFE_SPOT' ? 'border-[#16a34a] bg-[#f0fdf4]' : 'border-[#bbf7d0] hover:border-[#16a34a] hover:bg-[#f0fdf4]'
                )}>
                  <input
                    type="radio"
                    name="mode"
                    value="SAFE_SOT"
                    checked={mode === 'SAFE_SPOT'}
                    onChange={() => setMode('SAFE_SPOT')}
                    className="sr-only"
                  />
                  <div className="flex flex-col items-center gap-2">
                    <MapPin className="w-6 h-6 text-[#16a34a]" />
                    <span className="font-semibold text-sm text-[#0c1f13]">Safe Spot</span>
                    <span className="text-xs text-[#4b7a5e]">Meet on campus</span>
                  </div>
                </label>
                <label className={cn(
                  'p-4 rounded-xl border-2 text-center cursor-pointer transition-all',
                  mode === 'ONLINE' ? 'border-[#16a34a] bg-[#f0fdf4]' : 'border-[#bbf7d0] hover:border-[#16a34a] hover:bg-[#f0fdf4]'
                )}>
                  <input
                    type="radio"
                    name="mode"
                    value="ONLINE"
                    checked={mode === 'ONLINE'}
                    onChange={() => setMode('ONLINE')}
                    className="sr-only"
                  />
                  <div className="flex flex-col items-center gap-2">
                    <Calendar className="w-6 h-6 text-[#16a34a]" />
                    <span className="font-semibold text-sm text-[#0c1f13]">Online</span>
                    <span className="text-xs text-[#4b7a5e]">Video call</span>
                  </div>
                </label>
              </div>
            </div>

            {/* Safe Spot Selection */}
            {mode === 'SAFE_SPOT' && (
              <div>
                <label className="block text-sm font-medium text-[#0c1f13] mb-2">Select Safe Spot</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {safeSpots.map(spot => (
                    <label
                      key={spot.id}
                      className={cn(
                        'p-4 rounded-xl border-2 text-left cursor-pointer transition-all',
                        selectedSpotId === spot.id ? 'border-[#16a34a] bg-[#f0fdf4]' : 'border-[#bbf7d0] hover:border-[#16a34a] hover:bg-[#f0fdf4]'
                      )}
                    >
                      <input
                        type="radio"
                        name="safeSpot"
                        value={spot.id}
                        checked={selectedSpotId === spot.id}
                        onChange={() => setSelectedSpotId(spot.id)}
                        className="sr-only"
                      />
                      <div className="flex items-start gap-3">
                        <div className="p-2 rounded-lg bg-[#dcfce7] shrink-0">
                          <MapPin className="w-5 h-5 text-[#16a34a]" />
                        </div>
                        <div>
                          <h4 className="font-semibold text-sm text-[#0c1f13]">{spot.name}</h4>
                          <p className="text-xs text-[#4b7a5e] mt-0.5">{spot.note}</p>
                          {spot.hours && <div className="flex items-center gap-1 text-[10px] text-[#4b7a5e] mt-1"><Clock className="w-3 h-3" />{spot.hours}</div>}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Online Link */}
            {mode === 'ONLINE' && (
              <div>
                <label htmlFor="onlineLink" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                  Meeting Link (Google Meet, Zoom, etc.)
                </label>
                <input
                  type="url"
                  id="onlineLink"
                  value={onlineLink}
                  onChange={e => setOnlineLink(e.target.value)}
                  placeholder="https://meet.google.com/..."
                  className="w-full px-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]"
                />
              </div>
            )}

            {/* Subject Selection */}
            <div>
              <label className="block text-sm font-medium text-[#0c1f13] mb-2">Subject</label>
              <select
                value={tutor.subjects[0]}
                onChange={e => {}}
                className="w-full px-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]"
              >
                {tutor.subjects.map((subject, i) => (
                  <option key={i} value={subject}>{subject}</option>
                ))}
              </select>
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-4 border-t border-[#bbf7d0]/60">
              <button
                onClick={() => { setSelectedSlot(null); setSelectedDate(''); }}
                className="flex-1 px-5 py-3 rounded-xl border border-[#bbf7d0] text-center text-sm font-semibold text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a] transition-colors"
              >
                Change Slot
              </button>
              <button
                onClick={handleBookSlot}
                disabled={booking || (mode === 'SAFE_SPOT' && !selectedSpotId) || (mode === 'ONLINE' && !onlineLink)}
                className={`flex-1 px-5 py-3.5 rounded-xl font-semibold text-base shadow-sm transition-all flex items-center justify-center gap-2 ${booking ? 'bg-[#16a34a]/70 text-white cursor-not-allowed' : 'bg-[#16a34a] text-white hover:bg-[#15803d]'}`}
              >
                {booking ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Booking...
                  </>
                ) : tutor.isFree ? (
                  <>
                    <CheckCircle2 className="w-5 h-5" />
                    Confirm Free Session
                  </>
                ) : (
                  <>
                    <Calendar className="w-5 h-5" />
                    Book & Pay {formatPHP(tutor.rateCentavos)}
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Success Modal */}
        {showConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
            <div className="bg-white rounded-2xl p-6 max-w-md w-full text-center space-y-4 animate-in zoom-in-95">
              <CheckCircle2 className="w-16 h-16 text-[#16a34a] mx-auto" />
              <h2 className="font-display text-2xl font-black text-[#0c1f13]">Session Booked!</h2>
              <p className="text-sm text-[#4b7a5e]">Your tutoring session has been scheduled. You'll receive a confirmation notification.</p>
              <Link
                href="/tutoring"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
              >
                View My Sessions
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
export default function TutoringSchedulePage() {
  return (
    <Suspense fallback={null}>
      <TutoringSchedulePageContent />
    </Suspense>
  );
}
