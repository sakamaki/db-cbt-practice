"use client";

import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { useEffect, useRef, useState } from "react";
import { loadPdfDocument } from "@/lib/pdf";
import type { FigureArea } from "@/lib/types";

type Props = {
  url: string;
  area: FigureArea;
  /** 拡大率（%）。100%で図の幅を表示領域の幅に合わせる */
  zoom: number;
  /** ページ全体の大きさで重ねる層（問題冊子と同じ AnnotationLayer）。図の範囲だけが見える */
  renderOverlay?: (page: number, size: { width: number; height: number }) => React.ReactNode;
};

/**
 * 問題冊子の1ページから、図の範囲だけを切り出して表示する。
 * 重ねる層はページ全体の大きさで置き、図の範囲の外ははみ出させて隠す。
 * そのため、ここで描いた線は問題冊子のページにもそのまま出る。
 */
export function PdfFigure({ url, area, zoom, renderOverlay }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState<{ url: string; doc: PDFDocumentProxy; ratio: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [boxWidth, setBoxWidth] = useState(0);
  const [renderWidth, setRenderWidth] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadPdfDocument(url)
      .then(async (doc) => {
        const vp = (await doc.getPage(area.page)).getViewport({ scale: 1 });
        if (!cancelled) setLoaded({ url, doc, ratio: vp.height / vp.width });
      })
      .catch((e) => {
        if (!cancelled) setError(String(e));
      });
    return () => {
      cancelled = true;
    };
  }, [url, area.page]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBoxWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ページ全体を表示するときの幅。図の幅が表示領域の幅（×拡大率）になるようにする
  const pageWidth = Math.max(100, Math.floor((boxWidth * zoom) / 100 / area.w));
  const pageHeight = loaded ? Math.round(pageWidth * loaded.ratio) : 0;
  const width = Math.round(pageWidth * area.w);
  const height = Math.round(pageHeight * area.h);

  // 描画はサイズが落ち着いてから
  useEffect(() => {
    const t = setTimeout(() => setRenderWidth(pageWidth), 150);
    return () => clearTimeout(t);
  }, [pageWidth]);

  useEffect(() => {
    const doc = loaded?.doc;
    const canvas = canvasRef.current;
    if (!doc || !canvas || !renderWidth) return;
    let cancelled = false;
    let task: RenderTask | null = null;
    (async () => {
      const page = await doc.getPage(area.page);
      if (cancelled) return;
      const base = page.getViewport({ scale: 1 });
      const dpr = window.devicePixelRatio || 1;
      const scale = (renderWidth / base.width) * dpr;
      const full = page.getViewport({ scale });
      // 図の範囲だけをキャンバスに描く（左上をずらして描画する）
      const viewport = page.getViewport({
        scale,
        offsetX: -area.x * full.width,
        offsetY: -area.y * full.height,
      });
      const work = document.createElement("canvas");
      work.width = Math.ceil(area.w * full.width);
      work.height = Math.ceil(area.h * full.height);
      task = page.render({ canvas: work, viewport });
      try {
        await task.promise;
      } catch {
        return; // 取り消し
      }
      if (cancelled) return;
      canvas.width = work.width;
      canvas.height = work.height;
      canvas.getContext("2d")?.drawImage(work, 0, 0);
    })();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [loaded, area, renderWidth]);

  return (
    <div ref={boxRef} className="w-full overflow-x-auto">
      {error && <p className="text-sm text-red-700">図を読み込めませんでした：{error}</p>}
      {!loaded && !error && <p className="text-sm text-neutral-600">図を読み込み中…</p>}
      {loaded && (
        <div className="relative overflow-hidden border bg-white" style={{ width, height }}>
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
          <div
            className="absolute"
            style={{ left: -area.x * pageWidth, top: -area.y * pageHeight, width: pageWidth, height: pageHeight }}
          >
            {renderOverlay?.(area.page, { width: pageWidth, height: pageHeight })}
          </div>
        </div>
      )}
    </div>
  );
}
