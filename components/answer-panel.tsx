"use client";

import { cn } from "cn";
import { Textarea } from "@/components/ui/textarea";
import { KeyChips } from "@/components/key-notation";
import { answerKey, countChars } from "@/lib/answers";
import type { AnswerItem, AnswerSheetQuestion, AnswerValue, Answers } from "@/lib/types";

type Props = {
  questions: AnswerSheetQuestion[];
  answers: Answers;
  onChange: (key: string, value: AnswerValue) => void;
  disabled?: boolean;
};

export function AnswerPanel({ questions, answers, onChange, disabled }: Props) {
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
}: {
  fieldId: string;
  item: AnswerItem;
  value: AnswerValue;
  onChange: (v: AnswerValue) => void;
  disabled?: boolean;
}) {
  const inputId = `answer-${fieldId}`;
  const setText = (text: string) => onChange({ ...value, text });

  return (
    <div id={`item-${fieldId}`} className="scroll-mt-10">
      <div className="mb-1 flex items-baseline gap-2">
        <label htmlFor={inputId} className="text-sm font-medium">
          {item.label}
        </label>
        {item.hint && <span className="text-xs text-neutral-600">（{item.hint}）</span>}
        {item.keyNotation && (
          <span className="text-xs text-neutral-500">下線あり（属性を「，」で区切って入力）</span>
        )}
      </div>
      {item.note && <p className="mb-1 text-xs text-neutral-600">※ {item.note}</p>}

      {item.type === "diagram" && (
        <p className="rounded border border-dashed bg-neutral-50 px-3 py-2 text-sm text-neutral-700">
          問題冊子の{item.figure ?? "図"}に、欠落しているリレーションシップを描いて答えます（線ツールは後で作ります）。
        </p>
      )}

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
          <Textarea
            id={inputId}
            value={value.text}
            disabled={disabled}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            className="min-h-20 resize-y rounded bg-white text-sm shadow-none"
          />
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
