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

export type Point = { x: number; y: number };

/**
 * リレーションシップの線。
 * 1対多は (x2, y2) の側が「多」（矢印の先）。
 * スーパータイプ／サブタイプは (x2, y2) の側がスーパータイプ（三角の先）。
 * points は途中で折り曲げる点（始点側から順に）。ないときは直線。
 */
export type RelationLine = {
  id: string;
  page: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: LineKind;
  points?: Point[];
};

/** 始点・折り曲げ点・終点を順に並べたもの */
/** 図の範囲（ページと相対座標の矩形）に、点が一つでも入っている線 */
export function linesInArea(
  lines: RelationLine[],
  area: { page: number; x: number; y: number; w: number; h: number },
): RelationLine[] {
  const inside = (p: Point) => p.x >= area.x && p.x <= area.x + area.w && p.y >= area.y && p.y <= area.y + area.h;
  return lines.filter((l) => l.page === area.page && linePoints(l).some(inside));
}

export function linePoints(l: RelationLine): Point[] {
  return [{ x: l.x1, y: l.y1 }, ...(l.points ?? []), { x: l.x2, y: l.y2 }];
}

/** 並べた点から線を作り直す（先頭が始点、末尾が終点） */
export function withPoints(l: RelationLine, pts: Point[]): RelationLine {
  const first = pts[0];
  const last = pts[pts.length - 1];
  const mid = pts.slice(1, -1);
  return { ...l, x1: first.x, y1: first.y, x2: last.x, y2: last.y, points: mid.length ? mid : undefined };
}

/** 向きを反転する（折り曲げ点の順も逆にする） */
export function reverseLine(l: RelationLine): RelationLine {
  return withPoints(l, linePoints(l).reverse());
}

/** 角が一つで、その角が直角（L字）になっているか */
function isLShape(l: RelationLine): boolean {
  const p = l.points ?? [];
  if (p.length !== 1) return false;
  return (p[0].x === l.x2 && p[0].y === l.y1) || (p[0].x === l.x1 && p[0].y === l.y2);
}

/** 「直角」ボタンが何をするか（ボタンの表示に使う） */
export function elbowAction(l: RelationLine): "bend" | "flip" | "align" {
  if (!l.points?.length) return "bend";
  return isLShape(l) ? "flip" : "align";
}

/**
 * 折り曲げ点を動かして、各区間を水平か垂直にそろえる。端点は動かさない。
 * 区間の向きは水平・垂直を交互にし、最初の区間を水平にする場合と垂直にする場合のうち、
 * 点の動きが小さい方を選ぶ（描いた形をなるべく崩さない）。
 */
function alignOrthogonal(l: RelationLine): RelationLine {
  const src = linePoints(l);
  const build = (firstHorizontal: boolean) => {
    const pts = src.map((p) => ({ ...p }));
    const last = pts.length - 1;
    for (let k = 1; k < last; k++) {
      const horizontal = (k - 1) % 2 === 0 ? firstHorizontal : !firstHorizontal;
      // 前の区間の向きで、前の点から一方の座標を受け継ぐ
      if (horizontal) pts[k].y = pts[k - 1].y;
      else pts[k].x = pts[k - 1].x;
    }
    // 最後の区間は終点に合わせる（もう一方の座標は前の区間で決まっている）
    const lastHorizontal = (last - 1) % 2 === 0 ? firstHorizontal : !firstHorizontal;
    if (last >= 2) {
      if (lastHorizontal) pts[last - 1].y = pts[last].y;
      else pts[last - 1].x = pts[last].x;
    }
    const cost = pts.reduce((sum, p, i) => sum + Math.abs(p.x - src[i].x) + Math.abs(p.y - src[i].y), 0);
    return { pts, cost };
  };
  const h = build(true);
  const v = build(false);
  return withPoints(l, (h.cost <= v.cost ? h : v).pts);
}

/**
 * 直角にする。
 * - 直線：角を一つ入れて L字にする。
 * - L字：角を反対側に替える。
 * - それ以外の折れ線：折り曲げ点を残したまま、各区間を水平・垂直にそろえる。
 */
export function toElbow(l: RelationLine): RelationLine {
  const action = elbowAction(l);
  if (action === "align") return alignOrthogonal(l);
  const cornerA = { x: l.x2, y: l.y1 };
  const cornerB = { x: l.x1, y: l.y2 };
  const p = l.points ?? [];
  const isA = p.length === 1 && p[0].x === cornerA.x && p[0].y === cornerA.y;
  return { ...l, points: [isA ? cornerB : cornerA] };
}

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
