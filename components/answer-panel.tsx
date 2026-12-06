"use client";

import { cn } from "cn";
import { Bookmark } from "lucide-react";
import { SearchableTextarea } from "@/components/searchable-textarea";
import { KeyChips } from "@/components/key-notation";
import { answerKey, countChars } from "@/lib/answers";
import type { AnswerItem, AnswerSheetQuestion, AnswerValue, Answers } from "@/lib/types";
import type { ReactNode } from "react";

type Props = {
  questions: AnswerSheetQuestion[];
  answers: Answers;
  onChange: (key: string, value: AnswerValue) => void;
  disabled?: boolean;
  /** 後で見直すの印が付いた欄のキー */
  reviewKeys: string[];
  onToggleReview: (key: string) => void;
  /** 解答中の欄のキー */
  currentKey: string | null;
  onFocusItem: (key: string) => void;
  /** diagram の欄に出す、描いた線の本数（図の範囲が分かる欄はその図の中の線だけ） */
  lineCountOf: (item: AnswerItem) => number;
  /** diagram の欄に、問題冊子から切り出した図を出す（figureArea がある欄だけ） */
  renderFigure?: (item: AnswerItem, key: string) => ReactNode;
};

export function AnswerPanel({
  questions,
  answers,
  onChange,
  disabled,
  reviewKeys,
  onToggleReview,
  currentKey,
  onFocusItem,
  lineCountOf,
  renderFigure,
}: Props) {
  return (
    <div className="space-y-6">
      {questions.map((q) => (
        <section key={q.no} id={`q-${q.no}`}>
          <h2 className="sticky top-0 z-10 border-b bg-neutral-100 px-3 py-1.5 text-sm font-bold">
            問{q.no}
            {q.theme && <span className="ml-2 font-normal">{q.theme}</span>}
          </h2>
          <div className="space-y-4 px-3 pt-3">
            {q.items.map((item) => {
              const key = answerKey(q.no, item.id);
              return (
                <AnswerField
                  key={key}
                  fieldId={key}
                  item={item}
                  value={answers[key] ?? { text: "" }}
                  onChange={(v) => onChange(key, v)}
                  disabled={disabled}
                  review={reviewKeys.includes(key)}
                  onToggleReview={() => onToggleReview(key)}
                  current={currentKey === key}
                  onFocus={() => onFocusItem(key)}
                  lineCount={lineCountOf(item)}
                  figure={item.figureArea && renderFigure ? renderFigure(item, key) : null}
                />
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

function AnswerField({
  fieldId,
  item,
  value,
  onChange,
  disabled,
  review,
  onToggleReview,
  current,
  onFocus,
  lineCount,
  figure,
}: {
  fieldId: string;
  item: AnswerItem;
  value: AnswerValue;
  onChange: (v: AnswerValue) => void;
  disabled?: boolean;
  review: boolean;
  onToggleReview: () => void;
  current: boolean;
  onFocus: () => void;
  lineCount: number;
  figure: ReactNode;
}) {
  const inputId = `answer-${fieldId}`;
  const setText = (text: string) => onChange({ ...value, text });

  return (
    <div
      id={`item-${fieldId}`}
      className={cn(
        "-ml-3 scroll-mt-10 border-l-4 pl-2",
        current ? "border-blue-600" : review ? "border-amber-400" : "border-transparent",
      )}
      onFocusCapture={onFocus}
      onPointerDownCapture={onFocus}
    >
      <div className="mb-1 flex items-baseline gap-2">
        <button
          type="button"
          onClick={onToggleReview}
          aria-pressed={review}
          title={review ? "後で見直すの印を外す" : "後で見直す"}
          className={cn(
            "self-center rounded p-0.5",
            review ? "text-amber-500" : "text-neutral-300 hover:text-neutral-500",
          )}
        >
          <Bookmark className="size-3.5" fill={review ? "currentColor" : "none"} />
        </button>
        <label htmlFor={inputId} className="text-sm font-medium">
          {item.label}
        </label>
        {item.hint && <span className="text-xs text-neutral-600">（{item.hint}）</span>}
        {item.keyNotation && (
          <span className="text-xs text-neutral-500">下線あり（属性を「，」で区切って入力）</span>
        )}
      </div>
      {item.note && <p className="mb-1 text-xs text-neutral-600">※ {item.note}</p>}

      {item.type === "diagram" &&
        (figure ? (
          <div>
            <p className="mb-1 text-xs text-neutral-600">
              {item.figure ?? "図"}を問題冊子から切り出して表示しています。ここで描いた線は問題冊子にも出ます。
              <span className="ml-1">（この図の線：{lineCount}本）</span>
            </p>
            {figure}
          </div>
        ) : (
          <p className="rounded border border-dashed bg-neutral-50 px-3 py-2 text-sm text-neutral-700">
            問題冊子の{item.figure ?? "図"}に、線ツールでリレーションシップを描いて答えます。
            <span className="ml-1 text-neutral-500">（描いた線：全体で{lineCount}本）</span>
          </p>
        ))}

      {item.type === "choice" && (
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby={inputId}>
          {(item.options ?? []).map((opt) => {
            const selected = value.text === opt;
            return (
              <button
                key={opt}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={disabled}
                onClick={() => setText(selected ? "" : opt)}
                className={cn(
                  "min-w-12 rounded border px-3 py-1 text-sm",
                  selected ? "border-blue-700 bg-blue-700 text-white" : "bg-white hover:bg-neutral-50",
                )}
              >
                {opt}
              </button>
            );
          })}
        </div>
      )}

      {item.type === "text" && (
        <input
          id={inputId}
          type="text"
          value={value.text}
          disabled={disabled}
          onChange={(e) => setText(e.target.value)}
          autoComplete="off"
          spellCheck={false}
          className="h-8 w-full rounded border bg-white px-2 text-sm outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 disabled:bg-neutral-100"
        />
      )}

      {item.type === "textarea" && (
        <div>
          {/* 右下をドラッグして縦に広げられる（resize-y） */}
          <div className="h-24 min-h-20 resize-y overflow-hidden rounded border bg-white focus-within:border-blue-600 focus-within:ring-1 focus-within:ring-blue-600">
            <SearchableTextarea
              id={inputId}
              value={value.text}
              onChange={setText}
              disabled={disabled}
              aria-label={item.label}
              className="h-full"
            />
          </div>
          <div className="mt-0.5 text-right text-xs tabular-nums text-neutral-600">
            {countChars(value.text)}字
          </div>
        </div>
      )}

      {item.keyNotation && (item.type === "text" || item.type === "textarea") && (
        <div className="mt-1.5">
          <KeyChips
            text={value.text}
            marks={value.keys ?? {}}
            onChange={disabled ? undefined : (keys) => onChange({ ...value, keys })}
          />
        </div>
      )}
    </div>
  );
}
