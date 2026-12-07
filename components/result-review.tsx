"use client";

import Link from "next/link";
import { useState } from "react";
import { cn } from "cn";
import { Bookmark } from "lucide-react";
import { AnnotationLayer } from "@/components/annotation-layer";
import { AppHeader } from "@/components/app-header";
import { KeyLinesView } from "@/components/key-notation";
import { PdfFigure } from "@/components/pdf-figure";
import { PdfViewer } from "@/components/pdf-viewer";
import { Button } from "@/components/ui/button";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { ZoomSlider } from "@/components/zoom-slider";
import { type Annotations, EMPTY_ANNOTATIONS, linesInArea } from "@/lib/annotations";
import { answerKey, formatDuration } from "@/lib/answers";
import { fileUrl } from "@/lib/data";
import type { AnswerSheet, CatalogExam, ExamResult, FigureArea, ResultAnswer } from "@/lib/types";

const DOCS = [
  { key: "answer", label: "解答例" },
  { key: "question", label: "問題冊子" },
  { key: "comment", label: "採点講評" },
] as const;

type DocKey = (typeof DOCS)[number]["key"];

/** 右側に出すもの。自分の解答か、自分の書き込み（マーカー・線）を重ねた問題冊子 */
const SIDES = [
  { key: "answers", label: "自分の解答" },
  { key: "drawing", label: "描いた図" },
] as const;

type SideKey = (typeof SIDES)[number]["key"];

