'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  CAMPUS_MAP_IMAGE,
  HAZARD_SPOTS,
  SAFE_SPOT_HOURS,
  SAFE_SPOT_PINS,
  spotDirectionsUrl,
} from '@/lib/safe-spots';

export type SafeMapSpot = {
  id: string;
  name: string;
  note: string;
  lat: number;
  lng: number;
  hours: string | null;
  pinX: number | null;
  pinY: number | null;
  photoUrl?: string | null;
};

export type SafeMapHazard = {
  id: string;
  name: string;
  reason: string;
  tip: string | null;
  pinX: number | null;
  pinY: number | null;
};

export default function SafeMapExplorer({
  spots,
  hazards,
}: {
  spots: SafeMapSpot[];
  hazards: SafeMapHazard[];
}) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeHazardId, setActiveHazardId] = useState<string | null>(null);
  const activeSpot = spots.find((spot) => spot.id === activeId) ?? null;
  const activeHazardSpot =
    hazards.find((hazard) => hazard.id === activeHazardId) ?? null;

  const selectSpot = (id: string) => {
    setActiveId(id);
    setActiveHazardId(null);
    document.getElementById('campus-map')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const selectHazard = (id: string) => {
    setActiveHazardId((current) => (current === id ? null : id));
    setActiveId(null);
    document.getElementById('campus-map')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-6">
      {/* Campus master plan with safe-spot pins */}
      <section
        id="campus-map"
        className="scroll-mt-20 overflow-hidden rounded-2xl border border-[#bbf7d0] bg-white shadow-sm"
      >
        <div className="flex flex-col items-start gap-3 border-b border-[#bbf7d0] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-center gap-3">
            <div className="shrink-0 rounded-lg bg-[#dcfce7] p-2">
              <MapPin className="h-5 w-5 text-[#16a34a]" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#0c1f13]">
                TAU Campus Master Development Plan
              </p>
              <p className="text-[11px] text-[#4b7a5e]">
                Tap a numbered pin for an approved meetup spot, or a red pin for a hazard area
              </p>
            </div>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {(activeSpot || activeHazardSpot) && (
              <button
                type="button"
                onClick={() => {
                  setActiveId(null);
                  setActiveHazardId(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#bbf7d0] px-3 py-1.5 text-xs font-semibold text-[#4b7a5e] transition-colors hover:border-[#16a34a] hover:text-[#15803d]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Clear
              </button>
            )}
            <a
              href={CAMPUS_MAP_IMAGE}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803d] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#14532d]"
            >
              Full-size map
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Square on phones; fit the viewport height on larger screens. */}
        <div className="w-full overflow-hidden bg-[#e8f4ec] sm:flex sm:h-[min(calc(100vh_-_190px),calc(100vw_-_64px),820px)] sm:min-h-[300px] sm:items-center sm:justify-center">
          <div className="relative aspect-square w-full sm:h-full sm:w-auto sm:max-w-full">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={CAMPUS_MAP_IMAGE}
              alt="Tarlac Agricultural University Campus Master Development Plan with approved safe meetup spots"
              className="h-full w-full object-contain"
            />

            {spots.map((spot, index) => {
              // Admins can rename spots or move pins; fall back to the slot's
              // default pin so a renamed spot still appears on the map.
              const slotPin =
                SAFE_SPOT_PINS[spot.name] ??
                Object.values(SAFE_SPOT_PINS)[index % Object.keys(SAFE_SPOT_PINS).length];
              const pinX = spot.pinX ?? slotPin?.x ?? 25;
              const pinY = spot.pinY ?? slotPin?.y ?? 50;
              const isActive = activeId === spot.id;
              return (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => setActiveId(isActive ? null : spot.id)}
                  aria-label={`Safe spot ${index + 1}: ${spot.name}`}
                  aria-pressed={isActive}
                  title={spot.name}
                  style={{ left: `${pinX}%`, top: `${pinY}%` }}
                  className={`absolute grid h-5 w-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white font-mono-data text-[9px] font-black shadow-lg transition-transform hover:scale-125 focus:outline-none focus:ring-4 focus:ring-white/70 sm:h-6 sm:w-6 sm:text-[10px] ${
                    isActive
                      ? 'z-20 scale-125 bg-[#0c1f13] text-white ring-4 ring-[#86efac]'
                      : 'z-10 bg-[#15803d] text-white'
                  }`}
                >
                  {index + 1}
                </button>
              );
            })}

            {hazards.map((hazardSpot, index) => {
              const fallback = HAZARD_SPOTS.find(
                (item) => item.name === hazardSpot.name
              )?.pin;
              const pinX = hazardSpot.pinX ?? fallback?.x ?? 50;
              const pinY = hazardSpot.pinY ?? fallback?.y ?? 50;
              const isActive = activeHazardId === hazardSpot.id;
              return (
                <button
                  key={hazardSpot.id}
                  type="button"
                  onClick={() => {
                    setActiveHazardId(isActive ? null : hazardSpot.id);
                    setActiveId(null);
                  }}
                  aria-label={`Hazard area ${index + 1}: ${hazardSpot.name}`}
                  aria-pressed={isActive}
                  title={`${hazardSpot.name} — hazard area`}
                  style={{ left: `${pinX}%`, top: `${pinY}%` }}
                  className={`absolute z-10 grid h-5 w-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white text-white shadow-lg transition-transform hover:scale-125 focus:outline-none focus:ring-4 focus:ring-white/70 sm:h-6 sm:w-6 ${
                    isActive
                      ? 'z-20 scale-125 bg-red-700 ring-4 ring-red-300'
                      : 'bg-red-600'
                  }`}
                >
                  <AlertTriangle className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected spot details — below the map so it never covers pins on mobile. */}
        {activeSpot && (
          <div className="mx-4 mt-3 rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] p-3 sm:mx-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#0c1f13]">{activeSpot.name}</p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#4b7a5e]">
                  <Clock className="h-3 w-3" />
                  {activeSpot.hours ?? SAFE_SPOT_HOURS}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveId(null)}
                aria-label="Close spot details"
                className="rounded-md p-1 text-[#4b7a5e] hover:bg-[#dcfce7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#4b7a5e]">{activeSpot.note}</p>
            <a
              href={spotDirectionsUrl(activeSpot)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-[#15803d] hover:text-[#14532d]"
            >
              <Navigation className="h-3.5 w-3.5" />
              Get directions
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        )}

        {activeHazardSpot && (
          <div className="mx-4 mt-3 rounded-xl border border-red-300 bg-red-50 p-3 sm:mx-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-sm font-bold text-red-900">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  {activeHazardSpot.name}
                </p>
                <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-red-700">
                  Hazard area — not a meetup spot
                </p>
                <p className="mt-1 flex items-center gap-1 text-[11px] text-red-700">
                  <Clock className="h-3 w-3" />
                  Assessed during {SAFE_SPOT_HOURS}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveHazardId(null)}
                aria-label="Close hazard details"
                className="rounded-md p-1 text-red-700 hover:bg-red-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-red-900">
              {activeHazardSpot.reason}
            </p>
            {activeHazardSpot.tip && (
              <p className="mt-2 flex items-start gap-1.5 text-xs font-medium text-red-800">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {activeHazardSpot.tip}
              </p>
            )}
          </div>
        )}

        <div className="border-t border-[#bbf7d0] px-4 py-3 sm:mt-3 sm:px-5">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#4b7a5e]">
            Jump to a verified spot
          </p>
          <div className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap">
            {spots.map((spot, index) => (
              <button
                key={spot.id}
                type="button"
                onClick={() => selectSpot(spot.id)}
                aria-pressed={activeId === spot.id}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeId === spot.id
                    ? 'border-[#15803d] bg-[#15803d] text-white'
                    : 'border-[#bbf7d0] bg-white text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#15803d]'
                }`}
              >
                <span
                  className={`grid h-5 w-5 place-items-center rounded-full text-[10px] font-black ${
                    activeId === spot.id ? 'bg-white text-[#15803d]' : 'bg-[#dcfce7] text-[#15803d]'
                  }`}
                >
                  {index + 1}
                </span>
                {spot.name}
              </button>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[10px] font-semibold">
            <span className="inline-flex items-center gap-1.5 text-[#15803d]">
              <span className="h-3 w-3 rounded-full border border-white bg-[#15803d] shadow-sm" />
              Approved meetup spot
            </span>
            <span className="inline-flex items-center gap-1.5 text-red-700">
              <span className="grid h-3 w-3 place-items-center rounded-full bg-red-600 text-white">
                <AlertTriangle className="h-2 w-2" />
              </span>
              Hazard area — avoid
            </span>
          </div>
          <p className="mt-3 text-[10px] leading-relaxed text-[#6b8a76]">
            Source: TAU Campus Master Development Plan 2018 (Board Resolution No. 43, s. 2016).
            Pins are approximate where a spot is not labelled on the plan — use Directions for exact
            navigation.
          </p>
        </div>
      </section>

      {/* Spot directory */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-[#0c1f13]">
            Approved meetup spots
          </h2>
          <span className="rounded-full bg-[#dcfce7] px-3 py-1 text-[11px] font-bold text-[#15803d]">
            {spots.length} verified
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {spots.map((spot, index) => (
            <article
              key={spot.id}
              className={`space-y-3 rounded-2xl border bg-white p-5 transition-all ${
                activeId === spot.id
                  ? 'border-[#16a34a] shadow-md'
                  : 'border-[#bbf7d0] hover:border-[#16a34a] hover:shadow-sm'
              }`}
            >
              <div className="flex items-start gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#15803d] font-mono-data text-sm font-black text-white">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[#0c1f13]">{spot.name}</h3>
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#4b7a5e]">
                    <Clock className="h-3 w-3" />
                    {spot.hours ?? SAFE_SPOT_HOURS}
                  </p>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-[#4b7a5e]">{spot.note}</p>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#bbf7d0]/60 pt-3">
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#15803d]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Admin Verified · CCTV Area
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => selectSpot(spot.id)}
                    className="text-[11px] font-semibold text-[#15803d] hover:text-[#14532d]"
                  >
                    Show on map
                  </button>
                  <a
                    href={spotDirectionsUrl(spot)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4b7a5e] hover:text-[#15803d]"
                  >
                    <Navigation className="h-3 w-3" />
                    Directions
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Hazard areas */}
      {hazards.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#0c1f13]">
              <AlertTriangle className="h-5 w-5 text-red-600" />
              Hazard areas to avoid
            </h2>
            <span className="rounded-full bg-red-100 px-3 py-1 text-[11px] font-bold text-red-700">
              {hazards.length} flagged
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[#4b7a5e]">
            These campus locations are{' '}
            <strong className="font-semibold text-red-700">not approved</strong> for meetups. Red
            pins mark them on the map so you can plan a route around them.
          </p>
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#4b7a5e]">
            <Clock className="h-3.5 w-3.5" />
            Descriptions are based on the meetup window: {SAFE_SPOT_HOURS}
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {hazards.map((hazardSpot) => (
              <article
                key={hazardSpot.id}
                className={`space-y-3 rounded-2xl border bg-white p-5 transition-all ${
                  activeHazardId === hazardSpot.id
                    ? 'border-red-500 shadow-md'
                    : 'border-red-200 hover:border-red-400 hover:shadow-sm'
                }`}
              >
                <div className="flex items-start gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-red-600 text-white">
                    <AlertTriangle className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-[#0c1f13]">{hazardSpot.name}</h3>
                    <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-red-700">
                      Hazard area — not a meetup spot
                    </p>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-[#4b7a5e]">{hazardSpot.reason}</p>

                {hazardSpot.tip && (
                  <p className="flex items-start gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                    <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    {hazardSpot.tip}
                  </p>
                )}

                <div className="border-t border-red-100 pt-3">
                  <button
                    type="button"
                    onClick={() => selectHazard(hazardSpot.id)}
                    className="text-[11px] font-semibold text-red-700 hover:text-red-900"
                  >
                    {activeHazardId === hazardSpot.id ? 'Hide on map' : 'Show on map'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
