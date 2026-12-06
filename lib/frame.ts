"use client";

import { createContext, useContext } from "react";

export const FRAME_SIZES = {
  "1366x768": { width: 1366, height: 768 },
  "1920x1080": { width: 1920, height: 1080 },
} as const;

export type FrameSizeKey = keyof typeof FRAME_SIZES;

export type FrameState = {
  sizeKey: FrameSizeKey;
  setSizeKey: (key: FrameSizeKey) => void;
  scale: number;
  /** 枠を使わず、ウィンドウいっぱいに描いている（結果の振り返り画面） */
  fill: boolean;
  isFullscreen: boolean;
  toggleFullscreen: () => void;
  /** Dialog や Select のポータルの描画先（枠の中に置き、枠と一緒に縮小させる） */
  portalContainer: HTMLElement | null;
};

export const FrameContext = createContext<FrameState | null>(null);

export function useFrame(): FrameState {
  const value = useContext(FrameContext);
  if (!value) throw new Error("useFrame は FixedFrame の中で使う");
  return value;
}

/** ポータルの描画先。FixedFrame の外では undefined（body に描く） */
export function useFramePortalContainer(): HTMLElement | undefined {
  return useContext(FrameContext)?.portalContainer ?? undefined;
}
