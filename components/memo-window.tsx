"use client";

import { useRef, useState } from "react";
import { FloatingWindow, type WindowRect } from "@/components/floating-window";
import { HighlightTextarea, type HighlightTextareaHandle } from "@/components/highlight-textarea";

type Props = {
  text: string;
  onTextChange: (text: string) => void;
  rect: WindowRect;
  onRectChange: (rect: WindowRect) => void;
  onClose: () => void;
};

function countMatches(text: string, query: string): number {
  if (!query) return 0;
  let n = 0;
  for (let i = text.indexOf(query); i >= 0; i = text.indexOf(query, i + query.length)) n++;
  return n;
}

/**
 * メモ。カット・コピー・ペーストはブラウザの標準の操作（Ctrl+X / C / V、右クリック）で行う。
 * 検索で一致した箇所は黄色で強調し、「前」「次」で順に移動する。
 */
export function MemoWindow({ text, onTextChange, rect, onRectChange, onClose }: Props) {
  const areaRef = useRef<HighlightTextareaHandle>(null);
  const [query, setQuery] = useState("");
  const [current, setCurrent] = useState(-1);

  const count = countMatches(text, query);
  const shown = count === 0 ? -1 : Math.min(current, count - 1);

  const go = (delta: number) => {
    if (count === 0) return;
    const next = shown < 0 ? (delta > 0 ? 0 : count - 1) : (shown + delta + count) % count;
    setCurrent(next);
    // 強調の層が描き直されてからスクロールする
    requestAnimationFrame(() => areaRef.current?.scrollToMatch(next));
  };

  return (
    <FloatingWindow title="メモ" rect={rect} onRectChange={onRectChange} onClose={onClose} minWidth={300}>
      <div className="flex h-full flex-col">
        <div className="flex shrink-0 items-center gap-1 border-b px-2 py-1 text-xs">
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCurrent(-1);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                go(e.shiftKey ? -1 : 1);
              }
            }}
            placeholder="メモ内を検索"
            className="h-6 min-w-0 flex-1 rounded border px-1.5 outline-none focus:border-blue-600"
            aria-label="メモ内を検索"
          />
          <button type="button" onClick={() => go(-1)} className="h-6 rounded border px-1.5 hover:bg-neutral-100" disabled={count === 0}>
            前
          </button>
          <button type="button" onClick={() => go(1)} className="h-6 rounded border px-1.5 hover:bg-neutral-100" disabled={count === 0}>
            次
          </button>
          <span className="w-14 text-right tabular-nums text-neutral-600">
            {query ? (count === 0 ? "なし" : shown < 0 ? `${count}件` : `${shown + 1}/${count}件`) : ""}
          </span>
        </div>
        <HighlightTextarea
          ref={areaRef}
          value={text}
          onChange={onTextChange}
          query={query}
          current={shown}
          className="min-h-0 flex-1"
          aria-label="メモ"
        />
      </div>
    </FloatingWindow>
  );
}
