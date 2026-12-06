"use client";

import { cn } from "cn";
import { Bookmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { AnswerSheetQuestion } from "@/lib/types";
import { answerKey } from "@/lib/answers";

export type ItemStatus = { answered: boolean; review: boolean; current: boolean };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  questions: AnswerSheetQuestion[];
  statusOf: (key: string) => ItemStatus;
  onJump: (key: string) => void;
};

/** 解答状況の一覧。欄を選ぶと、その欄まで解答欄をスクロールする */
export function AnswerStatusDialog({ open, onOpenChange, questions, statusOf, onJump }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85%] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>解答状況</DialogTitle>
          <DialogDescription>欄を選ぶと、その欄に移動します。</DialogDescription>
        </DialogHeader>
        {questions.length === 0 && <p className="text-sm">解答する問題が選ばれていません。</p>}
        {questions.map((q) => (
          <section key={q.no} className="space-y-1.5">
            <h3 className="text-sm font-bold">
              問{q.no}
              {q.theme && <span className="ml-2 font-normal text-neutral-700">{q.theme}</span>}
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {q.items.map((item) => {
                const key = answerKey(q.no, item.id);
                return (
                  <StatusChip
                    key={key}
                    label={item.label.replace(/^設問/, "")}
                    status={statusOf(key)}
                    onClick={() => onJump(key)}
                  />
                );
              })}
            </div>
          </section>
        ))}
        <div className="flex flex-wrap items-center gap-3 border-t pt-3 text-xs">
          <span className="text-neutral-600">凡例</span>
          <StatusChip label="未解答" status={{ answered: false, review: false, current: false }} />
          <StatusChip label="解答済み" status={{ answered: true, review: false, current: false }} />
          <StatusChip label="後で見直す" status={{ answered: false, review: true, current: false }} />
          <StatusChip label="解答中" status={{ answered: false, review: false, current: true }} />
          <span className="flex-1" />
          <Button size="sm" variant="outline" onClick={() => onOpenChange(false)}>
            閉じる
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function StatusChip({ label, status, onClick }: { label: string; status: ItemStatus; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={cn(
        "flex items-center gap-1 rounded border px-2 py-1 text-xs disabled:cursor-default",
        status.current
          ? "border-blue-700 bg-blue-600 text-white"
          : status.answered
            ? "border-emerald-700 bg-emerald-600 text-white"
            : "bg-white hover:bg-neutral-50",
      )}
    >
      {label}
      {status.review && <Bookmark className="size-3 text-amber-400" fill="currentColor" />}
    </button>
  );
}
