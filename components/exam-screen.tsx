"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnswerPanel } from "@/components/answer-panel";
import { AppHeader } from "@/components/app-header";
import { FinishDialog } from "@/components/finish-dialog";
import { PdfViewer } from "@/components/pdf-viewer";
import { QuestionSelectDialog } from "@/components/question-select-dialog";
import { Button } from "@/components/ui/button";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { ZoomSlider } from "@/components/zoom-slider";
import { buildResultAnswers, formatDuration } from "@/lib/answers";
import { fileUrl, saveResult } from "@/lib/data";
import type { AnswerSheet, AnswerValue, Answers, CatalogExam, ExamResult } from "@/lib/types";

const LAYOUT_KEY = "examLayout";

type Phase = "ready" | "running" | "finished";

export function ExamScreen({ exam, sheet }: { exam: CatalogExam; sheet: AnswerSheet }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("ready");
  const [zoom, setZoom] = useState(100);
  const [page, setPage] = useState<{ page: number; count: number } | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [selected, setSelected] = useState<number[]>([]);
  const [answers, setAnswers] = useState<Answers>({});
  const [selectOpen, setSelectOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const limitSeconds = exam.minutes * 60;
  const elapsed = startedAt ? Math.floor((now - startedAt) / 1000) : 0;
  const remaining = Math.max(0, limitSeconds - elapsed);
  const requiredCount = exam.answer_count;

  const selectedQuestions = useMemo(
    () => sheet.questions.filter((q) => selected.includes(q.no)),
    [sheet, selected],
  );

  // 左右の幅は前回の設定を使う
  const [defaultLayout] = useState(() => {
    if (typeof window === "undefined") return undefined;
    try {
      return JSON.parse(localStorage.getItem(LAYOUT_KEY) ?? "null") ?? undefined;
    } catch {
      return undefined;
    }
  });

  // タイマー。時間切れになったら自動で終了する
  const timedOutRef = useRef(false);
  const finishRef = useRef<(by: ExamResult["finishedBy"]) => Promise<void>>(async () => {});
  useEffect(() => {
    if (phase !== "running" || !startedAt) return;
    const t = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current - startedAt >= limitSeconds * 1000 && !timedOutRef.current) {
        timedOutRef.current = true; // 保存に失敗しても自動では1回だけ。あとは確認ダイアログの「OK」で保存し直す
        void finishRef.current("timeout");
      }
    }, 250);
    return () => clearInterval(t);
  }, [phase, startedAt, limitSeconds]);

  // 演習中にページを閉じようとしたら確かめる
  useEffect(() => {
    if (phase !== "running") return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [phase]);

  const start = () => {
    const t = Date.now();
    setStartedAt(t);
    setNow(t);
    setPhase("running");
    setSelectOpen(true);
  };

  const onAnswerChange = useCallback((key: string, value: AnswerValue) => {
    setAnswers((a) => ({ ...a, [key]: value }));
  }, []);

  const finishingRef = useRef(false);
  const finish = useCallback(
    async (finishedBy: ExamResult["finishedBy"]) => {
      if (finishingRef.current || !startedAt) return;
      finishingRef.current = true;
      setSaving(true);
      setSaveError(null);
      const finishedAt = Date.now();
      const result: ExamResult = {
        version: 1,
        examId: exam.id,
        year: exam.year,
        eraLabel: exam.era_label,
        subject: exam.subject,
        legacyName: exam.legacy_name,
        selectedQuestions: selected,
        requiredCount,
        startedAt: new Date(startedAt).toISOString(),
        finishedAt: new Date(finishedAt).toISOString(),
        timeLimitSeconds: limitSeconds,
        elapsedSeconds: Math.min(limitSeconds, Math.round((finishedAt - startedAt) / 1000)),
        finishedBy,
        answers: buildResultAnswers(selectedQuestions, answers),
      };
      try {
        const name = await saveResult(result);
        setPhase("finished");
        router.push(`/results/${encodeURIComponent(name)}`);
      } catch (e) {
        finishingRef.current = false;
        setSaving(false);
        setSaveError(`${String(e)}。もう一度「OK」を押してください。`);
        setFinishOpen(true);
      }
    },
    [answers, exam, limitSeconds, requiredCount, router, selected, selectedQuestions, startedAt],
  );

  useEffect(() => {
    finishRef.current = finish;
  }, [finish]);

  const title = `${exam.era_label} ${exam.exam} 科目${exam.subject}（${exam.legacy_name}）`;

  return (
    <div className="flex h-full flex-col">
      <AppHeader title={title}>
        {phase === "ready" ? (
          <Button size="sm" className="h-7 bg-emerald-600 hover:bg-emerald-700" onClick={start}>
            開始
          </Button>
        ) : (
          <>
            <Button size="sm" variant="secondary" className="h-7" onClick={() => setSelectOpen(true)}>
              問題選択
            </Button>
            <Button
              size="sm"
              variant="destructive"
              className="h-7"
              disabled={saving}
              onClick={() => setFinishOpen(true)}
            >
              終了
            </Button>
          </>
        )}
        <div className="flex items-baseline gap-1.5 pl-2" aria-live="off">
          <span className="text-xs text-slate-300">残り時間</span>
          <span
            className={`w-[4.5em] text-right font-mono text-lg font-bold tabular-nums ${
              phase === "running" && remaining <= 300 ? "text-red-400" : ""
            }`}
          >
            {formatDuration(remaining)}
          </span>
        </div>
      </AppHeader>

      <ResizablePanelGroup
        id="exam"
        orientation="horizontal"
        className="min-h-0 flex-1"
        defaultLayout={defaultLayout}
        onLayoutChanged={(layout) => localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout))}
      >
        <ResizablePanel id="question" defaultSize="62" minSize="25">
          <div className="flex h-full flex-col">
            <div className="flex h-9 shrink-0 items-center justify-between border-b px-3">
              <ZoomSlider value={zoom} onChange={setZoom} />
              <span className="text-xs tabular-nums text-neutral-600">
                {page ? `${page.count}ページ中 ${page.page}ページ目` : ""}
              </span>
            </div>
            <div className="min-h-0 flex-1">
              <PdfViewer
                url={fileUrl(exam.files.question)}
                zoom={zoom}
                blurred={phase === "ready"}
                onPageChange={(p, count) => setPage({ page: p, count })}
              />
            </div>
          </div>
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel id="answer" defaultSize="38" minSize="20">
          <div className="h-full overflow-y-auto pb-24">
            {phase === "ready" ? (
              <ReadyGuide exam={exam} />
            ) : selectedQuestions.length === 0 ? (
              <div className="p-4 text-sm text-neutral-700">
                <p>解答する問題が選ばれていません。</p>
                <Button size="sm" className="mt-3" onClick={() => setSelectOpen(true)}>
                  問題選択
                </Button>
              </div>
            ) : (
              <AnswerPanel
                questions={selectedQuestions}
                answers={answers}
                onChange={onAnswerChange}
                disabled={saving}
              />
            )}
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>

      <QuestionSelectDialog
        open={selectOpen}
        onOpenChange={setSelectOpen}
        questions={sheet.questions}
        requiredCount={requiredCount}
        selected={selected}
        onSelect={(s) => {
          setSelected(s);
          setSelectOpen(false);
        }}
      />
      <FinishDialog
        open={finishOpen}
        onOpenChange={setFinishOpen}
        selectedCount={selected.length}
        requiredCount={requiredCount}
        saving={saving}
        error={saveError}
        onConfirm={() => void finish(timedOutRef.current ? "timeout" : "user")}
      />
    </div>
  );
}

function ReadyGuide({ exam }: { exam: CatalogExam }) {
  return (
    <div className="space-y-3 p-4 text-sm leading-relaxed text-neutral-800">
      <h2 className="text-base font-bold">開始前の準備</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          試験時間は{exam.minutes}分、{exam.question_count}問中{exam.answer_count}問を解答します。
        </li>
        <li>左右の境界をドラッグして、問題と解答欄の幅を決めてください。</li>
        <li>拡大・縮小のスライダーで、問題の表示の大きさを決めてください。</li>
        <li>画面右上で、解像度とフルスクリーンを切り替えられます。</li>
        <li>準備ができたら「開始」を押してください。タイマーが始まり、問題選択の画面が開きます。</li>
      </ul>
    </div>
  );
}
