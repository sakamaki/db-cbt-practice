"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FRAME_SIZES,
  FrameContext,
  type FrameSizeKey,
  type FrameState,
} from "@/lib/frame";

const STORAGE_KEY = "frameSize";

/**
 * アプリ全体を固定サイズ（既定 1366×768）の枠に描画する。
 * ウィンドウが小さいときは transform: scale() で枠ごと縮小し、大きいときは枠の外を余白にする。
 * 結果の振り返り画面（/results/<名前>）は本番の画面に似せる必要がないので、枠を使わずウィンドウいっぱいに描く。
 */
export function FixedFrame({ children }: { children: React.ReactNode }) {
  const [sizeKey, setSizeKeyState] = useState<FrameSizeKey>("1366x768");
  const [viewport, setViewport] = useState<{ w: number; h: number } | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(null);
  const fill = /^\/results\/[^/]+/.test(usePathname() ?? "");

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && saved in FRAME_SIZES) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage はマウント後にしか読めない
      setSizeKeyState(saved as FrameSizeKey);
    }
    const onResize = () =>
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    const onFullscreen = () => setIsFullscreen(!!document.fullscreenElement);
    onResize();
    window.addEventListener("resize", onResize);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => {
      window.removeEventListener("resize", onResize);
      document.removeEventListener("fullscreenchange", onFullscreen);
    };
  }, []);

  const setSizeKey = useCallback((key: FrameSizeKey) => {
    setSizeKeyState(key);
    localStorage.setItem(STORAGE_KEY, key);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen();
    }
  }, []);

  const frame = FRAME_SIZES[sizeKey];
  const width = fill && viewport ? viewport.w : frame.width;
  const height = fill && viewport ? viewport.h : frame.height;
  const scale =
    viewport && !fill
      ? Math.min(1, viewport.w / width, viewport.h / height)
      : 1;

  const state = useMemo<FrameState>(
    () => ({
      sizeKey,
      setSizeKey,
      scale,
      fill,
      isFullscreen,
      toggleFullscreen,
      portalContainer,
    }),
    [sizeKey, setSizeKey, scale, fill, isFullscreen, toggleFullscreen, portalContainer],
  );

  return (
    <FrameContext.Provider value={state}>
      <div className="fixed inset-0 overflow-hidden bg-neutral-500">
        <div
          className="absolute left-1/2 top-1/2 overflow-hidden bg-background shadow-lg"
          style={{
            width,
            height,
            transform: `translate(-50%, -50%) scale(${scale})`,
            visibility: viewport ? "visible" : "hidden",
          }}
        >
          {children}
          {/* transform のある要素の中では position: fixed もこの枠が基準になる */}
          <div ref={setPortalContainer} />
        </div>
      </div>
    </FrameContext.Provider>
  );
}
