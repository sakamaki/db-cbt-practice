"use client";

import { Bookmark, ChevronLeft, ChevronRight, ListChecks, NotebookPen, PanelTop } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnnotationLayer, LineEditBar } from "@/components/annotation-layer";
import { AnnotationToolbar } from "@/components/annotation-toolbar";
import { AnswerPanel } from "@/components/answer-panel";
import { AnswerStatusDialog, type ItemStatus } from "@/components/answer-status-dialog";
import { AppHeader } from "@/components/app-header";
import { FinishDialog } from "@/components/finish-dialog";
import type { WindowRect } from "@/components/floating-window";
import { MemoWindow } from "@/components/memo-window";
import { PdfViewer } from "@/components/pdf-viewer";
import { QuestionSelectDialog } from "@/components/question-select-dialog";
import { QuestionWindow } from "@/components/question-window";
import { Button } from "@/components/ui/button";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { ZoomSlider } from "@/components/zoom-slider";
import { EMPTY_ANNOTATIONS, type Annotations, type LineKind, type Tool } from "@/lib/annotations";
import { answerKey, buildResultAnswers, formatDuration, isAnswered } from "@/lib/answers";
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

  // 解くための道具（ステップ5）
  const [tool, setTool] = useState<Tool>({ mode: "normal" });
  const [annotations, setAnnotations] = useState<Annotations>(EMPTY_ANNOTATIONS);
  const [selectedLineId, setSelectedLineId] = useState<string | null>(null);
  const [reviewKeys, setReviewKeys] = useState<string[]>([]);
  const [currentKey, setCurrentKey] = useState<string | null>(null);
  const [statusOpen, setStatusOpen] = useState(false);
  const [memo, setMemo] = useState("");
  const [memoRect, setMemoRect] = useState<WindowRect | null>(null);
  const [questionRect, setQuestionRect] = useState<WindowRect | null>(null);

  const limitSeconds = exam.minutes * 60;
  const elapsed = startedAt ? Math.floor((now - startedAt) / 1000) : 0;
  const remaining = Math.max(0, limitSeconds - elapsed);
  const requiredCount = exam.answer_count;
  const running = phase === "running";

  const selectedQuestions = useMemo(
    () => sheet.questions.filter((q) => selected.includes(q.no)),
    [sheet, selected],
  );

  /** 選んだ大問の欄を、表示順に並べたもの */
  const itemList = useMemo(
    () => selectedQuestions.flatMap((q) => q.items.map((item) => ({ key: answerKey(q.no, item.id), item }))),
    [selectedQuestions],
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

  const toggleReview = useCallback((key: string) => {
    setReviewKeys((keys) => (keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key]));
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
        annotations,
        reviewKeys: reviewKeys.filter((k) => selected.includes(Number(k.split(":")[0]))),
        memo,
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
    [annotations, answers, exam, limitSeconds, memo, requiredCount, reviewKeys, router, selected, selectedQuestions, startedAt],
  );

  useEffect(() => {
    finishRef.current = finish;
  }, [finish]);

  // 線の編集
  const selectedLine = annotations.lines.find((l) => l.id === selectedLineId) ?? null;
  const updateLine = (id: string, patch: (l: (typeof annotations.lines)[number]) => (typeof annotations.lines)[number]) =>
    setAnnotations((a) => ({ ...a, lines: a.lines.map((l) => (l.id === id ? patch(l) : l)) }));
  const deleteLine = useCallback((id: string) => {
    setAnnotations((a) => ({ ...a, lines: a.lines.filter((l) => l.id !== id) }));
    setSelectedLineId(null);
  }, []);

  const clearMarkers = () => {
    if (annotations.markers.length === 0) return;
    if (window.confirm("マーカーをすべて消します。よろしいですか。（線は消えません）")) {
      setAnnotations((a) => ({ ...a, markers: [] }));
    }
  };

  // Esc で通常モードに戻る。線を選んでいれば Delete で消す
  useEffect(() => {
    if (!running) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("input, textarea, select, [contenteditable=true]")) return;
      if (e.key === "Escape") {
        setTool({ mode: "normal" });
        setSelectedLineId(null);
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedLineId) {
        e.preventDefault();
        deleteLine(selectedLineId);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [running, selectedLineId, deleteLine]);

  const renderOverlay = (p: number, size: { width: number; height: number }) => (
    <AnnotationLayer
      page={p}
      width={size.width}
      height={size.height}
      annotations={annotations}
      onChange={running ? setAnnotations : undefined}
      tool={running ? tool : { mode: "normal" }}
      selectedLineId={selectedLineId}
      onSelectLine={setSelectedLineId}
    />
  );

  // 解答状況と移動
  const statusOf = useCallback(
    (key: string): ItemStatus => {
      const entry = itemList.find((i) => i.key === key);
      const answered = entry
        ? entry.item.type === "diagram"
          ? annotations.lines.length > 0
          : isAnswered(entry.item, answers[key])
        : false;
      return { answered, review: reviewKeys.includes(key), current: key === currentKey };
    },
    [itemList, annotations.lines.length, answers, reviewKeys, currentKey],
  );

  const jumpTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const jumpTo = useCallback((key: string) => {
    setStatusOpen(false);
    setCurrentKey(key);
    // ダイアログが閉じてから移動する（閉じるときにフォーカスが元のボタンに戻るため）。
    // 続けて押されたら、前の移動は取り消す（あとから前の欄にフォーカスが戻らないように）
    if (jumpTimer.current) clearTimeout(jumpTimer.current);
    jumpTimer.current = setTimeout(() => {
      const box = document.getElementById(`item-${key}`);
      box?.scrollIntoView({ block: "start" });
      box?.querySelector<HTMLElement>("input:not([data-search]), textarea, [role=radio]")?.focus({ preventScroll: true });
    }, 50);
  }, []);

  const currentIndex = itemList.findIndex((i) => i.key === currentKey);
  const move = (delta: number) => {
    if (itemList.length === 0) return;
    const next = currentIndex < 0 ? 0 : Math.min(itemList.length - 1, Math.max(0, currentIndex + delta));
    jumpTo(itemList[next].key);
  };

  const title = `${exam.era_label} ${exam.exam} 科目${exam.subject}（${exam.legacy_name}）`;

  return (
    <div className="relative flex h-full flex-col">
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
              running && remaining <= 300 ? "text-red-400" : ""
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
            <div className="flex h-9 shrink-0 items-center gap-3 overflow-hidden border-b px-3">
              <ZoomSlider value={zoom} onChange={setZoom} />
              <AnnotationToolbar
                tool={tool}
                onToolChange={(t) => {
                  setTool(t);
                  if (t.mode !== "line" && t.mode !== "normal") setSelectedLineId(null);
                }}
                onClearMarkers={clearMarkers}
                disabled={!running}
              />
              <span className="ml-auto shrink-0 whitespace-nowrap text-xs tabular-nums text-neutral-600">
                {page ? `${page.count}ページ中 ${page.page}ページ目` : ""}
              </span>
            </div>
            <div className="relative min-h-0 flex-1">
              <PdfViewer
                url={fileUrl(exam.files.question)}
                zoom={zoom}
                blurred={phase === "ready"}
                onPageChange={(p, count) => setPage({ page: p, count })}
                renderOverlay={renderOverlay}
              />
              {selectedLine && running && (
                <div className="absolute left-1/2 top-2 z-20 -translate-x-1/2">
                  <LineEditBar
                    line={selectedLine}
                    onChangeKind={(kind: LineKind) => updateLine(selectedLine.id, (l) => ({ ...l, kind }))}
                    onReverse={() =>
                      updateLine(selectedLine.id, (l) => ({ ...l, x1: l.x2, y1: l.y2, x2: l.x1, y2: l.y1 }))
                    }
                    onDelete={() => deleteLine(selectedLine.id)}
                    onClose={() => setSelectedLineId(null)}
                  />
                </div>
              )}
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
                reviewKeys={reviewKeys}
                onToggleReview={toggleReview}
                currentKey={currentKey}
                onFocusItem={setCurrentKey}
                lineCount={annotations.lines.length}
              />
            )}
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>

      <footer className="flex h-11 shrink-0 items-center gap-2 border-t bg-neutral-100 px-3">
        <Button size="sm" variant="outline" disabled={!running} onClick={() => setStatusOpen(true)}>
          <ListChecks />
          解答状況
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={!running}
          aria-pressed={memoRect !== null}
          onClick={() => setMemoRect((r) => (r ? null : { x: 860, y: 300, w: 440, h: 300 }))}
        >
          <NotebookPen />
          メモ
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={!running}
          aria-pressed={questionRect !== null}
          onClick={() => setQuestionRect((r) => (r ? null : { x: 120, y: 90, w: 640, h: 560 }))}
        >
          <PanelTop />
          問題（別画面）
        </Button>
        <span className="flex-1" />
        <Button
          size="sm"
          variant="outline"
          disabled={!running || !currentKey}
          aria-pressed={!!currentKey && reviewKeys.includes(currentKey)}
          onClick={() => currentKey && toggleReview(currentKey)}
          className={currentKey && reviewKeys.includes(currentKey) ? "border-amber-400 bg-amber-50" : ""}
          title="解答中の欄に、後で見直すの印を付ける・外す"
        >
          <Bookmark className="text-amber-500" fill={currentKey && reviewKeys.includes(currentKey) ? "currentColor" : "none"} />
          後で見直す
        </Button>
        <Button size="sm" variant="outline" disabled={!running || currentIndex <= 0} onClick={() => move(-1)}>
          <ChevronLeft />
          前の欄
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={!running || itemList.length === 0 || currentIndex >= itemList.length - 1}
          onClick={() => move(1)}
        >
          次の欄
          <ChevronRight />
        </Button>
      </footer>

      {running && questionRect && (
        <QuestionWindow
          url={fileUrl(exam.files.question)}
          rect={questionRect}
          onRectChange={setQuestionRect}
          onClose={() => setQuestionRect(null)}
          renderOverlay={renderOverlay}
        />
      )}
      {running && memoRect && (
        <MemoWindow
          text={memo}
          onTextChange={setMemo}
          rect={memoRect}
          onRectChange={setMemoRect}
          onClose={() => setMemoRect(null)}
        />
      )}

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
      <AnswerStatusDialog
        open={statusOpen}
        onOpenChange={setStatusOpen}
        questions={selectedQuestions}
        statusOf={statusOf}
        onJump={jumpTo}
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
      <h2 className="pt-2 text-base font-bold">解くための道具</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>問題の上の帯：マーカー（赤・青・黄、ドラッグで矩形）、消しゴム、クリア、リレーションシップの線（1対1、1対多、スーパータイプ／サブタイプ）。</li>
        <li>線は「通常」でクリックすると選べ、種類の変更・向きの反転・削除ができます。Esc で通常に戻ります。</li>
        <li>画面の下の帯：解答状況、メモ、問題（別画面）、後で見直す、前の欄・次の欄。</li>
      </ul>
    </div>
  );
}
