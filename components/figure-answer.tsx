"use client";

import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { AnnotationToolbar } from "@/components/annotation-toolbar";
import { PdfFigure } from "@/components/pdf-figure";
import type { Tool } from "@/lib/annotations";
import type { FigureArea } from "@/lib/types";

const ZOOMS = [100, 125, 150, 200, 250];

type Props = {
  url: string;
  area: FigureArea;
  tool: Tool;
  onToolChange: (tool: Tool) => void;
  renderOverlay: (page: number, size: { width: number; height: number }) => React.ReactNode;
  /** この図で選んだ線の編集バー */
  editBar?: React.ReactNode;
  disabled?: boolean;
};

/** 解答欄に出す図。問題冊子から切り出した図に、問題冊子と同じ線を重ねて描ける */
export function FigureAnswer({ url, area, tool, onToolChange, renderOverlay, editBar, disabled }: Props) {
  const [zoom, setZoom] = useState(100);
  const i = ZOOMS.indexOf(zoom);
  return (
    <div className="rounded border bg-neutral-50 p-1.5">
      <div className="mb-1.5 flex items-center gap-2">
        <AnnotationToolbar tool={tool} onToolChange={onToolChange} disabled={disabled} linesOnly />
        <div className="ml-auto flex items-center gap-1 text-xs">
          <button
            type="button"
            className="rounded border bg-white p-0.5 hover:bg-neutral-100 disabled:opacity-40"
            disabled={i <= 0}
            onClick={() => setZoom(ZOOMS[i - 1])}
            title="図を縮小"
            aria-label="図を縮小"
          >
            <Minus className="size-3.5" />
          </button>
          <span className="w-10 text-center tabular-nums">{zoom}%</span>
          <button
            type="button"
            className="rounded border bg-white p-0.5 hover:bg-neutral-100 disabled:opacity-40"
            disabled={i >= ZOOMS.length - 1}
            onClick={() => setZoom(ZOOMS[i + 1])}
            title="図を拡大"
            aria-label="図を拡大"
          >
            <Plus className="size-3.5" />
          </button>
        </div>
      </div>
      <PdfFigure url={url} area={area} zoom={zoom} renderOverlay={renderOverlay} />
      {/* 図の下に出す（上に出すと、線を選ぶたびに図が下にずれるため） */}
      {editBar && <div className="mt-1.5">{editBar}</div>}
    </div>
  );
}
