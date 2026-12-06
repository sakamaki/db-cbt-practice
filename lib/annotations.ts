// 問題冊子の上に重ねるマーカーとリレーションシップの線。
// 座標はページの幅・高さに対する相対値（0〜1）で持つので、拡大率を変えても位置がずれない。

export const MARKER_COLORS = {
  red: { label: "赤", fill: "rgba(239, 68, 68, 0.28)", swatch: "#ef4444" },
  blue: { label: "青", fill: "rgba(59, 130, 246, 0.25)", swatch: "#3b82f6" },
  yellow: { label: "黄", fill: "rgba(250, 204, 21, 0.38)", swatch: "#facc15" },
} as const;

export type MarkerColor = keyof typeof MARKER_COLORS;

export type Marker = {
  id: string;
  /** ページ番号（1始まり） */
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
  color: MarkerColor;
};

export const LINE_KINDS = {
  "one-to-one": { label: "1対1" },
  "one-to-many": { label: "1対多" },
  supertype: { label: "スーパータイプ／サブタイプ" },
} as const;

export type LineKind = keyof typeof LINE_KINDS;

/**
 * リレーションシップの線。
 * 1対多は (x2, y2) の側が「多」（矢印の先）。
 * スーパータイプ／サブタイプは (x2, y2) の側がスーパータイプ（三角の先）。
 */
export type RelationLine = {
  id: string;
  page: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: LineKind;
};

export type Annotations = { markers: Marker[]; lines: RelationLine[] };

export const EMPTY_ANNOTATIONS: Annotations = { markers: [], lines: [] };

export type Tool =
  | { mode: "normal" }
  | { mode: "marker"; color: MarkerColor }
  | { mode: "eraser" }
  | { mode: "line"; kind: LineKind };

export function newId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}
