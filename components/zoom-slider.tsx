"use client";

import { Slider } from "@/components/ui/slider";

export const ZOOM_MIN = 50;
export const ZOOM_MAX = 200;

export function ZoomSlider({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center gap-3 text-xs">
      <span className="shrink-0 whitespace-nowrap text-neutral-600">拡大・縮小</span>
      <Slider
        className="w-32"
        min={ZOOM_MIN}
        max={ZOOM_MAX}
        step={10}
        value={[value]}
        onValueChange={([v]) => onChange(v)}
        aria-label="拡大・縮小"
      />
      <span className="w-10 shrink-0 tabular-nums">{value}%</span>
    </div>
  );
}
