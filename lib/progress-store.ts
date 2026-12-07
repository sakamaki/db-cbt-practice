"use client";

// 演習の途中経過をブラウザの IndexedDB に保存する（UC-12 中断と再開）。
// 1つの試験につき1件。終了して結果を保存できたら消す。

import type { Annotations } from "./annotations";
import type { Answers } from "./types";

export type ExamProgress = {
  version: 1;
  examId: string;
  /** 最初に開始した時刻（ISO 8601） */
  startedAt: string;
  /** 最後に保存した時刻（ISO 8601） */
  savedAt: string;
  /** これまでに使った時間（ミリ秒）。閉じている間は増えない */
  elapsedMs: number;
  /** 再開した回数 */
  resumeCount: number;
  /** 解答する問題の数。省略は本番どおり（カタログの解答数）。2026-12-07 追加 */
  requiredCount?: number;
  selected: number[];
  answers: Answers;
  annotations: Annotations;
  reviewKeys: string[];
  memo: string;
  currentKey: string | null;
};

const DB_NAME = "db-cbt-practice";
const STORE = "progress";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE, { keyPath: "examId" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = run(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export function loadProgress(examId: string): Promise<ExamProgress | null> {
  return withStore("readonly", (s) => s.get(examId)).then((v) => (v as ExamProgress | undefined) ?? null);
}

export function listProgress(): Promise<ExamProgress[]> {
  return withStore("readonly", (s) => s.getAll()).then((v) => v as ExamProgress[]);
}

export async function saveProgress(progress: ExamProgress): Promise<void> {
  await withStore("readwrite", (s) => s.put(progress));
}

export async function deleteProgress(examId: string): Promise<void> {
  await withStore("readwrite", (s) => s.delete(examId));
}
