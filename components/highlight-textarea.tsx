"use client";

import { forwardRef, useImperativeHandle, useRef } from "react";
import { cn } from "cn";

export type HighlightTextareaHandle = {
  /** n 番目（0始まり）の一致箇所が見えるようにスクロールする */
  scrollToMatch: (n: number) => void;
};

type Props = {
  value: string;
  onChange: (value: string) => void;
  /** 強調する語。空なら強調しない */
  query: string;
  /** 今の一致箇所（0始まり）。ほかの一致箇所より濃く強調する */
  current?: number;
  className?: string;
  id?: string;
  disabled?: boolean;
  "aria-label"?: string;
};

/**
 * 検索で一致した箇所を黄色で強調する textarea。
 * 透明な textarea の下に、同じ文字を同じ折り返しで並べた層を置き、一致箇所に色を付ける。
 * 検索しても textarea にフォーカスを移さないので、検索欄で Enter を押し続けても本文は変わらない。
 */
export const HighlightTextarea = forwardRef<HighlightTextareaHandle, Props>(function HighlightTextarea(
  { value, onChange, query, current = -1, className, id, disabled, "aria-label": ariaLabel },
  ref,
) {
  const taRef = useRef<HTMLTextAreaElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);

  useImperativeHandle(ref, () => ({
    scrollToMatch(n: number) {
      const mark = mirrorRef.current?.querySelectorAll("mark")[n] as HTMLElement | undefined;
      const ta = taRef.current;
      if (!mark || !ta) return;
      const top = mark.offsetTop - ta.clientHeight / 3;
      ta.scrollTop = Math.max(0, top);
      if (mirrorRef.current) mirrorRef.current.scrollTop = ta.scrollTop;
    },
  }));

  const parts: React.ReactNode[] = [];
  if (query) {
    let pos = 0;
    let n = 0;
    for (;;) {
      const i = value.indexOf(query, pos);
      if (i < 0) break;
      parts.push(value.slice(pos, i));
      parts.push(
        <mark key={i} className={cn("rounded-sm text-transparent", n === current ? "bg-orange-400" : "bg-yellow-300")}>
          {query}
        </mark>,
      );
      pos = i + query.length;
      n++;
    }
    parts.push(value.slice(pos));
  } else {
    parts.push(value);
  }

  // 本文と強調の層で、文字の大きさ・行の高さ・余白・折り返しをそろえる
  const shared = "whitespace-pre-wrap break-words p-2 font-sans text-sm leading-5 [overflow-y:scroll]";

  return (
    <div className={cn("relative", className)}>
      <div ref={mirrorRef} aria-hidden className={cn(shared, "pointer-events-none absolute inset-0 overflow-hidden text-transparent")}>
        {parts}
        {/* 最後の改行の高さをそろえる */}
        {"​"}
      </div>
      <textarea
        ref={taRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onScroll={(e) => {
          if (mirrorRef.current) mirrorRef.current.scrollTop = e.currentTarget.scrollTop;
        }}
        spellCheck={false}
        id={id}
        disabled={disabled}
        aria-label={ariaLabel}
        className={cn(shared, "absolute inset-0 h-full w-full resize-none bg-transparent outline-none")}
      />
    </div>
  );
});
