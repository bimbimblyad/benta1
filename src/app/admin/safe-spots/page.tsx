import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { AlertTriangle, Clock, MapPin, ShieldCheck } from 'lucide-react';
import MapSpotEditor from '@/components/admin/MapSpotEditor';
import { SAFE_SPOT_HOURS } from '@/lib/safe-spots';

export const dynamic = 'force-dynamic';

export default async function AdminSafeSpotsPage() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== 'ADMIN') {
    redirect('/home');
  }

  const [spots, hazards] = await Promise.all([
    prisma.safeSpot.findMany({
      include: {
        _count: { select: { orders: true, sessions: true, events: true } },
      },
      orderBy: { name: 'asc' },
    }),
    prisma.hazardSpot.findMany({
      orderBy: { name: 'asc' },
    }),
  ]);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/admin"
            className="text-sm text-[#4b7a5e] hover:text-[#16a34a] mb-2 inline-flex items-center gap-1"
          >
            <ShieldCheck className="w-4 h-4" />
            Admin Dashboard
          </Link>
          <h1 className="font-display text-3xl font-black text-[#0c1f13]">
            Campus Map Locations
          </h1>
          <p className="text-sm text-[#4b7a5e] mt-1">
            Add safe meetup spots and hazard areas, drag their pins, and save. Changes appear
            immediately on the public Safe Map. All descriptions are based on the meetup window:{' '}
            {SAFE_SPOT_HOURS}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MapSpotEditor kind="safe" mode="create" />
          <MapSpotEditor kind="hazard" mode="create" />
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#0c1f13]">
            <MapPin className="w-5 h-5 text-[#16a34a]" />
            Safe meetup spots
          </h2>
          <span className="rounded-full bg-[#dcfce7] px-3 py-1 text-[11px] font-bold text-[#15803d]">
            {spots.length} configured
          </span>
        </div>

        {spots.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#bbf7d0] p-12 text-center">
            <MapPin className="w-12 h-12 text-[#bbf7d0] mx-auto mb-2" />
            <p className="text-sm text-[#4b7a5e]">
              No safe spots yet. Use “Add safe spot” to create the first one.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {spots.map((spot) => (
              <div
                key={spot.id}
                className="bg-white rounded-2xl border border-[#bbf7d0] p-5 space-y-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-semibold text-base text-[#0c1f13]">{spot.name}</h3>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        spot.active ? 'bg-[#dcfce7] text-[#15803d]' : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {spot.active ? 'Active' : 'Inactive'}
                    </span>
                    <MapSpotEditor
                      kind="safe"
                      mode="edit"
                      spot={{
                        id: spot.id,
                        name: spot.name,
                        note: spot.note,
                        hours: spot.hours,
                        pinX: spot.pinX,
                        pinY: spot.pinY,
                        active: spot.active,
                      }}
                    />
                  </div>
                </div>
                <p className="text-sm text-[#4b7a5e]">{spot.note}</p>
                <p className="text-xs text-[#4b7a5e]">Hours: {spot.hours ?? SAFE_SPOT_HOURS}</p>
                <p className="text-xs text-[#4b7a5e] font-mono-data">
                  {spot.lat.toFixed(5)}, {spot.lng.toFixed(5)}
                  {spot.pinX !== null && spot.pinY !== null && (
                    <> · pin {spot.pinX}%, {spot.pinY}%</>
                  )}
                </p>
                <div className="flex gap-3 pt-1 text-xs text-[#4b7a5e]">
                  <span>{spot._count.orders} meetups</span>
                  <span>{spot._count.sessions} sessions</span>
                  <span>{spot._count.events} events</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#0c1f13]">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            Hazard areas
          </h2>
          <span className="rounded-full bg-red-100 px-3 py-1 text-[11px] font-bold text-red-700">
            {hazards.length} flagged
          </span>
        </div>

        {hazards.length === 0 ? (
          <div className="bg-white rounded-2xl border border-red-200 p-10 text-center">
            <AlertTriangle className="w-10 h-10 text-red-200 mx-auto mb-2" />
            <p className="text-sm text-[#4b7a5e]">
              No hazard areas flagged. Use “Add hazard” to warn students about a risky location.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {hazards.map((hazard) => (
              <div
                key={hazard.id}
                className="bg-white rounded-2xl border border-red-200 p-5 space-y-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-semibold text-base text-[#0c1f13]">{hazard.name}</h3>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        hazard.active ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {hazard.active ? 'Active' : 'Inactive'}
                    </span>
                    <MapSpotEditor
                      kind="hazard"
                      mode="edit"
                      spot={{
                        id: hazard.id,
                        name: hazard.name,
                        reason: hazard.reason,
                        tip: hazard.tip,
                        pinX: hazard.pinX,
                        pinY: hazard.pinY,
                        active: hazard.active,
                      }}
                    />
                  </div>
                </div>
                <p className="text-sm text-[#4b7a5e]">{hazard.reason}</p>
                <p className="flex items-center gap-1 text-[11px] font-medium text-red-700">
                  <Clock className="h-3 w-3" />
                  Assessed during {SAFE_SPOT_HOURS}
                </p>
                {hazard.tip && (
                  <p className="text-xs font-medium text-red-800">Tip: {hazard.tip}</p>
                )}
                {hazard.pinX !== null && hazard.pinY !== null && (
                  <p className="text-xs text-[#4b7a5e] font-mono-data">
                    Pin {hazard.pinX}%, {hazard.pinY}%
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
