import type {
  AnswerItem,
  AnswerSheetQuestion,
  AnswerValue,
  Answers,
  KeyMarks,
  ResultAnswer,
  ResultKeyLine,
} from "./types";

export function answerKey(questionNo: number, itemId: string): string {
  return `${questionNo}:${itemId}`;
}

/** 字数。改行と空白も1字。サロゲートペアは1字と数える */
export function countChars(text: string): number {
  return Array.from(text.replace(/\r\n/g, "\n")).length;
}

const ATTR_SEPARATOR = /[，,、]/;

/**
 * 主キー・外部キーの下線を付ける欄の入力を、行ごとの関係名と属性に分ける。
 * 「受注（受注番号，顧客コード）」の形なら括弧の前を関係名、括弧の中を属性とする。
 * 括弧がなければ、行全体を「，」で区切って属性とする。
 */
export function parseKeyLines(text: string): { relation: string | null; attributes: string[] }[] {
  return text.split("\n").map((line) => {
    const m = line.match(/^\s*([^（(]*?)\s*[（(](.*?)[）)]?\s*$/);
    const relation = m ? m[1] || null : null;
    const body = m ? m[2] : line;
    const attributes = body
      .split(ATTR_SEPARATOR)
      .map((a) => a.trim())
      .filter((a) => a.length > 0);
    return { relation, attributes };
  });
}

export function keyMarkId(lineIndex: number, attribute: string): string {
  return `${lineIndex}:${attribute}`;
}

export function toKeyLines(value: AnswerValue): ResultKeyLine[] {
  const marks: KeyMarks = value.keys ?? {};
  return parseKeyLines(value.text)
    .map((line, i) => ({
      relation: line.relation,
      attributes: line.attributes.map((name) => ({
        name,
        pk: marks[keyMarkId(i, name)]?.pk ?? false,
        fk: marks[keyMarkId(i, name)]?.fk ?? false,
      })),
    }))
    .filter((line) => line.relation || line.attributes.length > 0);
}

export function isAnswered(item: AnswerItem, value: AnswerValue | undefined): boolean {
  if (item.type === "diagram") return false;
  return !!value && value.text.trim().length > 0;
}

export function buildResultAnswers(
  questions: AnswerSheetQuestion[],
  answers: Answers,
): ResultAnswer[] {
  return questions.flatMap((q) =>
    q.items.map((item) => {
      const value = answers[answerKey(q.no, item.id)] ?? { text: "" };
      const result: ResultAnswer = {
        questionNo: q.no,
        itemId: item.id,
        label: item.label,
        type: item.type,
        text: value.text,
        charCount: countChars(value.text),
      };
      if (item.keyNotation) result.keys = toKeyLines(value);
      return result;
    }),
  );
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** 残り時間。制限時間を過ぎたら「-」を付けて超過した時間を出す */
export function formatRemaining(seconds: number): string {
  return seconds < 0 ? `-${formatDuration(-seconds)}` : formatDuration(seconds);
}

/**
 * 解答する問題数に応じた制限時間（秒）。本番の時間配分（試験時間 ÷ 解答数）に合わせる。
 * 例：B-1 は90分で2問なので、1問だけなら45分。
 */
export function timeLimitFor(exam: { minutes: number; answer_count: number }, count: number): number {
  return Math.round((exam.minutes * 60 * count) / exam.answer_count);
}
