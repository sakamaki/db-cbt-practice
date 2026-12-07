"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/native-select";
import { formatRemaining, timeLimitFor } from "@/lib/answers";
import { fetchAnswerSheetIds, fetchCatalog, fetchResults } from "@/lib/data";
import { type ExamProgress, listProgress } from "@/lib/progress-store";
import type { CatalogExam, ResultSummary } from "@/lib/types";

const ALL = "all";

export default function HomePage() {
  const [exams, setExams] = useState<CatalogExam[] | null>(null);
  const [ready, setReady] = useState<Set<string>>(new Set());
  const [results, setResults] = useState<ResultSummary[]>([]);
  const [progress, setProgress] = useState<ExamProgress[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [year, setYear] = useState(ALL);
  const [subject, setSubject] = useState(ALL);

  useEffect(() => {
    (async () => {
      try {
        const catalog = await fetchCatalog();
        const sorted = [...catalog.exams].sort(
          (a, b) => b.year - a.year || a.subject.localeCompare(b.subject),
        );
        setExams(sorted);
        setReady(new Set(await fetchAnswerSheetIds()));
      } catch (e) {
        setError(String(e));
      }
      fetchResults().then(setResults, () => setResults([]));
      listProgress().then(setProgress, () => setProgress([]));
    })();
  }, []);

  const years = useMemo(() => [...new Set((exams ?? []).map((e) => e.year))], [exams]);
  const filtered = (exams ?? []).filter(
    (e) => (year === ALL || String(e.year) === year) && (subject === ALL || e.subject === subject),
  );

  const historyOf = (id: string) => {
    const rs = results.filter((r) => r.examId === id);
    return { count: rs.length, last: rs[0]?.finishedAt };
  };

  return (
    <div className="flex h-full flex-col">
      <AppHeader title="データベーススペシャリスト試験 科目B 練習">
        <Button asChild size="sm" variant="secondary" className="h-7">
          <Link href="/results">結果の一覧</Link>
        </Button>
      </AppHeader>

      <div className="flex shrink-0 items-center gap-3 border-b px-4 py-2 text-sm">
        <span className="font-bold">演習する試験を選んでください</span>
        <span className="flex-1" />
        <span className="text-neutral-600">年度</span>
        <NativeSelect value={year} onChange={(e) => setYear(e.target.value)} className="w-32" aria-label="年度">
          <option value={ALL}>すべて</option>
          {years.map((y) => (
            <option key={y} value={String(y)}>
              {y}年度
            </option>
          ))}
        </NativeSelect>
        <span className="text-neutral-600">科目</span>
        <NativeSelect value={subject} onChange={(e) => setSubject(e.target.value)} className="w-40" aria-label="科目">
          <option value={ALL}>すべて</option>
          <option value="B-1">B-1（午後Ⅰ）</option>
          <option value="B-2">B-2（午後Ⅱ）</option>
        </NativeSelect>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {error && <p className="p-4 text-sm text-red-700">{error}</p>}
        {!exams && !error && <p className="p-4 text-sm">読み込み中…</p>}
        {exams && (
          <table className="w-full border-collapse text-sm">
            <thead className="sticky top-0 bg-neutral-100 text-left text-xs text-neutral-700">
              <tr>
                <th className="w-28 px-4 py-2 font-medium">年度</th>
                <th className="w-32 px-2 py-2 font-medium">科目</th>
                <th className="w-32 px-2 py-2 font-medium">時間・解答数</th>
                <th className="px-2 py-2 font-medium">大問の題材</th>
                <th className="w-36 px-2 py-2 font-medium">演習した回数</th>
                <th className="w-28 px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((e) => {
                const h = historyOf(e.id);
                const available = ready.has(e.id);
                const paused = progress.find((p) => p.examId === e.id);
                return (
                  <tr key={e.id} className="border-b align-top hover:bg-neutral-50">
                    <td className="px-4 py-2">
                      {e.era_label}
                      <div className="text-xs text-neutral-500">{e.year}年</div>
                    </td>
                    <td className="px-2 py-2">
                      {e.subject}
                      <span className="ml-1 text-xs text-neutral-500">（{e.legacy_name}）</span>
                    </td>
                    <td className="px-2 py-2">
                      {e.minutes}分
                      <div className="text-xs text-neutral-500">
                        {e.question_count}問中{e.answer_count}問
                      </div>
                    </td>
                    <td className="px-2 py-2">
                      <ol className="space-y-0.5">
                        {e.questions.map((q) => (
                          <li key={q.no}>
                            <span className="mr-1.5 text-neutral-500">問{q.no}</span>
                            {q.theme ?? ""}
                          </li>
                        ))}
                      </ol>
                    </td>
                    <td className="px-2 py-2 text-xs text-neutral-700">
                      {h.count > 0 ? (
                        <>
                          {h.count}回
                          <div className="text-neutral-500">最終 {new Date(h.last!).toLocaleDateString("ja-JP")}</div>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-2 text-right">
                      {available ? (
                        <div className="flex flex-col items-end gap-1">
                          <Button asChild size="sm" className={paused ? "bg-amber-600 hover:bg-amber-700" : ""}>
                            <Link href={`/exam/${e.id}`}>{paused ? "再開する" : "演習する"}</Link>
                          </Button>
                          {paused && (
                            <span className="text-xs text-amber-700" title={`中断した日時 ${new Date(paused.savedAt).toLocaleString("ja-JP")}`}>
                              中断中（残り{formatRemaining(Math.floor(timeLimitFor(e, paused.requiredCount ?? e.answer_count) - paused.elapsedMs / 1000))}）
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-neutral-500" title="解答欄の定義がまだない">
                          準備中
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
