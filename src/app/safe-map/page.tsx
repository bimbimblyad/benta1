import prisma from '@/lib/prisma';
import { ShieldCheck } from 'lucide-react';
import SafeMapExplorer, {
  type SafeMapHazard,
  type SafeMapSpot,
} from '@/components/safe-map/SafeMapExplorer';
import { DEFAULT_SAFE_SPOTS } from '@/lib/safe-spots';

export const dynamic = 'force-dynamic';

type SpotRow = {
  id: string;
  name: string;
  note: string;
  lat: number;
  lng: number;
  hours: string | null;
  pinX: number | null;
  pinY: number | null;
  photoUrl: string | null;
};

type HazardRow = {
  id: string;
  name: string;
  reason: string;
  tip: string | null;
  pinX: number | null;
  pinY: number | null;
};

export default async function SafeMapPage() {
  let spots: SpotRow[] = [];
  let hazardRows: HazardRow[] = [];
  try {
    [spots, hazardRows] = await Promise.all([
      prisma.safeSpot.findMany({
        where: { active: true },
        orderBy: { name: 'asc' },
      }),
      prisma.hazardSpot.findMany({
        where: { active: true },
        orderBy: { name: 'asc' },
      }),
    ]);
  } catch (error) {
    // If the database has not been migrated yet (missing pin columns or the
    // HazardSpot table), still render the canonical map instead of a 500.
    console.error('Safe Map: falling back to built-in spots and hazards', error);
  }

  const canonicalOrder = new Map(DEFAULT_SAFE_SPOTS.map((spot, index) => [spot.name, index]));
  const displaySpots: SafeMapSpot[] = spots.length
    ? spots
        .map((spot) => ({
          id: spot.id,
          name: spot.name,
          note: spot.note,
          lat: spot.lat,
          lng: spot.lng,
          hours: spot.hours,
          pinX: spot.pinX,
          pinY: spot.pinY,
          photoUrl: spot.photoUrl,
        }))
        .sort(
          (a, b) =>
            (canonicalOrder.get(a.name) ?? Number.MAX_SAFE_INTEGER) -
            (canonicalOrder.get(b.name) ?? Number.MAX_SAFE_INTEGER)
        )
    : DEFAULT_SAFE_SPOTS.map((spot, index) => ({
        id: `default-${index + 1}`,
        name: spot.name,
        note: spot.note,
        lat: spot.lat,
        lng: spot.lng,
        hours: spot.hours,
        pinX: spot.pinX ?? null,
        pinY: spot.pinY ?? null,
        photoUrl: null,
      })) as SafeMapSpot[];

  const displayHazards: SafeMapHazard[] = hazardRows.map((hazard) => ({
    id: hazard.id,
    name: hazard.name,
    reason: hazard.reason,
    tip: hazard.tip,
    pinX: hazard.pinX,
    pinY: hazard.pinY,
  }));

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <span className="font-mono-data text-xs font-bold uppercase tracking-wider text-[#15803d]">
          Verified Campus Locations · Tarlac Agricultural University
        </span>
        <h1 className="font-display text-3xl font-black text-[#0c1f13]">Safe Meetup Map</h1>
        <p className="mt-1 text-sm text-[#4b7a5e]">
          Meet only at these {displaySpots.length} admin-approved campus spots, plotted on TAU&apos;s
          official campus master development plan. Every handover is confirmed with a unique 6-digit
          verification code. Meetups are available Tuesday–Friday, 7:00 AM – 6:00 PM. Red pins mark
          hazard areas to avoid — they are never valid meetup points.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] p-4">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#16a34a]" />
        <p className="text-xs text-[#4b7a5e]">
          <strong className="font-semibold text-[#0c1f13]">How Safe Meetups Work:</strong> When an
          order is paid, both buyer and seller receive a 6-digit meetup code. Meet at the selected
          spot, exchange the code to confirm handover, and funds are released from escrow. Guards at
          each location can assist with disputes.
        </p>
      </div>

      <SafeMapExplorer spots={displaySpots} hazards={displayHazards} />
    </div>
  );
}
