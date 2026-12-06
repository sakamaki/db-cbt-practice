"use client";

import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { loadPdfDocument } from "@/lib/pdf";

const PAGE_GAP = 12;
const PADDING = 12;

type PageSize = { width: number; height: number };

type Props = {
  url: string;
  /** 拡大率（%）。100%でページの幅を表示領域の幅に合わせる */
  zoom: number;
  /** 開始前など、内容を読めないようにぼかす */
  blurred?: boolean;
  onPageChange?: (page: number, pageCount: number) => void;
  /** ページの上に重ねる層（マーカーなど）。page は1始まり、大きさは表示上のピクセル */
  renderOverlay?: (page: number, size: { width: number; height: number }) => React.ReactNode;
  /** このページの先頭へ移る。同じページへもう一度移るときは seq を変える */
  jumpTo?: { page: number; seq: number } | null;
};

export function PdfViewer({ url, zoom, blurred, onPageChange, renderOverlay, jumpTo }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<{ url: string; doc: PDFDocumentProxy; sizes: PageSize[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const [renderWidth, setRenderWidth] = useState(0);

  // PDFの読み込みと、全ページの大きさの取得
  useEffect(() => {
    let cancelled = false;
    loadPdfDocument(url)
      .then(async (d) => {
        const sizes: PageSize[] = [];
        for (let i = 1; i <= d.numPages; i++) {
          const vp = (await d.getPage(i)).getViewport({ scale: 1 });
          sizes.push({ width: vp.width, height: vp.height });
        }
        if (!cancelled) {
          setDoc({ url, doc: d, sizes });
          setError(null);
        }
      })
      .catch((e) => {
        if (!cancelled) setError(String(e));
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  // 表示領域の幅を追う
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setContainerWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pageWidth = Math.max(100, Math.floor(((containerWidth - PADDING * 2) * zoom) / 100));

  // 描画はサイズが落ち着いてから（ドラッグ中に何度も描き直さない）
  useEffect(() => {
    const t = setTimeout(() => setRenderWidth(pageWidth), 150);
    return () => clearTimeout(t);
  }, [pageWidth]);

  // 拡大率や幅が変わっても、読んでいた位置を保つ
  const scrollRatio = useRef(0);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && el.scrollHeight > 0) el.scrollTop = scrollRatio.current * el.scrollHeight;
  }, [pageWidth]);

  const loaded = doc?.url === url ? doc : null;
  const sizes = loaded?.sizes ?? [];
  const heights = sizes.map((s) => Math.round((pageWidth * s.height) / s.width));

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    scrollRatio.current = el.scrollHeight > 0 ? el.scrollTop / el.scrollHeight : 0;
    if (!onPageChange || heights.length === 0) return;
    const center = el.scrollTop + el.clientHeight / 2;
    let y = PADDING;
    let page = heights.length;
    for (let i = 0; i < heights.length; i++) {
      y += heights[i] + PAGE_GAP;
      if (center < y) {
        page = i + 1;
        break;
      }
    }
    onPageChange(page, heights.length);
  };

  // 指定のページへ移る（読み込みが終わってから）
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !loaded || !jumpTo) return;
    const target = el.querySelector<HTMLElement>(`[data-page="${jumpTo.page}"]`);
    if (!target) return;
    // 枠を transform: scale() で縮めているので、画面上の距離を枠の中の距離に直す
    const box = el.getBoundingClientRect();
    const scale = el.offsetHeight > 0 ? box.height / el.offsetHeight : 1;
    el.scrollTop += (target.getBoundingClientRect().top - box.top) / scale - PADDING;
  }, [jumpTo, loaded]);

  useEffect(() => {
    if (loaded && onPageChange) onPageChange(1, loaded.sizes.length);
    // 読み込んだときに1回だけ知らせる
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  return (
    <div
      ref={scrollRef}
      onScroll={onScroll}
      className="h-full overflow-auto bg-neutral-200"
      style={{ padding: PADDING }}
    >
      {error && <p className="text-sm text-red-700">PDFを読み込めませんでした：{error}</p>}
      {!loaded && !error && <p className="text-sm text-neutral-600">読み込み中…</p>}
      {loaded && (
        <div
          className="mx-auto flex flex-col"
          style={{ width: pageWidth, gap: PAGE_GAP, filter: blurred ? "blur(8px)" : undefined }}
        >
          {sizes.map((_, i) => (
            <PdfPage
              key={i}
              doc={loaded.doc}
              pageIndex={i}
              width={pageWidth}
              height={heights[i]}
              renderWidth={renderWidth || pageWidth}
              root={scrollRef}
            >
              {renderOverlay?.(i + 1, { width: pageWidth, height: heights[i] })}
            </PdfPage>
          ))}
        </div>
      )}
    </div>
  );
}

function PdfPage({
  doc,
  pageIndex,
  width,
  height,
  renderWidth,
  root,
  children,
}: {
  doc: PDFDocumentProxy;
  pageIndex: number;
  width: number;
  height: number;
  renderWidth: number;
  root: React.RefObject<HTMLDivElement | null>;
  children?: React.ReactNode;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false);

  // 画面の近くにあるページだけを描画する
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), {
      root: root.current,
      rootMargin: "800px 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, [root]);

  useEffect(() => {
    if (!near) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    let task: RenderTask | null = null;
    let cancelled = false;
    (async () => {
      const page = await doc.getPage(pageIndex + 1);
      if (cancelled) return;
      const base = page.getViewport({ scale: 1 });
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const viewport = page.getViewport({ scale: (renderWidth / base.width) * dpr });
      // 描き終わるまで前の絵を残すため、別の canvas に描いてから写す
      const work = document.createElement("canvas");
      work.width = Math.floor(viewport.width);
      work.height = Math.floor(viewport.height);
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
  }, [near, doc, pageIndex, renderWidth]);

  return (
    <div
      ref={boxRef}
      className="relative shrink-0 bg-white shadow-sm"
      style={{ width, height }}
      data-page={pageIndex + 1}
    >
      {near && <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />}
      {children}
    </div>
  );
}
