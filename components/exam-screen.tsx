"use client";

import { cn } from "cn";
import { Bookmark, ChevronLeft, ChevronRight, ListChecks, NotebookPen, PanelTop } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnnotationLayer, LineEditBar } from "@/components/annotation-layer";
import { AnnotationToolbar } from "@/components/annotation-toolbar";
import { AnswerPanel } from "@/components/answer-panel";
import { AnswerStatusDialog, type ItemStatus } from "@/components/answer-status-dialog";
import { AppHeader } from "@/components/app-header";
import { FigureAnswer } from "@/components/figure-answer";
import { FinishDialog } from "@/components/finish-dialog";
import type { WindowRect } from "@/components/floating-window";
import { MemoWindow } from "@/components/memo-window";
import { PdfViewer } from "@/components/pdf-viewer";
import { QuestionSelectDialog } from "@/components/question-select-dialog";
import { QuestionWindow } from "@/components/question-window";
import { Button } from "@/components/ui/button";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { ZoomSlider } from "@/components/zoom-slider";
import {
  EMPTY_ANNOTATIONS,
  type Annotations,
  type LineKind,
  type Tool,
  linesInArea,
  reverseLine,
  toElbow,
} from "@/lib/annotations";
import { answerKey, buildResultAnswers, formatRemaining, isAnswered, timeLimitFor } from "@/lib/answers";
import { playChime, unlockChime } from "@/lib/chime";
import { fileUrl, saveResult } from "@/lib/data";
import { type ExamProgress, deleteProgress, loadProgress, saveProgress } from "@/lib/progress-store";
import type { AnswerItem, AnswerSheet, AnswerValue, Answers, CatalogExam, ExamResult } from "@/lib/types";

const LAYOUT_KEY = "examLayout";

type Phase = "ready" | "running" | "finished";

