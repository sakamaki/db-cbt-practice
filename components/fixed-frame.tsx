"use client";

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
 */
export function FixedFrame({ children }: { children: React.ReactNode }) {
  const [sizeKey, setSizeKeyState] = useState<FrameSizeKey>("1366x768");
  const [viewport, setViewport] = useState<{ w: number; h: number } | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(null);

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

  const { width, height } = FRAME_SIZES[sizeKey];
  const scale = viewport
    ? Math.min(1, viewport.w / width, viewport.h / height)
    : 1;

  const state = useMemo<FrameState>(
    () => ({
      sizeKey,
      setSizeKey,
      scale,
      isFullscreen,
      toggleFullscreen,
      portalContainer,
    }),
    [sizeKey, setSizeKey, scale, isFullscreen, toggleFullscreen, portalContainer],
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
