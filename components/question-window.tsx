"use client";

import { useState } from "react";
import { FloatingWindow, type WindowRect } from "@/components/floating-window";
import { PdfViewer } from "@/components/pdf-viewer";
import { ZoomSlider } from "@/components/zoom-slider";

type Props = {
  url: string;
  rect: WindowRect;
  onRectChange: (rect: WindowRect) => void;
  onClose: () => void;
  renderOverlay: (page: number, size: { width: number; height: number }) => React.ReactNode;
};

/** 問題（別画面）。同じ問題冊子を、元の画面とは別の場所・拡大率で表示する。マーカーと線は元の画面と共有する */
export function QuestionWindow({ url, rect, onRectChange, onClose, renderOverlay }: Props) {
  const [zoom, setZoom] = useState(100);
  const [page, setPage] = useState<{ page: number; count: number } | null>(null);
  return (
    <FloatingWindow title="問題（別画面）" rect={rect} onRectChange={onRectChange} onClose={onClose} minWidth={360} minHeight={240}>
      <div className="flex h-full flex-col">
        <div className="flex h-8 shrink-0 items-center justify-between border-b px-2">
          <ZoomSlider value={zoom} onChange={setZoom} />
          <span className="text-xs tabular-nums text-neutral-600">
            {page ? `${page.count}ページ中 ${page.page}ページ目` : ""}
          </span>
        </div>
        <div className="min-h-0 flex-1">
          <PdfViewer url={url} zoom={zoom} onPageChange={(p, count) => setPage({ page: p, count })} renderOverlay={renderOverlay} />
        </div>
      </div>
    </FloatingWindow>
  );
}
