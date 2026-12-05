'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  AlertTriangle,
  Clock,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { HAZARD_SPOTS, SAFE_SPOT_HOURS, SAFE_SPOT_PINS } from '@/lib/safe-spots';
import MapPinPicker from './MapPinPicker';

export type SafeSpotRecord = {
  id: string;
  name: string;
  note: string;
  hours: string | null;
  pinX: number | null;
  pinY: number | null;
  active: boolean;
};

export type HazardSpotRecord = {
  id: string;
  name: string;
  reason: string;
  tip: string | null;
  pinX: number | null;
  pinY: number | null;
  active: boolean;
};

type MapSpotEditorProps =
  | { kind: 'safe'; mode: 'create'; spot?: undefined }
  | { kind: 'safe'; mode: 'edit'; spot: SafeSpotRecord }
  | { kind: 'hazard'; mode: 'create'; spot?: undefined }
  | { kind: 'hazard'; mode: 'edit'; spot: HazardSpotRecord };

function defaultSafePin(name: string) {
  return SAFE_SPOT_PINS[name] ?? { x: 50, y: 60 };
}

function defaultHazardPin(name: string) {
  return HAZARD_SPOTS.find((hazard) => hazard.name === name)?.pin ?? { x: 50, y: 45 };
}

export default function MapSpotEditor(props: MapSpotEditorProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const editingSafe =
    props.mode === 'edit' && props.kind === 'safe' ? props.spot : null;
  const editingHazard =
    props.mode === 'edit' && props.kind === 'hazard' ? props.spot : null;
  const editing = editingSafe ?? editingHazard;

  const [name, setName] = useState(editing?.name ?? '');
  const [note, setNote] = useState(editingSafe?.note ?? '');
  const [reason, setReason] = useState(editingHazard?.reason ?? '');
  const [tip, setTip] = useState(editingHazard?.tip ?? '');
  const [active, setActive] = useState(editing?.active ?? true);
  const [pinX, setPinX] = useState(
    editing?.pinX ?? (props.kind === 'safe' ? defaultSafePin(editing?.name ?? '').x : defaultHazardPin(editing?.name ?? '').x)
  );
  const [pinY, setPinY] = useState(
    editing?.pinY ?? (props.kind === 'safe' ? defaultSafePin(editing?.name ?? '').y : defaultHazardPin(editing?.name ?? '').y)
  );

  const isSafe = props.kind === 'safe';
  const isEditing = props.mode === 'edit';
  const fallbackPin = isSafe
    ? defaultSafePin(editing?.name ?? '')
    : defaultHazardPin(editing?.name ?? '');

  function openEditor() {
    setName(editing?.name ?? '');
    setNote(editingSafe?.note ?? '');
    setReason(editingHazard?.reason ?? '');
    setTip(editingHazard?.tip ?? '');
    setActive(editing?.active ?? true);
    setPinX(editing?.pinX ?? fallbackPin.x);
    setPinY(editing?.pinY ?? fallbackPin.y);
    setError('');
    setOpen(true);
  }

  async function save() {
    if (name.trim().length < 2) {
      setError(isSafe ? 'Enter a place name.' : 'Enter an area name.');
      return;
    }
    if (!isSafe && reason.trim().length < 5) {
      setError('Describe why this area is a hazard.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const endpoint = isEditing
        ? isSafe
          ? `/api/admin/safe-spots/${editing!.id}`
          : `/api/admin/hazards/${editing!.id}`
        : isSafe
          ? '/api/admin/safe-spots'
          : '/api/admin/hazards';

      const payload = isSafe
        ? {
            name: name.trim(),
            note: note.trim(),
            pinX,
            pinY,
            active,
          }
        : {
            name: name.trim(),
            reason: reason.trim(),
            tip: tip.trim(),
            pinX,
            pinY,
            active,
          };

      const res = await fetch(endpoint, {
        method: isEditing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not save this location.');
        return;
      }
      setOpen(false);
      router.refresh();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {isEditing ? (
        <button
          type="button"
          onClick={openEditor}
          className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-xs transition-colors ${
            isSafe
              ? 'border-[#bbf7d0] text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a]'
              : 'border-red-200 text-red-700 hover:border-red-400 hover:text-red-800'
          }`}
          aria-label={`Edit ${editing?.name}`}
        >
          <Pencil className="h-3 w-3" />
          Edit
        </button>
      ) : (
        <button
          type="button"
          onClick={openEditor}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-white transition-colors ${
            isSafe ? 'bg-[#16a34a] hover:bg-[#15803d]' : 'bg-red-600 hover:bg-red-700'
          }`}
        >
          {isSafe ? <Plus className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
          {isSafe ? 'Add safe spot' : 'Add hazard'}
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-[#052e16]/50 backdrop-blur-sm"
            onClick={() => !busy && setOpen(false)}
            aria-hidden="true"
          />
          <div
            className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#bbf7d0] bg-white p-6 shadow-2xl space-y-4"
            role="dialog"
            aria-modal="true"
            aria-label={`${isEditing ? 'Edit' : 'Add'} ${isSafe ? 'safe spot' : 'hazard area'}`}
          >
            <div>
              <h2 className="font-display text-xl font-black text-[#0c1f13]">
                {isEditing ? 'Edit' : 'Add'} {isSafe ? 'safe spot' : 'hazard area'}
              </h2>
              <p className="mt-1 text-xs text-[#4b7a5e]">
                {isSafe
                  ? 'Click or drag on the map to set the pin, then save. Students see this spot on the Safe Map.'
                  : 'Click or drag on the map to flag the area, then save. Students see it as a red hazard pin.'}
              </p>
            </div>

            <MapPinPicker
              pinX={pinX}
              pinY={pinY}
              onChange={(x, y) => {
                setPinX(x);
                setPinY(y);
              }}
              tone={isSafe ? 'safe' : 'hazard'}
              label={isSafe ? 'Safe spot pin' : 'Hazard pin'}
            />
            <p className="-mt-2 text-[11px] text-[#4b7a5e]">
              Drag the pin or tap anywhere on the map to reposition it.
            </p>
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#4b7a5e]">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              Descriptions are based on the meetup window: {SAFE_SPOT_HOURS}.
            </p>

            <Field label={isSafe ? 'Place name' : 'Area name'}>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={inputClass}
                autoFocus
              />
            </Field>

            {isSafe ? (
              <>
                <Field label="Note">
                  <textarea
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    rows={3}
                    className={inputClass}
                    placeholder="Describe why this is a safe place to meet during Tue–Fri, 7:00 AM – 6:00 PM."
                  />
                </Field>
                <div className="flex items-center gap-2 rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] px-3 py-2 text-xs text-[#4b7a5e]">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-[#15803d]" />
                  <span>
                    <strong className="font-semibold text-[#0c1f13]">Meetup window:</strong>{' '}
                    {SAFE_SPOT_HOURS}
                  </span>
                </div>
              </>
            ) : (
              <>
                <Field label="Why is it a hazard?">
                  <textarea
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    rows={3}
                    className={inputClass}
                    placeholder="Explain the risk during Tue–Fri, 7:00 AM – 6:00 PM."
                  />
                </Field>
                <Field label="Safety tip (optional)">
                  <textarea
                    value={tip}
                    onChange={(event) => setTip(event.target.value)}
                    rows={2}
                    className={inputClass}
                    placeholder="e.g. Avoid alone at night; use the lit main route."
                  />
                </Field>
              </>
            )}

            <label className="flex items-center gap-2 text-sm text-[#4b7a5e]">
              <input
                type="checkbox"
                checked={active}
                onChange={(event) => setActive(event.target.checked)}
                className={`h-4 w-4 ${isSafe ? 'accent-[#16a34a]' : 'accent-red-600'}`}
              />
              {isSafe ? 'Show on the Safe Map' : 'Show this hazard on the Safe Map'}
            </label>

            {error && (
              <p className="flex items-center gap-1.5 text-xs text-rose-600" role="alert">
                <AlertCircle className="h-3.5 w-3.5" />
                {error}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#bbf7d0]/60 pt-3">
              <button
                type="button"
                onClick={() => {
                  setPinX(fallbackPin.x);
                  setPinY(fallbackPin.y);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#bbf7d0] px-3 py-2 text-sm font-semibold text-[#4b7a5e] hover:bg-[#f7fdf9]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset pin
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  disabled={busy}
                  className="rounded-xl border border-[#bbf7d0] px-4 py-2 text-sm font-semibold text-[#4b7a5e] hover:bg-[#f7fdf9] disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={save}
                  disabled={busy}
                  className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 ${
                    isSafe ? 'bg-[#16a34a] hover:bg-[#15803d]' : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isEditing ? 'Save changes' : isSafe ? 'Create safe spot' : 'Create hazard'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const inputClass =
  'w-full rounded-xl border border-[#bbf7d0] bg-[#f9fdfa] px-3 py-2 text-sm text-[#0c1f13] focus:border-[#16a34a] focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#4b7a5e]">
        {label}
      </span>
      {children}
    </label>
  );
}
