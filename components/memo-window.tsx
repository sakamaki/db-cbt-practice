"use client";

import { FloatingWindow, type WindowRect } from "@/components/floating-window";
import { SearchableTextarea } from "@/components/searchable-textarea";

type Props = {
  text: string;
  onTextChange: (text: string) => void;
  rect: WindowRect;
  onRectChange: (rect: WindowRect) => void;
  onClose: () => void;
};

/** メモ。検索欄をいつも出す */
export function MemoWindow({ text, onTextChange, rect, onRectChange, onClose }: Props) {
  return (
    <FloatingWindow title="メモ" rect={rect} onRectChange={onRectChange} onClose={onClose} minWidth={300}>
      <SearchableTextarea
        value={text}
        onChange={onTextChange}
        searchAlwaysOpen
        className="h-full"
        aria-label="メモ"
      />
    </FloatingWindow>
  );
}
