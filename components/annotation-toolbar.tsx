"use client";

import { cn } from "cn";
import { Eraser, MousePointer2 } from "lucide-react";
import { LINE_KINDS, type LineKind, SELECTABLE_LINE_KINDS, MARKER_COLORS, type MarkerColor, type Tool } from "@/lib/annotations";

type Props = {
  tool: Tool;
  onToolChange: (tool: Tool) => void;
  /** 省略すると「クリア」を出さない */
  onClearMarkers?: () => void;
  disabled?: boolean;
  /** 解答欄の図に出すとき。マーカーを出さず、通常・消しゴム・線だけにする */
  linesOnly?: boolean;
};

/** 通常・マーカー（3色）・消しゴム・線（3種類）・三角・クリア */
export function AnnotationToolbar({ tool, onToolChange, onClearMarkers, disabled, linesOnly }: Props) {
  return (
    <div className={cn("flex items-center gap-1", disabled && "pointer-events-none opacity-40")}>
      <ToolButton active={tool.mode === "normal"} onClick={() => onToolChange({ mode: "normal" })} title="通常（スクロール・線の選択）">
        <MousePointer2 className="size-3.5" />
      </ToolButton>
      <Divider />
      {!linesOnly && (Object.keys(MARKER_COLORS) as MarkerColor[]).map((c) => (
        <ToolButton
          key={c}
          active={tool.mode === "marker" && tool.color === c}
          onClick={() => onToolChange({ mode: "marker", color: c })}
          title={`マーカー（${MARKER_COLORS[c].label}）`}
        >
          <span className="block size-3.5 rounded-sm border border-black/20" style={{ background: MARKER_COLORS[c].swatch }} />
        </ToolButton>
      ))}
      <ToolButton active={tool.mode === "eraser"} onClick={() => onToolChange({ mode: "eraser" })} title="消しゴム（マーカーや線をクリックで消す）">
        <Eraser className="size-3.5" />
      </ToolButton>
      {onClearMarkers && !linesOnly && (
      <button
        type="button"
        onClick={onClearMarkers}
        className="h-6 shrink-0 whitespace-nowrap rounded border px-1.5 text-[11px] hover:bg-neutral-100"
        title="マーカーをすべて消す"
      >
        クリア
      </button>
      )}
      <Divider />
      {SELECTABLE_LINE_KINDS.map((k) => (
        <ToolButton
          key={k}
          active={tool.mode === "line" && tool.kind === k}
          onClick={() => onToolChange({ mode: "line", kind: k })}
          title={`線：${LINE_KINDS[k].label}`}
        >
          <LineIcon kind={k} />
        </ToolButton>
      ))}
      <ToolButton
        active={tool.mode === "triangle"}
        onClick={() => onToolChange({ mode: "triangle" })}
        title="三角（スーパータイプ／サブタイプの分かれ目）：クリックで置く。通常モードでドラッグして動かし、ダブルクリックで向きを変える"
      >
        <svg width="14" height="12" viewBox="0 0 14 12" className="text-blue-800">
          <polygon points="7,1.5 12.5,10.5 1.5,10.5" fill="white" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      </ToolButton>
    </div>
  );
}

function ToolButton({
  active,
  onClick,
  title,
  children,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "flex size-6 items-center justify-center rounded border",
        active ? "border-blue-700 bg-blue-100 ring-1 ring-blue-700" : "border-transparent hover:bg-neutral-100",
      )}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <span className="mx-0.5 h-4 w-px bg-neutral-300" />;
}

function LineIcon({ kind }: { kind: LineKind }) {
  return (
    <svg width="16" height="12" viewBox="0 0 16 12" className="text-blue-800">
      <line x1="1" y1="6" x2="15" y2="6" stroke="currentColor" strokeWidth="1.5" />
      {kind === "one-to-many" && <polyline points="10,2 15,6 10,10" fill="none" stroke="currentColor" strokeWidth="1.5" />}
    </svg>
  );
}
