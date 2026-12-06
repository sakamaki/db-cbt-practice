"use client";

import { useEffect, useRef, useState } from "react";
import {
  type Annotations,
  LINE_KINDS,
  type LineKind,
  MARKER_COLORS,
  type Point,
  type RelationLine,
  type Tool,
  elbowAction,
  linePoints,
  newId,
  withPoints,
} from "@/lib/annotations";

const LINE_COLOR = "#1d4ed8";
const MIN_MARKER = 0.004;
const MIN_LINE_PX = 12;
/** 折り曲げ点を動かすとき、隣の点と縦・横がこの距離（px）以内なら揃える */
const SNAP_PX = 6;

/** 選んだ線の点を動かしている最中の状態。index は linePoints() での位置 */
type PointDrag = { lineId: string; index: number };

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
  const [pointDrag, setPointDrag] = useState<PointDrag | null>(null);
  // ドラッグ中の window のイベントから最新の値を使うため、描画のたびに控えておく
  const latest = useRef({ annotations, onChange, width, height });
  useEffect(() => {
    latest.current = { annotations, onChange, width, height };
  });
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

  // 線の点（端点・折り曲げ点）のドラッグ。ハンドルが付け替わっても続くよう、window で受ける
  useEffect(() => {
    if (!pointDrag) return;
    const move = (e: PointerEvent) => {
      const { annotations: a, onChange: change, width: w, height: h } = latest.current;
      const rect = ref.current?.getBoundingClientRect();
      const line = a.lines.find((l) => l.id === pointDrag.lineId);
      if (!rect || !line || !change) return;
      let x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      let y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
      const pts = linePoints(line);
      // 隣の点と縦・横に揃えやすくする（直角の線を引きやすいように）
      for (const n of [pts[pointDrag.index - 1], pts[pointDrag.index + 1]]) {
        if (!n) continue;
        if (Math.abs(x - n.x) * w < SNAP_PX) x = n.x;
        if (Math.abs(y - n.y) * h < SNAP_PX) y = n.y;
      }
      pts[pointDrag.index] = { x, y };
      change({ ...a, lines: a.lines.map((l) => (l.id === line.id ? withPoints(l, pts) : l)) });
    };
    const up = () => setPointDrag(null);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [pointDrag]);

  /** 点のハンドルを押した。insertAfter があれば、その区間の中ほどに折り曲げ点を足してから動かす */
  const beginPointDrag = (e: React.PointerEvent, line: RelationLine, index: number, insert?: Point) => {
    if (e.button !== 0 || !onChange) return;
    e.preventDefault();
    e.stopPropagation();
    if (insert) {
      const pts = linePoints(line);
      pts.splice(index, 0, insert);
      onChange({ ...annotations, lines: annotations.lines.map((l) => (l.id === line.id ? withPoints(l, pts) : l)) });
    }
    setPointDrag({ lineId: line.id, index });
  };

  /** 折り曲げ点をダブルクリックで消す（端点は消さない） */
  const removeBend = (line: RelationLine, index: number) => {
    const pts = linePoints(line);
    if (index <= 0 || index >= pts.length - 1) return;
    pts.splice(index, 1);
    onChange?.({ ...annotations, lines: annotations.lines.map((l) => (l.id === line.id ? withPoints(l, pts) : l)) });
  };

  const eraseMarker = (id: string) =>
    onChange?.({ ...annotations, markers: annotations.markers.filter((m) => m.id !== id) });
  const eraseLine = (id: string) =>
    onChange?.({ ...annotations, lines: annotations.lines.filter((l) => l.id !== id) });

  const erasing = editable && tool.mode === "eraser";
  const linesClickable = editable && (tool.mode === "normal" || tool.mode === "line" || erasing);
  const handleLine = editable && !erasing ? lines.find((l) => l.id === selectedLineId) : undefined;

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
        {handleLine && (
          <LineHandles
            line={handleLine}
            width={width}
            height={height}
            onPointDown={(e, i) => beginPointDrag(e, handleLine, i)}
            onMidDown={(e, i, p) => beginPointDrag(e, handleLine, i, p)}
            onPointDoubleClick={(i) => removeBend(handleLine, i)}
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
  const pts = linePoints(line).map((p) => ({ x: p.x * width, y: p.y * height }));
  // 端の形は最後の区間の向きで描く
  const { x: x2, y: y2 } = pts[pts.length - 1];
  const { x: px, y: py } = pts[pts.length - 2];
  const angle = Math.atan2(y2 - py, x2 - px);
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
  const drawn = [...pts.slice(0, -1), { x: x2 - shorten * Math.cos(angle), y: y2 - shorten * Math.sin(angle) }];
  const all = pts.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <g
      onClick={clickable ? onClick : undefined}
      style={{ pointerEvents: clickable ? "auto" : "none", cursor: clickable ? "pointer" : undefined }}
    >
      <title>{LINE_KINDS[line.kind].label}</title>
      {/* クリックしやすいよう、太い透明の線を下に敷く */}
      <polyline points={all} fill="none" stroke="transparent" strokeWidth={14} />
      <polyline
        points={drawn.map((p) => `${p.x},${p.y}`).join(" ")}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {head}
    </g>
  );
}

/** 選んだ線の端点・折り曲げ点（丸）と、区間の中ほど（小さな四角。ドラッグで折り曲げ点を足す） */
function LineHandles({
  line,
  width,
  height,
  onPointDown,
  onMidDown,
  onPointDoubleClick,
}: {
  line: RelationLine;
  width: number;
  height: number;
  onPointDown: (e: React.PointerEvent, index: number) => void;
  onMidDown: (e: React.PointerEvent, index: number, p: Point) => void;
  onPointDoubleClick: (index: number) => void;
}) {
  const pts = linePoints(line);
  const last = pts.length - 1;
  return (
    <g style={{ pointerEvents: "auto" }}>
      {pts.slice(0, -1).map((p, i) => {
        const q = pts[i + 1];
        const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
        return (
          <rect
            key={`m${i}`}
            x={m.x * width - 4}
            y={m.y * height - 4}
            width={8}
            height={8}
            fill="white"
            stroke="#dc2626"
            strokeWidth={1.5}
            style={{ cursor: "move" }}
            onPointerDown={(e) => onMidDown(e, i + 1, m)}
          >
            <title>ドラッグして折り曲げる</title>
          </rect>
        );
      })}
      {pts.map((p, i) => (
        <circle
          key={`p${i}`}
          cx={p.x * width}
          cy={p.y * height}
          r={i === 0 || i === last ? 5 : 4.5}
          fill={i === 0 || i === last ? "white" : "#dc2626"}
          stroke="#dc2626"
          strokeWidth={1.5}
          style={{ cursor: "move" }}
          onPointerDown={(e) => onPointDown(e, i)}
          onDoubleClick={() => onPointDoubleClick(i)}
        >
          <title>{i === 0 || i === last ? "ドラッグして端を動かす" : "ドラッグして動かす（ダブルクリックで消す）"}</title>
        </circle>
      ))}
    </g>
  );
}

const ELBOW = {
  bend: { label: "直角に曲げる", title: "角を一つ入れて L字にする" },
  flip: { label: "角を反対側に", title: "L字の角を反対側に替える" },
  align: { label: "直角に揃える", title: "折り曲げ点を残したまま、各区間を水平・垂直に揃える" },
} as const;

/** 選んだ線の種類の変更・向きの反転・折り曲げ・削除 */
export function LineEditBar({
  line,
  onChangeKind,
  onReverse,
  onElbow,
  onStraighten,
  onDelete,
  onClose,
}: {
  line: RelationLine;
  onChangeKind: (kind: LineKind) => void;
  onReverse: () => void;
  onElbow: () => void;
  onStraighten: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1 whitespace-nowrap rounded border border-red-300 bg-white px-2 py-1 text-xs shadow">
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
      <button
        type="button"
        onClick={onElbow}
        title={ELBOW[elbowAction(line)].title}
        className="rounded border px-1.5 py-0.5 hover:bg-neutral-100"
      >
        {ELBOW[elbowAction(line)].label}
      </button>
      {line.points?.length ? (
        <button type="button" onClick={onStraighten} className="rounded border px-1.5 py-0.5 hover:bg-neutral-100">
          まっすぐにする
        </button>
      ) : null}
      <button type="button" onClick={onDelete} className="rounded border border-red-300 px-1.5 py-0.5 text-red-700 hover:bg-red-50">
        削除
      </button>
      <button type="button" onClick={onClose} className="px-1 text-neutral-500 hover:text-neutral-900" aria-label="選択を外す">
        ✕
      </button>
    </div>
  );
}
