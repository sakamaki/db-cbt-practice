"use client";

import { useRef, useState } from "react";
import {
  type Annotations,
  LINE_KINDS,
  type LineKind,
  MARKER_COLORS,
  type RelationLine,
  type Tool,
  newId,
} from "@/lib/annotations";

const LINE_COLOR = "#1d4ed8";
const MIN_MARKER = 0.004;
const MIN_LINE_PX = 12;

type Props = {
  page: number;
  width: number;
  height: number;
  annotations: Annotations;
  /** 省略すると読み取り専用（結果の振り返り） */
  onChange?: (next: Annotations) => void;
  tool?: Tool;
  selectedLineId?: string | null;
  onSelectLine?: (id: string | null) => void;
};

type Draft =
  | { kind: "marker"; x0: number; y0: number; x1: number; y1: number }
  | { kind: "line"; x0: number; y0: number; x1: number; y1: number };

/** 1ページ分の重ね描きの層 */
export function AnnotationLayer({
  page,
  width,
  height,
  annotations,
  onChange,
  tool = { mode: "normal" },
  selectedLineId,
  onSelectLine,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const editable = !!onChange;
  const drawing = editable && (tool.mode === "marker" || tool.mode === "line");

  const markers = annotations.markers.filter((m) => m.page === page);
  const lines = annotations.lines.filter((l) => l.page === page);

  // 枠が transform: scale() で縮小されていても正しく取れるよう、画面上の矩形との比で求める
  const toRelative = (e: React.PointerEvent) => {
    const rect = ref.current!.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (!drawing || e.button !== 0) return;
    e.preventDefault();
    (e.target as Element).setPointerCapture(e.pointerId);
    const p = toRelative(e);
    setDraft({ kind: tool.mode === "marker" ? "marker" : "line", x0: p.x, y0: p.y, x1: p.x, y1: p.y });
    onSelectLine?.(null);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!draft) return;
    const p = toRelative(e);
    setDraft({ ...draft, x1: p.x, y1: p.y });
  };

  const onPointerUp = () => {
    if (!draft || !onChange) return;
    setDraft(null);
    if (draft.kind === "marker" && tool.mode === "marker") {
      const x = Math.min(draft.x0, draft.x1);
      const y = Math.min(draft.y0, draft.y1);
      const w = Math.abs(draft.x1 - draft.x0);
      const h = Math.abs(draft.y1 - draft.y0);
      if (w < MIN_MARKER || h < MIN_MARKER) return;
      onChange({
        ...annotations,
        markers: [...annotations.markers, { id: newId(), page, x, y, w, h, color: tool.color }],
      });
    } else if (draft.kind === "line" && tool.mode === "line") {
      const len = Math.hypot((draft.x1 - draft.x0) * width, (draft.y1 - draft.y0) * height);
      if (len < MIN_LINE_PX) return;
      const line: RelationLine = {
        id: newId(),
        page,
        x1: draft.x0,
        y1: draft.y0,
        x2: draft.x1,
        y2: draft.y1,
        kind: tool.kind,
      };
      onChange({ ...annotations, lines: [...annotations.lines, line] });
      onSelectLine?.(line.id);
    }
  };

  const eraseMarker = (id: string) =>
    onChange?.({ ...annotations, markers: annotations.markers.filter((m) => m.id !== id) });
  const eraseLine = (id: string) =>
    onChange?.({ ...annotations, lines: annotations.lines.filter((l) => l.id !== id) });

  const erasing = editable && tool.mode === "eraser";
  const linesClickable = editable && (tool.mode === "normal" || tool.mode === "line" || erasing);

  return (
    <div
      ref={ref}
      className="absolute inset-0"
      style={{
        pointerEvents: drawing ? "auto" : "none",
        cursor: drawing ? "crosshair" : undefined,
        touchAction: drawing ? "none" : undefined,
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => setDraft(null)}
    >
      {markers.map((m) => (
        <div
          key={m.id}
          className="absolute"
          title={erasing ? "クリックで消す" : undefined}
          onClick={erasing ? () => eraseMarker(m.id) : undefined}
          style={{
            left: `${m.x * 100}%`,
            top: `${m.y * 100}%`,
            width: `${m.w * 100}%`,
            height: `${m.h * 100}%`,
            background: MARKER_COLORS[m.color].fill,
            mixBlendMode: "multiply",
            pointerEvents: erasing ? "auto" : "none",
            cursor: erasing ? "pointer" : undefined,
          }}
        />
      ))}
      {draft?.kind === "marker" && tool.mode === "marker" && (
        <div
          className="absolute"
          style={{
            left: `${Math.min(draft.x0, draft.x1) * 100}%`,
            top: `${Math.min(draft.y0, draft.y1) * 100}%`,
            width: `${Math.abs(draft.x1 - draft.x0) * 100}%`,
            height: `${Math.abs(draft.y1 - draft.y0) * 100}%`,
            background: MARKER_COLORS[tool.color].fill,
            mixBlendMode: "multiply",
          }}
        />
      )}
      <svg className="absolute inset-0 overflow-visible" width={width} height={height}>
        {lines.map((l) => (
          <LineShape
            key={l.id}
            line={l}
            width={width}
            height={height}
            selected={l.id === selectedLineId}
            clickable={linesClickable}
            onClick={() => (erasing ? eraseLine(l.id) : onSelectLine?.(l.id))}
          />
        ))}
        {draft?.kind === "line" && tool.mode === "line" && (
          <LineShape
            line={{ id: "draft", page, x1: draft.x0, y1: draft.y0, x2: draft.x1, y2: draft.y1, kind: tool.kind }}
            width={width}
            height={height}
            selected={false}
            clickable={false}
          />
        )}
      </svg>
    </div>
  );
}

function LineShape({
  line,
  width,
  height,
  selected,
  clickable,
  onClick,
}: {
  line: RelationLine;
  width: number;
  height: number;
  selected: boolean;
  clickable: boolean;
  onClick?: () => void;
}) {
  const x1 = line.x1 * width;
  const y1 = line.y1 * height;
  const x2 = line.x2 * width;
  const y2 = line.y2 * height;
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const color = selected ? "#dc2626" : LINE_COLOR;
  const size = Math.max(9, Math.min(16, width / 70));

  // 端の形：1対多は矢印、スーパータイプ／サブタイプは白抜きの三角
  const head = (() => {
    if (line.kind === "one-to-one") return null;
    const back = (len: number, spread: number) => [
      x2 - len * Math.cos(angle) + spread * Math.sin(angle),
      y2 - len * Math.sin(angle) - spread * Math.cos(angle),
      x2 - len * Math.cos(angle) - spread * Math.sin(angle),
      y2 - len * Math.sin(angle) + spread * Math.cos(angle),
    ];
    if (line.kind === "one-to-many") {
      const [ax, ay, bx, by] = back(size, size * 0.5);
      return <polyline points={`${ax},${ay} ${x2},${y2} ${bx},${by}`} fill="none" stroke={color} strokeWidth={2} />;
    }
    const [ax, ay, bx, by] = back(size * 1.2, size * 0.7);
    return <polygon points={`${ax},${ay} ${x2},${y2} ${bx},${by}`} fill="white" stroke={color} strokeWidth={2} />;
  })();

  // 三角の場合、線は三角の底辺までにする
  const shorten = line.kind === "supertype" ? size * 1.2 : 0;
  const ex = x2 - shorten * Math.cos(angle);
  const ey = y2 - shorten * Math.sin(angle);

  return (
    <g
      onClick={clickable ? onClick : undefined}
      style={{ pointerEvents: clickable ? "auto" : "none", cursor: clickable ? "pointer" : undefined }}
    >
      <title>{LINE_KINDS[line.kind].label}</title>
      {/* クリックしやすいよう、太い透明の線を下に敷く */}
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={14} />
      <line x1={x1} y1={y1} x2={ex} y2={ey} stroke={color} strokeWidth={2} strokeLinecap="round" />
      {head}
    </g>
  );
}

/** 選んだ線の種類の変更・向きの反転・削除 */
export function LineEditBar({
  line,
  onChangeKind,
  onReverse,
  onDelete,
  onClose,
}: {
  line: RelationLine;
  onChangeKind: (kind: LineKind) => void;
  onReverse: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  return (
    <div className="flex items-center gap-1 whitespace-nowrap rounded border border-red-300 bg-white px-2 py-1 text-xs shadow">
      <span className="mr-1 text-neutral-600">選んだ線：</span>
      {(Object.keys(LINE_KINDS) as LineKind[]).map((k) => (
        <button
          key={k}
          type="button"
          aria-pressed={line.kind === k}
          onClick={() => onChangeKind(k)}
          className={`rounded border px-1.5 py-0.5 ${line.kind === k ? "border-blue-700 bg-blue-700 text-white" : "hover:bg-neutral-100"}`}
        >
          {k === "supertype" ? "スーパー／サブ" : LINE_KINDS[k].label}
        </button>
      ))}
      {line.kind !== "one-to-one" && (
        <button type="button" onClick={onReverse} className="rounded border px-1.5 py-0.5 hover:bg-neutral-100">
          向きを反転
        </button>
      )}
      <button type="button" onClick={onDelete} className="rounded border border-red-300 px-1.5 py-0.5 text-red-700 hover:bg-red-50">
        削除
      </button>
      <button type="button" onClick={onClose} className="px-1 text-neutral-500 hover:text-neutral-900" aria-label="選択を外す">
        ✕
      </button>
    </div>
  );
}
