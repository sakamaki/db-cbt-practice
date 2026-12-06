"use client";

import { X } from "lucide-react";
import { useRef } from "react";
import { FRAME_SIZES, useFrame } from "@/lib/frame";

export type WindowRect = { x: number; y: number; w: number; h: number };

type Props = {
  title: React.ReactNode;
  rect: WindowRect;
  onRectChange: (rect: WindowRect) => void;
  onClose: () => void;
  minWidth?: number;
  minHeight?: number;
  /** タイトルの右側に置くもの */
  actions?: React.ReactNode;
  children: React.ReactNode;
};

/** 枠の中で、タイトルをドラッグして動かし、右下をドラッグして大きさを変えられる窓 */
export function FloatingWindow({
  title,
  rect,
  onRectChange,
  onClose,
  minWidth = 240,
  minHeight = 160,
  actions,
  children,
}: Props) {
  const { scale, sizeKey } = useFrame();
  const frame = FRAME_SIZES[sizeKey];
  const drag = useRef<{ kind: "move" | "resize"; sx: number; sy: number; start: WindowRect } | null>(null);

  const begin = (kind: "move" | "resize", e: React.PointerEvent) => {
    if (e.button !== 0) return;
    if (kind === "move" && (e.target as HTMLElement).closest("button, input, select, textarea")) return;
    e.preventDefault();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    drag.current = { kind, sx: e.clientX, sy: e.clientY, start: rect };
  };

  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    // 画面上の移動量を、縮小前の枠の座標に直す
    const dx = (e.clientX - d.sx) / scale;
    const dy = (e.clientY - d.sy) / scale;
    if (d.kind === "move") {
      onRectChange({
        ...d.start,
        x: Math.min(frame.width - 80, Math.max(-d.start.w + 80, d.start.x + dx)),
        y: Math.min(frame.height - 32, Math.max(0, d.start.y + dy)),
      });
    } else {
      onRectChange({
        ...d.start,
        w: Math.min(frame.width, Math.max(minWidth, d.start.w + dx)),
        h: Math.min(frame.height, Math.max(minHeight, d.start.h + dy)),
      });
    }
  };

  const end = () => {
    drag.current = null;
  };

  return (
    <div
      className="absolute z-40 flex flex-col overflow-hidden rounded border border-slate-500 bg-white shadow-xl"
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
    >
      <div
        className="flex h-8 shrink-0 cursor-move select-none items-center gap-2 bg-slate-700 px-2 text-xs text-white"
        onPointerDown={(e) => begin("move", e)}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <div className="min-w-0 flex-1 truncate font-bold">{title}</div>
        {actions}
        <button type="button" onClick={onClose} className="rounded p-0.5 hover:bg-white/20" aria-label="閉じる">
          <X className="size-3.5" />
        </button>
      </div>
      <div className="relative min-h-0 flex-1">{children}</div>
      <div
        className="absolute bottom-0 right-0 size-4 cursor-se-resize"
        style={{ background: "linear-gradient(135deg, transparent 50%, #64748b 50%)" }}
        onPointerDown={(e) => begin("resize", e)}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        aria-hidden
      />
    </div>
  );
}
