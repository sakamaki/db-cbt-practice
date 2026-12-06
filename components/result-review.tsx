"use client";

import Link from "next/link";
import { useState } from "react";
import { cn } from "cn";
import { Bookmark } from "lucide-react";
import { AnnotationLayer } from "@/components/annotation-layer";
import { AppHeader } from "@/components/app-header";
import { KeyLinesView } from "@/components/key-notation";
import { PdfViewer } from "@/components/pdf-viewer";
import { Button } from "@/components/ui/button";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { ZoomSlider } from "@/components/zoom-slider";
import { EMPTY_ANNOTATIONS } from "@/lib/annotations";
import { answerKey, formatDuration } from "@/lib/answers";
import { fileUrl } from "@/lib/data";
import type { CatalogExam, ExamResult, ResultAnswer } from "@/lib/types";

const DOCS = [
  { key: "answer", label: "解答例" },
  { key: "question", label: "問題冊子" },
  { key: "comment", label: "採点講評" },
] as const;

type DocKey = (typeof DOCS)[number]["key"];

export function ResultReview({ result, exam }: { result: ExamResult; exam: CatalogExam }) {
  const [doc, setDoc] = useState<DocKey>("answer");
  const [zoom, setZoom] = useState(100);
  const annotations = result.annotations ?? EMPTY_ANNOTATIONS;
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
          {new Date(result.finishedAt).toLocaleString("ja-JP")} 終了 ／ かかった時間{" "}
          {formatDuration(result.elapsedSeconds)}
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
          <div className="h-full overflow-y-auto pb-16">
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
                      lineCount={annotations.lines.length}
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
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}

function ReviewItem({ answer: a, review, lineCount }: { answer: ResultAnswer; review: boolean; lineCount: number }) {
  const empty = a.text.trim() === "";
  return (
    <div className={cn("border-l-4 px-3 py-2", review ? "border-amber-400 bg-amber-50/60" : "border-transparent")}>
      <dt className="flex items-baseline gap-2 text-xs text-neutral-600">
        {review && <Bookmark className="size-3 self-center text-amber-500" fill="currentColor" aria-label="後で見直す" />}
        <span className="font-medium text-neutral-800">{a.label}</span>
        {a.type === "textarea" && <span className="tabular-nums">{a.charCount}字</span>}
      </dt>
      <dd className="mt-0.5 text-sm">
        {a.type === "diagram" ? (
          <span className="text-neutral-700">
            図に描く設問。描いた線は全体で{lineCount}本（左を「問題冊子」にすると重ねて見られます）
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
