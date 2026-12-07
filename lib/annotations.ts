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
 * 道具の帯・選んだ線の帯で選べる線の種類。
 * スーパータイプ／サブタイプは三角のマークと端なしの線で描くので選ばせない（2026-12-07）。
 * 以前に描いた supertype の線は、そのまま表示する。
 */
export const SELECTABLE_LINE_KINDS: LineKind[] = ["one-to-one", "one-to-many"];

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

/** 三角の向き（頂点の向く方。スーパータイプの側） */
export type TriangleDir = "up" | "right" | "down" | "left";

/**
 * 三角のマーク（スーパータイプ／サブタイプの分かれ目）。(x, y) は三角の中心。
 * 線とは別に置き、頂点・底辺に線をつなぐ（2026-12-07 追加）。
 */
export type TriangleMark = { id: string; page: number; x: number; y: number; dir: TriangleDir };

/** triangles は 2026-12-07 追加。以前の途中経過・結果JSONにはない */
export type Annotations = { markers: Marker[]; lines: RelationLine[]; triangles?: TriangleMark[] };

export const EMPTY_ANNOTATIONS: Annotations = { markers: [], lines: [], triangles: [] };

/** 三角の大きさ。ページの幅に対する割合で決め、拡大率を変えても図との釣り合いが変わらないようにする */
const TRI_HEIGHT = 0.016;
const TRI_HALF_BASE = 0.0095;

export const NEXT_DIR: Record<TriangleDir, TriangleDir> = { up: "right", right: "down", down: "left", left: "up" };

/**
 * 三角の頂点・底辺の両端・底辺の中点（相対座標）。
 * 幅と高さの比（aspect = 表示の高さ ÷ 幅）で、縦方向の長さを相対座標に直す。
 */
export function triangleGeometry(t: TriangleMark, aspect: number) {
  const h = TRI_HEIGHT / 2;
  const b = TRI_HALF_BASE;
  // 頂点が上向きのときの、中心からのずれ（ページ幅を1とした長さ）
  const base = { apex: [0, -h], left: [-b, h], right: [b, h], mid: [0, h] } as const;
  const rot = ([dx, dy]: readonly [number, number]): [number, number] => {
    switch (t.dir) {
      case "up":
        return [dx, dy];
      case "right":
        return [-dy, dx];
      case "down":
        return [-dx, -dy];
      case "left":
        return [dy, -dx];
    }
  };
  const at = (v: readonly [number, number]): Point => {
    const [dx, dy] = rot(v);
    return { x: t.x + dx, y: t.y + dy / aspect };
  };
  return { apex: at(base.apex), left: at(base.left), right: at(base.right), mid: at(base.mid) };
}

export type Tool =
  | { mode: "normal" }
  | { mode: "marker"; color: MarkerColor }
  | { mode: "eraser" }
  | { mode: "line"; kind: LineKind }
  | { mode: "triangle" };

export function newId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

/**
 * 点 p を、近くにあるほかの線の上へ吸い寄せる（線の端をほかの線につなぐため）。
 * 距離は表示上のピクセルで測る（width・height はページの表示の大きさ）。
 * いちばん近い線の上の点が px 以内なら、その点を返す。なければ null。
 */
export function snapToLines(
  p: Point,
  lines: RelationLine[],
  width: number,
  height: number,
  px: number,
  triangles: TriangleMark[] = [],
): Point | null {
  // 三角の頂点と底辺の中点には、線の上より優先してつなぐ
  const aspect = height / width;
  let near: { d: number; q: Point } | null = null;
  for (const t of triangles) {
    const g = triangleGeometry(t, aspect);
    for (const q of [g.apex, g.mid]) {
      const d = Math.hypot((p.x - q.x) * width, (p.y - q.y) * height);
      if (d <= px && (!near || d < near.d)) near = { d, q };
    }
  }
  if (near) return near.q;

  const polylines = [
    ...lines.map(linePoints),
    ...triangles.map((t) => {
      const g = triangleGeometry(t, aspect);
      return [g.apex, g.left, g.right, g.apex];
    }),
  ];
  let best: { d: number; q: Point } | null = null;
  for (const pts of polylines) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      // ピクセルの座標で、線分の上のいちばん近い点を求める
      const ax = a.x * width, ay = a.y * height;
      const bx = b.x * width, by = b.y * height;
      const qx = p.x * width, qy = p.y * height;
      const dx = bx - ax, dy = by - ay;
      const len2 = dx * dx + dy * dy;
      const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((qx - ax) * dx + (qy - ay) * dy) / len2));
      const cx = ax + t * dx, cy = ay + t * dy;
      const d = Math.hypot(qx - cx, qy - cy);
      if (d <= px && (!best || d < best.d)) best = { d, q: { x: cx / width, y: cy / height } };
    }
  }
  return best?.q ?? null;
}
