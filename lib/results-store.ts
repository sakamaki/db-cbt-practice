import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ExamResult, ResultSummary } from "./types";

// デプロイしないので、ビルド時のファイル追跡（トレース）の対象から外す。
export const RESULTS_DIR = path.join(/*turbopackIgnore: true*/ process.cwd(), "results");

const NAME_PATTERN = /^[A-Za-z0-9_-]+\.json$/;

export function isValidResultName(name: string): boolean {
  return NAME_PATTERN.test(name);
}

function pad(n: number, width = 2) {
  return String(n).padStart(width, "0");
}

/** 例：2025r07a_db_pm1_20261206-1030 （終了時刻、PCのローカル時刻） */
function baseName(result: ExamResult): string {
  const d = new Date(result.finishedAt);
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
  return `${result.examId}_${stamp}`;
}

export async function saveResultFile(result: ExamResult): Promise<string> {
  await mkdir(RESULTS_DIR, { recursive: true });
  const base = baseName(result);
  for (let i = 1; i < 100; i++) {
    const name = i === 1 ? `${base}.json` : `${base}-${i}.json`;
    try {
      // wx：同じ名前のファイルがあれば上書きせずに失敗させる
      await writeFile(path.join(RESULTS_DIR, name), JSON.stringify(result, null, 2) + "\n", {
        flag: "wx",
      });
      return name;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
    }
  }
  throw new Error("結果のファイル名が決まらない");
}

export async function readResultFile(name: string): Promise<ExamResult | null> {
  if (!isValidResultName(name)) return null;
  try {
    return JSON.parse(await readFile(path.join(RESULTS_DIR, name), "utf8")) as ExamResult;
  } catch {
    return null;
  }
}

export async function listResults(): Promise<ResultSummary[]> {
  let names: string[];
  try {
    names = (await readdir(RESULTS_DIR)).filter(isValidResultName);
  } catch {
    return [];
  }
  const summaries: ResultSummary[] = [];
  for (const name of names) {
    const r = await readResultFile(name);
    if (!r) continue;
    summaries.push({
      name,
      examId: r.examId,
      eraLabel: r.eraLabel,
      subject: r.subject,
      legacyName: r.legacyName,
      selectedQuestions: r.selectedQuestions,
      requiredCount: r.requiredCount,
      timeLimitSeconds: r.timeLimitSeconds,
      finishedAt: r.finishedAt,
      elapsedSeconds: r.elapsedSeconds,
    });
  }
  return summaries.sort((a, b) => b.finishedAt.localeCompare(a.finishedAt));
}

/** 受け取った結果JSONの最低限の検査 */
export function isExamResult(value: unknown): value is ExamResult {
  const r = value as ExamResult;
  return (
    !!r &&
    r.version === 1 &&
    typeof r.examId === "string" &&
    /^[A-Za-z0-9_]+$/.test(r.examId) &&
    typeof r.finishedAt === "string" &&
    !Number.isNaN(Date.parse(r.finishedAt)) &&
    Array.isArray(r.answers) &&
    Array.isArray(r.selectedQuestions)
  );
}
