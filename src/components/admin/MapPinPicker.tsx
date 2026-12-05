'use client';

import { useRef } from 'react';
import { AlertTriangle, MapPin } from 'lucide-react';
import { CAMPUS_MAP_IMAGE } from '@/lib/safe-spots';

type MapPinPickerProps = {
  pinX: number;
  pinY: number;
  onChange: (pinX: number, pinY: number) => void;
  tone?: 'safe' | 'hazard';
  label: string;
};

export default function MapPinPicker({
  pinX,
  pinY,
  onChange,
  tone = 'safe',
  label,
}: MapPinPickerProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  function updatePin(event: React.PointerEvent<HTMLDivElement>) {
    const rect = mapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    const clamp = (value: number) => Math.round(Math.min(100, Math.max(0, value)) * 10) / 10;
    onChange(clamp(x), clamp(y));
  }

  function startDrag(event: React.PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture?.(event.pointerId);
    draggingRef.current = true;
    updatePin(event);
  }

  function moveDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    updatePin(event);
  }

  function stopDrag() {
    draggingRef.current = false;
  }

  const isHazard = tone === 'hazard';

  return (
    <div
      ref={mapRef}
      onPointerDown={startDrag}
      onPointerMove={moveDrag}
      onPointerUp={stopDrag}
      onPointerCancel={stopDrag}
      className="relative aspect-square w-full touch-none overflow-hidden rounded-xl border border-[#bbf7d0] bg-[#e8f4ec] cursor-crosshair select-none"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={CAMPUS_MAP_IMAGE}
        alt="TAU campus master plan"
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full object-contain"
      />
      <span
        className={`pointer-events-none absolute z-10 grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white text-white shadow-lg ${
          isHazard ? 'bg-red-600' : 'bg-[#15803d]'
        }`}
        style={{ left: `${pinX}%`, top: `${pinY}%` }}
        title={label}
      >
        {isHazard ? <AlertTriangle className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}
      </span>
    </div>
  );
}
