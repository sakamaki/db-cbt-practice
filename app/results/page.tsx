"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { formatDuration } from "@/lib/answers";
import { deleteResult, fetchResults } from "@/lib/data";
import type { ResultSummary } from "@/lib/types";

export default function ResultsPage() {
  const [results, setResults] = useState<ResultSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchResults().then(setResults, (e) => setError(String(e)));
  }, []);

  const remove = async (r: ResultSummary) => {
    const label = `${new Date(r.finishedAt).toLocaleString("ja-JP")} 終了の ${r.eraLabel} ${r.subject}（${r.legacyName}）`;
    if (!window.confirm(`${label} の結果を削除します。よろしいですか。\n（ファイルは results/deleted/ に移すので、手で戻せます）`)) return;
    try {
      await deleteResult(r.name);
      setResults((rs) => rs?.filter((x) => x.name !== r.name) ?? null);
    } catch (e) {
      setError(String(e));
    }
  };

  return (
    <div className="flex h-full flex-col">
      <AppHeader title="演習の結果の一覧">
        <Button asChild size="sm" variant="secondary" className="h-7">
          <Link href="/">試験の選択</Link>
        </Button>
      </AppHeader>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {error && <p className="p-4 text-sm text-red-700">{error}</p>}
        {results?.length === 0 && <p className="p-4 text-sm">まだ結果がありません。</p>}
        {results && results.length > 0 && (
          <table className="w-full border-collapse text-sm">
            <thead className="sticky top-0 bg-neutral-100 text-left text-xs text-neutral-700">
              <tr>
                <th className="px-4 py-2 font-medium">終了した日時</th>
                <th className="px-2 py-2 font-medium">試験</th>
                <th className="px-2 py-2 font-medium">形式</th>
                <th className="px-2 py-2 font-medium">選んだ問題</th>
                <th className="px-2 py-2 font-medium">かかった時間</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr key={r.name} className="border-b hover:bg-neutral-50">
                  <td className="px-4 py-2 tabular-nums">{new Date(r.finishedAt).toLocaleString("ja-JP")}</td>
                  <td className="px-2 py-2">
                    {r.eraLabel} {r.subject}（{r.legacyName}）
                  </td>
                  <td className="px-2 py-2 tabular-nums">
                    {r.requiredCount}問・{Math.round(r.timeLimitSeconds / 60)}分
                  </td>
                  <td className="px-2 py-2">
                    {r.selectedQuestions.length > 0 ? r.selectedQuestions.map((n) => `問${n}`).join("・") : "なし"}
                  </td>
                  <td className="px-2 py-2 tabular-nums">
                    {formatDuration(r.elapsedSeconds)}
                    {r.elapsedSeconds > r.timeLimitSeconds && (
                      <span className="ml-1 text-xs text-red-600">
                        +{formatDuration(r.elapsedSeconds - r.timeLimitSeconds)}超過
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-right whitespace-nowrap">
                    <Button asChild size="sm">
                      <Link href={`/results/${encodeURIComponent(r.name)}`}>振り返る</Link>
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="ml-2 text-red-700 hover:text-red-800"
                      onClick={() => void remove(r)}
                    >
                      削除
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
