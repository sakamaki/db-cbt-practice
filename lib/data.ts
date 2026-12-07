import type { AnswerSheet, Catalog, ExamResult, ResultSummary } from "./types";

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`${url} を読み込めない（${res.status}）`);
  return (await res.json()) as T;
}

export const fileUrl = (path: string) => `/files/${path}`;

export const fetchCatalog = () => getJson<Catalog>(fileUrl("data/catalog.json"));

/** 解答欄の定義。まだ作っていない試験は null */
export async function fetchAnswerSheet(examId: string): Promise<AnswerSheet | null> {
  const res = await fetch(fileUrl(`data/answer-sheets/${examId}.json`), { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`解答欄の定義を読み込めない（${res.status}）`);
  return (await res.json()) as AnswerSheet;
}

/** 解答欄の定義（確定版）がある試験のID */
export const fetchAnswerSheetIds = () => getJson<string[]>("/api/answer-sheets");

export const fetchResults = () => getJson<ResultSummary[]>("/api/results");

export const fetchResult = (name: string) =>
  getJson<ExamResult>(`/api/results/${encodeURIComponent(name)}`);

/** 結果を削除する（サーバー側では results/deleted/ へ移す） */
export async function deleteResult(name: string): Promise<void> {
  const res = await fetch(`/api/results/${encodeURIComponent(name)}`, { method: "DELETE" });
  if (!res.ok) throw new Error(`結果を削除できない（${res.status}）`);
}

export async function saveResult(result: ExamResult): Promise<string> {
  const res = await fetch("/api/results", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(result),
  });
  if (!res.ok) throw new Error(`結果を保存できない（${res.status}）`);
  const { name } = (await res.json()) as { name: string };
  return name;
}
