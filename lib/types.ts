import type { Annotations } from "./annotations";

// カタログ（data/catalog.json）
export type CatalogQuestion = { no: number; theme: string | null };

export type CatalogExam = {
  id: string;
  year: number;
  era_label: string;
  exam: string;
  subject: "B-1" | "B-2";
  legacy_name: string;
  minutes: number;
  answer_count: number;
  files: { question: string; answer: string; comment: string };
  questions: CatalogQuestion[];
  question_count: number;
};

export type Catalog = { version: number; exams: CatalogExam[] };

// 解答欄の定義（data/answer-sheets/<試験ID>.json）
export type AnswerItemType = "text" | "textarea" | "choice" | "diagram";

/** 問題冊子の中の図の範囲。page は1始まり、x・y・w・h はページに対する相対値（0〜1） */
export type FigureArea = { page: number; x: number; y: number; w: number; h: number };

export type AnswerItem = {
  id: string;
  label: string;
  symbol?: string;
  type: AnswerItemType;
  options?: string[];
  hint?: string;
  figure?: string;
  /** diagram の欄に切り出して出す、図の範囲 */
  figureArea?: FigureArea;
  keyNotation?: boolean;
  note?: string;
};

export type AnswerSheetQuestion = {
  no: number;
  theme: string | null;
  items: AnswerItem[];
};

export type AnswerSheet = {
  examId: string;
  status: string;
  questions: AnswerSheetQuestion[];
};

// 演習中の解答
/** 主キー・外部キーの印。キーは `${行番号}:${属性名}` */
export type KeyMarks = Record<string, { pk: boolean; fk: boolean }>;

export type AnswerValue = { text: string; keys?: KeyMarks };

/** キーは answerKey(問番号, 欄ID) */
export type Answers = Record<string, AnswerValue>;

// 結果JSON（results/*.json）
export type ResultKeyAttribute = { name: string; pk: boolean; fk: boolean };
export type ResultKeyLine = { relation: string | null; attributes: ResultKeyAttribute[] };

export type ResultAnswer = {
  questionNo: number;
  itemId: string;
  label: string;
  type: AnswerItemType;
  text: string;
  charCount: number;
  /** keyNotation の欄だけ。行ごとの関係名と属性 */
  keys?: ResultKeyLine[];
};

export type ExamResult = {
  version: 1;
  examId: string;
  year: number;
  eraLabel: string;
  subject: CatalogExam["subject"];
  legacyName: string;
  selectedQuestions: number[];
  requiredCount: number;
  startedAt: string;
  finishedAt: string;
  timeLimitSeconds: number;
  elapsedSeconds: number;
  /** timeout は以前の結果だけ（2026-12-07 から時間切れでは終了しない） */
  finishedBy: "user" | "timeout";
  answers: ResultAnswer[];
  /** 問題冊子に付けたマーカーと、描いたリレーションシップの線（ステップ5で追加） */
  annotations?: Annotations;
  /** 後で見直すの印が付いた欄（`<大問番号>:<欄のid>`） */
  reviewKeys?: string[];
  /** メモ */
  memo?: string;
  /** 中断して再開した回数（ステップ6で追加） */
  resumeCount?: number;
};

/** 結果の一覧に出す要約 */
export type ResultSummary = {
  name: string;
  examId: string;
  eraLabel: string;
  subject: string;
  legacyName: string;
  selectedQuestions: number[];
  /** 解答する問題の数と制限時間。本番どおりか、1問だけの短い演習かを見分ける */
  requiredCount: number;
  timeLimitSeconds: number;
  finishedAt: string;
  elapsedSeconds: number;
};
