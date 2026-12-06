"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { AppHeader } from "@/components/app-header";
import { ResultReview } from "@/components/result-review";
import { Button } from "@/components/ui/button";
import { fetchAnswerSheet, fetchCatalog, fetchResult } from "@/lib/data";
import type { AnswerSheet, CatalogExam, ExamResult } from "@/lib/types";

export default function ResultPage({ params }: { params: Promise<{ name: string }> }) {
  const { name } = use(params);
  const [data, setData] = useState<{ result: ExamResult; exam: CatalogExam; sheet: AnswerSheet | null } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [result, catalog] = await Promise.all([fetchResult(decodeURIComponent(name)), fetchCatalog()]);
        const exam = catalog.exams.find((e) => e.id === result.examId);
        if (!exam) throw new Error(`試験 ${result.examId} がカタログにありません`);
        // 解答欄の定義は、図に描く設問の図の範囲を取るのに使う（なくても振り返りはできる）
        const sheet = await fetchAnswerSheet(result.examId).catch(() => null);
        setData({ result, exam, sheet });
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    })();
  }, [name]);

  if (data) return <ResultReview result={data.result} exam={data.exam} sheet={data.sheet} />;

  return (
    <div className="flex h-full flex-col">
      <AppHeader title="結果">
        <Button asChild size="sm" variant="secondary" className="h-7">
          <Link href="/results">結果の一覧</Link>
        </Button>
      </AppHeader>
      <p className={`p-6 text-sm ${error ? "text-red-700" : ""}`}>{error ?? "読み込み中…"}</p>
    </div>
  );
}
