"use client";

import { Search, X } from "lucide-react";
import { useRef, useState } from "react";
import { cn } from "cn";
import { HighlightTextarea, type HighlightTextareaHandle } from "@/components/highlight-textarea";

function countMatches(text: string, query: string): number {
  if (!query) return 0;
  let n = 0;
  for (let i = text.indexOf(query); i >= 0; i = text.indexOf(query, i + query.length)) n++;
  return n;
}

type Props = {
  value: string;
  onChange: (value: string) => void;
  /** true なら検索欄をいつも出す（メモ）。false なら虫眼鏡のボタンで開く（解答欄） */
  searchAlwaysOpen?: boolean;
  /** 本文の欄の大きさ */
  areaClassName?: string;
  className?: string;
  id?: string;
  disabled?: boolean;
  "aria-label"?: string;
};

/**
 * 検索できる複数行の入力欄。一致した箇所を黄色、今の箇所を橙色で強調し、「前」「次」で移る。
 * カット・コピー・ペーストはブラウザの標準の操作で行う。
 */
export function SearchableTextarea({
  value,
  onChange,
  searchAlwaysOpen = false,
  areaClassName,
  className,
  id,
  disabled,
  "aria-label": ariaLabel,
}: Props) {
  const areaRef = useRef<HighlightTextareaHandle>(null);
  const [open, setOpen] = useState(searchAlwaysOpen);
  const [query, setQuery] = useState("");
  const [current, setCurrent] = useState(-1);

  const activeQuery = open ? query : "";
  const count = countMatches(value, activeQuery);
  const shown = count === 0 ? -1 : Math.min(current, count - 1);

  const go = (delta: number) => {
    if (count === 0) return;
    const next = shown < 0 ? (delta > 0 ? 0 : count - 1) : (shown + delta + count) % count;
    setCurrent(next);
    // 強調の層が描き直されてからスクロールする
    requestAnimationFrame(() => areaRef.current?.scrollToMatch(next));
  };

  const close = () => {
    setOpen(false);
    setQuery("");
    setCurrent(-1);
  };

  return (
    <div className={cn("flex flex-col", className)}>
      {open ? (
        <div className="flex shrink-0 items-center gap-1 px-1 py-1 text-xs">
          <input
            data-search
            value={query}
            autoFocus={!searchAlwaysOpen}
            onChange={(e) => {
              setQuery(e.target.value);
              setCurrent(-1);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                go(e.shiftKey ? -1 : 1);
              } else if (e.key === "Escape" && !searchAlwaysOpen) {
                close();
              }
            }}
            placeholder="検索"
            className="h-6 min-w-0 flex-1 rounded border bg-white px-1.5 outline-none focus:border-blue-600"
            aria-label={ariaLabel ? `${ariaLabel}を検索` : "検索"}
          />
          <button type="button" onClick={() => go(-1)} className="h-6 rounded border bg-white px-1.5 hover:bg-neutral-100" disabled={count === 0}>
            前
          </button>
          <button type="button" onClick={() => go(1)} className="h-6 rounded border bg-white px-1.5 hover:bg-neutral-100" disabled={count === 0}>
            次
          </button>
          <span className="w-14 text-right tabular-nums text-neutral-600">
            {query ? (count === 0 ? "なし" : shown < 0 ? `${count}件` : `${shown + 1}/${count}件`) : ""}
          </span>
          {!searchAlwaysOpen && (
            <button type="button" onClick={close} className="rounded p-0.5 text-neutral-500 hover:bg-neutral-200" aria-label="検索を閉じる">
              <X className="size-3.5" />
            </button>
          )}
        </div>
      ) : null}
      <div className="relative min-h-0 flex-1">
        <HighlightTextarea
          ref={areaRef}
          value={value}
          onChange={onChange}
          query={activeQuery}
          current={shown}
          id={id}
          disabled={disabled}
          aria-label={ariaLabel}
          className={cn("h-full", areaClassName)}
        />
        {!open && !disabled && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            title="この欄の中を検索"
            aria-label="この欄の中を検索"
            className="absolute right-4 top-1 rounded bg-white/80 p-0.5 text-neutral-400 hover:text-neutral-800"
          >
            <Search className="size-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
