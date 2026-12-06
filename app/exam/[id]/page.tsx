"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { AppHeader } from "@/components/app-header";
import { ExamScreen } from "@/components/exam-screen";
import { fetchAnswerSheet, fetchCatalog } from "@/lib/data";
import type { AnswerSheet, CatalogExam } from "@/lib/types";

type Loaded =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ok"; exam: CatalogExam; sheet: AnswerSheet };

export default function ExamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [state, setState] = useState<Loaded>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const catalog = await fetchCatalog();
        const exam = catalog.exams.find((e) => e.id === id);
        if (!exam) throw new Error(`試験 ${id} がカタログにありません`);
        const sheet = await fetchAnswerSheet(id);
        if (!sheet) throw new Error("この試験の解答欄の定義はまだ作っていません");
        if (!cancelled) setState({ status: "ok", exam, sheet });
      } catch (e) {
        if (!cancelled) setState({ status: "error", message: e instanceof Error ? e.message : String(e) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (state.status === "ok") return <ExamScreen exam={state.exam} sheet={state.sheet} />;

  return (
    <div className="flex h-full flex-col">
      <AppHeader title="演習" />
      <div className="p-6 text-sm">
        {state.status === "loading" ? (
          "読み込み中…"
        ) : (
          <>
            <p className="text-red-700">{state.message}</p>
            <Link href="/" className="mt-3 inline-block text-blue-700 underline">
              試験の選択に戻る
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