export function ExamScreen({ exam, sheet }: { exam: CatalogExam; sheet: AnswerSheet }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("ready");
  const [zoom, setZoom] = useState(100);
  const [page, setPage] = useState<{ page: number; count: number } | null>(null);
  /** 時計。使った時間 = elapsedBeforeMs + (今 - resumedAt)。閉じていた間は数えない */
  const [clock, setClock] = useState<{
    startedAt: number;
    resumedAt: number;
    elapsedBeforeMs: number;
    resumeCount: number;
  } | null>(null);
  /** 保存してある途中経過。undefined は読み込み中 */
  const [saved, setSaved] = useState<ExamProgress | null | undefined>(undefined);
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
  /** 線を選んだ場所。"booklet"（問題冊子）か、解答欄の図のキー。編集バーをそこに出す */
  const [selectedIn, setSelectedIn] = useState<string>("booklet");
  const [reviewKeys, setReviewKeys] = useState<string[]>([]);
  const [currentKey, setCurrentKey] = useState<string | null>(null);
  const [statusOpen, setStatusOpen] = useState(false);
  const [memo, setMemo] = useState("");
  const [memoRect, setMemoRect] = useState<WindowRect | null>(null);
  const [questionRect, setQuestionRect] = useState<WindowRect | null>(null);
  /** 解答する問題の数。本番どおり（カタログの解答数）か、1問だけ（B-1 の短い演習）。開始前に選ぶ */
  const [requiredCount, setRequiredCount] = useState(exam.answer_count);
  const shortForm = requiredCount < exam.answer_count;

  const limitSeconds = timeLimitFor(exam, requiredCount);
  // 再開する前は、保存してある使った時間を出す
  const elapsedMs = clock
    ? clock.elapsedBeforeMs + Math.max(0, now - clock.resumedAt)
    : (saved?.elapsedMs ?? 0);
  const elapsed = Math.floor(elapsedMs / 1000);
  // 練習なので、制限時間を過ぎても終わらせない。超えた分はマイナスで数える（2026-12-07）
  const remaining = limitSeconds - elapsed;
  const overtime = remaining < 0;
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

  // タイマー。制限時間になったら音を鳴らす（1回だけ）。終了はしない
  useEffect(() => {
    if (phase !== "running" || !clock) return;
    // 制限時間を過ぎてから再開したときは鳴らさない
    let chimed = clock.elapsedBeforeMs >= limitSeconds * 1000;
    const t = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (!chimed && clock.elapsedBeforeMs + (current - clock.resumedAt) >= limitSeconds * 1000) {
        chimed = true;
        playChime();
      }
    }, 250);
    return () => clearInterval(t);
  }, [phase, clock, limitSeconds]);

  // 保存してある途中経過を読み込む
  useEffect(() => {
    let cancelled = false;
    loadProgress(exam.id).then(
      (p) => {
        if (cancelled) return;
        setSaved(p);
        // 中断した演習があれば、その形式（問題数と時間）で表示する
        if (p) setRequiredCount(p.requiredCount ?? exam.answer_count);
      },
      () => !cancelled && setSaved(null), // IndexedDB が使えなければ、再開なしで続ける
    );
    return () => {
      cancelled = true;
    };
  }, [exam.id, exam.answer_count]);

  const start = () => {
    unlockChime();
    const t = Date.now();
    setClock({ startedAt: t, resumedAt: t, elapsedBeforeMs: 0, resumeCount: 0 });
    setNow(t);
    // 問題選択は自動で出さない。問題文を読んでから「問題選択」で選ぶ
    setPhase("running");
  };

  /** 保存してある途中経過から再開する */
  const resume = () => {
    if (!saved) return;
    unlockChime();
    const t = Date.now();
    setClock({
      startedAt: Date.parse(saved.startedAt),
      resumedAt: t,
      elapsedBeforeMs: saved.elapsedMs,
      resumeCount: saved.resumeCount + 1,
    });
    setNow(t);
    setRequiredCount(saved.requiredCount ?? exam.answer_count);
    setSelected(saved.selected);
    setAnswers(saved.answers);
    setAnnotations(saved.annotations);
    setReviewKeys(saved.reviewKeys);
    setMemo(saved.memo);
    setCurrentKey(saved.currentKey);
    setPhase("running");
  };

  /** 途中経過を捨てて、最初からやり直す */
  const discard = async () => {
    if (!window.confirm("中断した演習の解答・マーカー・メモを消して、最初からやり直します。よろしいですか。")) return;
    await deleteProgress(exam.id).catch(() => {});
    setSaved(null);
  };

  // 演習中は、変わるたびに（と5秒ごとに使った時間を）途中経過として保存する
  const progressRef = useRef<ExamProgress | null>(null);
  const elapsedBucket = Math.floor(elapsedMs / 5000);
  useEffect(() => {
    if (phase !== "running" || !clock) return;
    const progress: ExamProgress = {
      version: 1,
      examId: exam.id,
      startedAt: new Date(clock.startedAt).toISOString(),
      savedAt: new Date().toISOString(),
      elapsedMs: clock.elapsedBeforeMs + Math.max(0, Date.now() - clock.resumedAt),
      resumeCount: clock.resumeCount,
      requiredCount,
      selected,
      answers,
      annotations,
      reviewKeys,
      memo,
      currentKey,
    };
    progressRef.current = progress;
    const t = setTimeout(() => void saveProgress(progress).catch(() => {}), 300);
    return () => clearTimeout(t);
  }, [phase, clock, exam.id, requiredCount, selected, answers, annotations, reviewKeys, memo, currentKey, elapsedBucket]);

  // ページを閉じる・隠れるときにも保存する（間に合わないこともあるので、上の保存と併せて使う）
  useEffect(() => {
    if (phase !== "running" || !clock) return;
    const flush = () => {
      const p = progressRef.current;
      if (!p) return;
      void saveProgress({
        ...p,
        savedAt: new Date().toISOString(),
        elapsedMs: clock.elapsedBeforeMs + Math.max(0, Date.now() - clock.resumedAt),
      }).catch(() => {});
    };
    const onVisibility = () => document.visibilityState === "hidden" && flush();
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [phase, clock]);

  const onAnswerChange = useCallback((key: string, value: AnswerValue) => {
    setAnswers((a) => ({ ...a, [key]: value }));
  }, []);

  const toggleReview = useCallback((key: string) => {
    setReviewKeys((keys) => (keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key]));
  }, []);

  const finishingRef = useRef(false);
  const finish = useCallback(
    async (finishedBy: ExamResult["finishedBy"]) => {
      if (finishingRef.current || !clock) return;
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
        startedAt: new Date(clock.startedAt).toISOString(),
        finishedAt: new Date(finishedAt).toISOString(),
        timeLimitSeconds: limitSeconds,
        elapsedSeconds: Math.round((clock.elapsedBeforeMs + (finishedAt - clock.resumedAt)) / 1000),
        finishedBy,
        answers: buildResultAnswers(selectedQuestions, answers),
        annotations,
        reviewKeys: reviewKeys.filter((k) => selected.includes(Number(k.split(":")[0]))),
        memo,
        resumeCount: clock.resumeCount,
      };
      try {
        const name = await saveResult(result);
        setPhase("finished");
        // 結果を保存できたら、途中経過は要らない
        await deleteProgress(exam.id).catch(() => {});
        router.push(`/results/${encodeURIComponent(name)}`);
      } catch (e) {
        finishingRef.current = false;
        setSaving(false);
        setSaveError(`${String(e)}。もう一度「OK」を押してください。`);
        setFinishOpen(true);
      }
    },
    [annotations, answers, clock, exam, limitSeconds, memo, requiredCount, reviewKeys, router, selected, selectedQuestions],
  );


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

  // 重ね描きの層。origin は線を選んだ場所（編集バーを出す場所）
  const overlayFor = (origin: string) =>
    function Overlay(p: number, size: { width: number; height: number }) {
      return (
        <AnnotationLayer
          page={p}
          width={size.width}
          height={size.height}
          annotations={annotations}
          onChange={running ? setAnnotations : undefined}
          tool={running ? tool : { mode: "normal" }}
          selectedLineId={selectedLineId}
          onSelectLine={(id) => {
            setSelectedLineId(id);
            setSelectedIn(origin);
          }}
        />
      );
    };
  const renderOverlay = overlayFor("booklet");

  const lineEditBar = selectedLine && running && (
    <LineEditBar
      line={selectedLine}
      onChangeKind={(kind: LineKind) => updateLine(selectedLine.id, (l) => ({ ...l, kind }))}
      onReverse={() => updateLine(selectedLine.id, reverseLine)}
      onElbow={() => updateLine(selectedLine.id, toElbow)}
      onStraighten={() => updateLine(selectedLine.id, (l) => ({ ...l, points: undefined }))}
      onDelete={() => deleteLine(selectedLine.id)}
      onClose={() => setSelectedLineId(null)}
    />
  );

  const onToolChange = (t: Tool) => {
    setTool(t);
    if (t.mode !== "normal") setSelectedLineId(null);
  };

  // 図の範囲が分かる欄は、その図の中の線だけを数える
  const lineCountOf = useCallback(
    (item: AnswerItem) =>
      item.figureArea ? linesInArea(annotations.lines, item.figureArea).length : annotations.lines.length,
    [annotations.lines],
  );

  const renderFigure = (item: AnswerItem, key: string) =>
    item.figureArea && (
      <FigureAnswer
        url={fileUrl(exam.files.question)}
        area={item.figureArea}
        tool={running ? tool : { mode: "normal" }}
        onToolChange={onToolChange}
        renderOverlay={overlayFor(key)}
        editBar={selectedIn === key ? lineEditBar : null}
        disabled={!running}
      />
    );

  // 解答状況と移動
  const statusOf = useCallback(
    (key: string): ItemStatus => {
      const entry = itemList.find((i) => i.key === key);
      const answered = entry
        ? entry.item.type === "diagram"
          ? lineCountOf(entry.item) > 0
          : isAnswered(entry.item, answers[key])
        : false;
      return { answered, review: reviewKeys.includes(key), current: key === currentKey };
    },
    [itemList, lineCountOf, answers, reviewKeys, currentKey],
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

  const title =
    `${exam.era_label} ${exam.exam} 科目${exam.subject}（${exam.legacy_name}）` +
    (shortForm ? `　${requiredCount}問・${Math.round(limitSeconds / 60)}分` : "");

  return (
    <div className="relative flex h-full flex-col">
      <AppHeader title={title}>
        {phase === "ready" ? (
          <Button
            size="sm"
            className="h-7 bg-emerald-600 hover:bg-emerald-700"
            disabled={saved === undefined}
            onClick={saved ? resume : start}
          >
            {saved ? "再開" : "開始"}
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
          <span className={`text-xs ${overtime ? "font-bold text-red-400" : "text-slate-300"}`}>
            {overtime ? "超過" : "残り時間"}
          </span>
          <span
            className={`w-[5em] text-right font-mono text-lg font-bold tabular-nums ${
              running && remaining <= 300 ? "text-red-400" : ""
            }`}
          >
            {formatRemaining(remaining)}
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
                onToolChange={onToolChange}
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
              {lineEditBar && selectedIn === "booklet" && (
                <div className="absolute left-1/2 top-2 z-20 w-max -translate-x-1/2">{lineEditBar}</div>
              )}
            </div>
          </div>
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel id="answer" defaultSize="38" minSize="20">
          <div className="h-full overflow-y-auto pb-24">
            {phase === "ready" ? (
              <ReadyGuide
                exam={exam}
                saved={saved ?? null}
                onResume={resume}
                onDiscard={() => void discard()}
                requiredCount={requiredCount}
                onRequiredCountChange={setRequiredCount}
              />
            ) : selectedQuestions.length === 0 ? (
              <div className="p-4 text-sm text-neutral-700">
                <p>解答する問題が選ばれていません。</p>
                <p className="mt-1">
                  問題冊子を読んで解答する問題を決めたら、「問題選択」で{requiredCount}問を選んでください。
                </p>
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
                lineCountOf={lineCountOf}
                renderFigure={renderFigure}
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
        onConfirm={() => void finish("user")}
      />
    </div>
  );
}

function ReadyGuide({
  exam,
  saved,
  onResume,
  onDiscard,
  requiredCount,
  onRequiredCountChange,
}: {
  exam: CatalogExam;
  saved: ExamProgress | null;
  onResume: () => void;
  onDiscard: () => void;
  requiredCount: number;
  onRequiredCountChange: (count: number) => void;
}) {
  // 解答数が2問以上の試験（B-1）は、1問だけ・短い時間でも解ける
  const forms = exam.answer_count > 1 ? [exam.answer_count, 1] : [];
  const savedCount = saved?.requiredCount ?? exam.answer_count;
  return (
    <div className="space-y-3 p-4 text-sm leading-relaxed text-neutral-800">
      {saved && (
        <div className="space-y-2 rounded border border-amber-300 bg-amber-50 p-3">
          <h2 className="font-bold">中断した演習があります</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-xs">
            <dt className="text-neutral-600">中断した日時</dt>
            <dd>{new Date(saved.savedAt).toLocaleString("ja-JP")}</dd>
            <dt className="text-neutral-600">残り時間</dt>
            <dd className="tabular-nums">{formatRemaining(Math.floor(timeLimitFor(exam, savedCount) - saved.elapsedMs / 1000))}</dd>
            <dt className="text-neutral-600">形式</dt>
            <dd>
              {savedCount}問・{Math.round(timeLimitFor(exam, savedCount) / 60)}分
              {savedCount < exam.answer_count && "（1問だけ）"}
            </dd>
            <dt className="text-neutral-600">選んだ問題</dt>
            <dd>{saved.selected.length > 0 ? saved.selected.map((n) => `問${n}`).join("・") : "なし"}</dd>
            <dt className="text-neutral-600">入力した欄</dt>
            <dd>{Object.values(saved.answers).filter((a) => a.text.trim() !== "").length}欄</dd>
          </dl>
          <div className="flex gap-2">
            <Button size="sm" onClick={onResume}>
              続きから再開
            </Button>
            <Button size="sm" variant="outline" onClick={onDiscard}>
              最初からやり直す
            </Button>
          </div>
        </div>
      )}
      {!saved && forms.length > 0 && (
        <fieldset className="rounded-md border-2 border-blue-600 bg-blue-50 p-3">
          <legend className="rounded bg-blue-600 px-2 py-0.5 text-sm font-bold text-white">形式を選ぶ</legend>
          <div className="mt-1 grid grid-cols-2 gap-2">
            {forms.map((n) => {
              const checked = requiredCount === n;
              return (
                <label
                  key={n}
                  className={cn(
                    "flex cursor-pointer items-center gap-2 rounded border-2 px-3 py-2",
                    checked ? "border-blue-700 bg-white shadow-sm" : "border-transparent bg-blue-100/60 hover:bg-blue-100",
                  )}
                >
                  <input type="radio" name="form" checked={checked} onChange={() => onRequiredCountChange(n)} />
                  <span>
                    <span className="block font-bold">{n === exam.answer_count ? "本番どおり" : "1問だけ"}</span>
                    <span className="block text-xs tabular-nums text-neutral-700">
                      {n}問・{Math.round(timeLimitFor(exam, n) / 60)}分
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-neutral-700">
            時間がないときは「1問だけ」。時間は本番の時間配分（{exam.minutes}分 ÷ {exam.answer_count}問）に合わせています。
          </p>
        </fieldset>
      )}
      <h2 className="text-base font-bold">開始前の準備</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          試験時間は{Math.round(timeLimitFor(exam, requiredCount) / 60)}分、{exam.question_count}問中{requiredCount}
          問を解答します。
        </li>
        <li>時間になると音が鳴ります。練習なので終了はせず、超えた時間を「-」付きで数え続けます。結果には、かかった時間をそのまま残します。</li>
        <li>左右の境界をドラッグして、問題と解答欄の幅を決めてください。</li>
        <li>拡大・縮小のスライダーで、問題の表示の大きさを決めてください。</li>
        <li>画面右上で、解像度とフルスクリーンを切り替えられます。</li>
        <li>準備ができたら「開始」を押してください。タイマーが始まります。問題を読んで解答する問題を決めたら、上の「問題選択」で選んでください。</li>
        <li>演習の途中経過はブラウザに自動で保存します。閉じても、もう一度この試験を開くと続きから再開できます（閉じていた間は時間を数えません）。</li>
      </ul>
      <h2 className="pt-2 text-base font-bold">解くための道具</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>問題の上の帯：マーカー（赤・青・黄、ドラッグで矩形）、消しゴム、クリア、リレーションシップの線（1対1、1対多）、三角（スーパータイプ／サブタイプ）。</li>
        <li>線ツールでは、ドラッグして離すと線が確定します。最後に引いた線の終点（薄い丸）から続けてドラッグすると、折れ線として1本のまま伸ばせます。別の線にしたいときは、終点以外から引き始めるか、帯の線のボタンを押し直してください。描いた線は「通常」でクリックすると選べ、種類の変更・向きの反転・削除ができます。選んだ線は、端の丸で端点を動かし、線の途中の小さな丸をドラッグすると折り曲げられます。曲げた点はダブルクリックで消せます。Esc で通常に戻ります。</li>
        <li>線の端をほかの線や三角の近くまで持っていくと、その上につながります（緑の丸が目印）。三角では頂点と底辺の中点に優先してつながります。</li>
        <li>三角（帯の△）：クリックで置きます。通常モードでドラッグして動かし、ダブルクリックで向きを変えます（上→右→下→左）。1つの三角から複数のサブタイプに分かれる形は、三角を置き、スーパータイプから頂点へ、各サブタイプから底辺へ、端なしの線（1対1）を引きます。</li>
        <li>画面の下の帯：解答状況、メモ、問題（別画面）、後で見直す、前の欄・次の欄。</li>
      </ul>
    </div>
  );
}