export function ResultReview({
  result,
  exam,
  sheet,
}: {
  result: ExamResult;
  exam: CatalogExam;
  sheet: AnswerSheet | null;
}) {
  const [doc, setDoc] = useState<DocKey>("answer");
  const [zoom, setZoom] = useState(100);
  const [side, setSide] = useState<SideKey>("answers");
  const [sideZoom, setSideZoom] = useState(100);
  const annotations = result.annotations ?? EMPTY_ANNOTATIONS;
  // 書き込みのあるページ。右側で問題冊子を開いたら最初のページへ移る
  const drawnPages = [...new Set([...annotations.markers, ...annotations.lines].map((a) => a.page))].sort(
    (a, b) => a - b,
  );
  const [jump, setJump] = useState<{ page: number; seq: number } | null>(null);
  const jumpTo = (page: number) => setJump((j) => ({ page, seq: (j?.seq ?? 0) + 1 }));
  const openSide = (key: SideKey) => {
    setSide(key);
    if (key === "drawing" && drawnPages.length > 0) jumpTo(drawnPages[0]);
  };
  const reviewKeys = result.reviewKeys ?? [];

  const byQuestion = result.selectedQuestions.map((no) => ({
    no,
    theme: exam.questions.find((q) => q.no === no)?.theme ?? null,
    answers: result.answers.filter((a) => a.questionNo === no),
  }));

  return (
    <div className="flex h-full flex-col">
      <AppHeader
        title={`結果：${result.eraLabel} 科目${result.subject}（${result.legacyName}）`}
      >
        <span className="text-xs text-slate-300">
          {result.requiredCount}問・{Math.round(result.timeLimitSeconds / 60)}分 ／{" "}
          {new Date(result.finishedAt).toLocaleString("ja-JP")} 終了 ／ かかった時間{" "}
          {formatDuration(result.elapsedSeconds)}
          {result.elapsedSeconds > result.timeLimitSeconds && (
            <span className="font-bold text-red-300">
              （{formatDuration(result.elapsedSeconds - result.timeLimitSeconds)} 超過）
            </span>
          )}
          {result.finishedBy === "timeout" && "（時間切れ）"}
        </span>
        <Button asChild size="sm" variant="secondary" className="h-7">
          <Link href="/results">結果の一覧</Link>
        </Button>
        <Button asChild size="sm" variant="secondary" className="h-7">
          <Link href="/">試験の選択</Link>
        </Button>
      </AppHeader>

      <ResizablePanelGroup id="review" orientation="horizontal" className="min-h-0 flex-1">
        <ResizablePanel id="doc" defaultSize="62" minSize="25">
          <div className="flex h-full flex-col">
            <div className="flex h-9 shrink-0 items-center gap-4 border-b px-3">
              <div className="flex overflow-hidden rounded border text-xs">
                {DOCS.map((d) => (
                  <button
                    key={d.key}
                    type="button"
                    aria-pressed={doc === d.key}
                    onClick={() => setDoc(d.key)}
                    className={cn(
                      "border-r px-3 py-1 last:border-r-0",
                      doc === d.key ? "bg-slate-800 text-white" : "bg-white hover:bg-neutral-50",
                    )}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              <ZoomSlider value={zoom} onChange={setZoom} />
              {doc === "question" && (
                <span className="text-xs text-neutral-600">
                  マーカー{annotations.markers.length}個・線{annotations.lines.length}本を重ねて表示
                </span>
              )}
            </div>
            <div className="min-h-0 flex-1">
              <PdfViewer
                key={doc}
                url={fileUrl(exam.files[doc])}
                zoom={zoom}
                renderOverlay={
                  doc === "question"
                    ? (p, size) => (
                        <AnnotationLayer page={p} width={size.width} height={size.height} annotations={annotations} />
                      )
                    : undefined
                }
              />
            </div>
          </div>
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel id="mine" defaultSize="38" minSize="20">
          <div className="flex h-full flex-col">
            <div className="flex h-9 shrink-0 items-center gap-3 border-b px-3">
              <div className="flex overflow-hidden rounded border text-xs">
                {SIDES.map((d) => (
                  <button
                    key={d.key}
                    type="button"
                    aria-pressed={side === d.key}
                    onClick={() => openSide(d.key)}
                    title={d.key === "drawing" ? "マーカーと線を重ねた問題冊子" : undefined}
                    className={cn(
                      "border-r px-3 py-1 whitespace-nowrap last:border-r-0",
                      side === d.key ? "bg-slate-800 text-white" : "bg-white hover:bg-neutral-50",
                    )}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              {side === "drawing" && <ZoomSlider value={sideZoom} onChange={setSideZoom} />}
            </div>
            {side === "drawing" ? (
              <div className="flex min-h-0 flex-1 flex-col">
                <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b px-3 py-1 text-xs text-neutral-700">
                  {drawnPages.length === 0 ? (
                    "マーカーも線も描いていませんでした。"
                  ) : (
                    <>
                      書き込みのあるページ：
                      {drawnPages.map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => jumpTo(p)}
                          className="rounded border bg-white px-1.5 tabular-nums hover:bg-neutral-50"
                        >
                          {p}ページ
                        </button>
                      ))}
                    </>
                  )}
                </div>
                <div className="min-h-0 flex-1">
                  <PdfViewer
                    url={fileUrl(exam.files.question)}
                    zoom={sideZoom}
                    jumpTo={jump}
                    renderOverlay={(p, size) => (
                      <AnnotationLayer page={p} width={size.width} height={size.height} annotations={annotations} />
                    )}
                  />
                </div>
              </div>
            ) : (
              <div className="min-h-0 flex-1 overflow-y-auto pb-16">
                {byQuestion.length === 0 && (
                  <p className="p-4 text-sm text-neutral-700">解答する問題が選ばれていませんでした。</p>
                )}
                {byQuestion.map((q) => (
                  <section key={q.no}>
                    <h2 className="sticky top-0 z-10 border-b bg-neutral-100 px-3 py-1.5 text-sm font-bold">
                      問{q.no}
                      {q.theme && <span className="ml-2 font-normal">{q.theme}</span>}
                      <span className="ml-2 text-xs font-normal text-neutral-600">
                        未解答 {q.answers.filter((a) => a.type !== "diagram" && a.text.trim() === "").length} /{" "}
                        {q.answers.filter((a) => a.type !== "diagram").length}欄
                      </span>
                    </h2>
                    <dl className="divide-y">
                      {q.answers.map((a) => (
                        <ReviewItem
                          key={a.itemId}
                          answer={a}
                          review={reviewKeys.includes(answerKey(a.questionNo, a.itemId))}
                          annotations={annotations}
                      questionUrl={fileUrl(exam.files.question)}
                      figureArea={
                        sheet?.questions.find((sq) => sq.no === a.questionNo)?.items.find((i) => i.id === a.itemId)
                          ?.figureArea
                      }
                          onShowDrawing={() => openSide("drawing")}
                        />
                      ))}
                    </dl>
                  </section>
                ))}
                {result.memo && (
                  <section>
                    <h2 className="sticky top-0 z-10 border-b bg-neutral-100 px-3 py-1.5 text-sm font-bold">メモ</h2>
                    <p className="whitespace-pre-wrap break-words px-3 py-2 text-sm">{result.memo}</p>
                  </section>
                )}
              </div>
            )}
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}

function ReviewItem({
  answer: a,
  review,
  annotations,
  questionUrl,
  figureArea,
  onShowDrawing,
}: {
  answer: ResultAnswer;
  review: boolean;
  annotations: Annotations;
  questionUrl: string;
  figureArea?: FigureArea;
  onShowDrawing: () => void;
}) {
  const empty = a.text.trim() === "";
  return (
    <div className={cn("border-l-4 px-3 py-2", review ? "border-amber-400 bg-amber-50/60" : "border-transparent")}>
      <dt className="flex items-baseline gap-2 text-xs text-neutral-600">
        {review && <Bookmark className="size-3 self-center text-amber-500" fill="currentColor" aria-label="後で見直す" />}
        <span className="font-medium text-neutral-800">{a.label}</span>
        {a.type === "textarea" && <span className="tabular-nums">{a.charCount}字</span>}
      </dt>
      <dd className="mt-0.5 text-sm">
        {a.type === "diagram" && figureArea ? (
          <div>
            <p className="mb-1 text-xs text-neutral-700">
              この図の線：{linesInArea(annotations.lines, figureArea).length}本{" "}
              <button type="button" onClick={onShowDrawing} className="text-blue-700 underline">
                問題冊子で見る
              </button>
            </p>
            <PdfFigure
              url={questionUrl}
              area={figureArea}
              zoom={100}
              renderOverlay={(p, size) => (
                <AnnotationLayer page={p} width={size.width} height={size.height} annotations={annotations} />
              )}
            />
          </div>
        ) : a.type === "diagram" ? (
          <span className="text-neutral-700">
            図に描く設問。描いた線は全体で{annotations.lines.length}本。{" "}
            <button type="button" onClick={onShowDrawing} className="text-blue-700 underline">
              描いた図を見る
            </button>
            （解答例と並べて見られます）
          </span>
        ) : empty ? (
          <span className="rounded bg-red-50 px-1.5 text-red-700">未解答</span>
        ) : a.keys && a.keys.some((l) => l.attributes.some((x) => x.pk || x.fk)) ? (
          <KeyLinesView lines={a.keys} />
        ) : (
          <span className="whitespace-pre-wrap break-words">{a.text}</span>
        )}
      </dd>
    </div>
  );
}
