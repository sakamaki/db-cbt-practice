"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { AnswerSheetQuestion } from "@/lib/types";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  questions: AnswerSheetQuestion[];
  requiredCount: number;
  selected: number[];
  /** 「選択」を押したときだけ呼ぶ。閉じただけなら反映しない */
  onSelect: (selected: number[]) => void;
};

export function QuestionSelectDialog(props: Props) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      {/* 開くたびに、確定済みの選択から始める */}
      {props.open && <QuestionSelectBody {...props} />}
    </Dialog>
  );
}

function QuestionSelectBody({ questions, requiredCount, selected, onSelect }: Props) {
  const [draft, setDraft] = useState<number[]>(selected);
  const [message, setMessage] = useState<string | null>(null);

  const toggle = (no: number, checked: boolean) => {
    setMessage(null);
    setDraft((d) => (checked ? [...d, no].sort((a, b) => a - b) : d.filter((n) => n !== no)));
  };

  const submit = () => {
    if (draft.length > requiredCount) {
      setMessage(`選べるのは${requiredCount}問までです。選び直してください。`);
      return;
    }
    onSelect(draft);
  };

  return (
    <DialogContent className="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>問題選択</DialogTitle>
        <DialogDescription>
          解答する問題を選んで「選択」を押してください。（{draft.length} / {requiredCount}問）
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-2">
        {questions.map((q) => {
          const id = `select-q-${q.no}`;
          return (
            <label
              key={q.no}
              htmlFor={id}
              className="flex cursor-pointer items-center gap-3 rounded border px-3 py-2 hover:bg-neutral-50"
            >
              <Checkbox
                id={id}
                checked={draft.includes(q.no)}
                onCheckedChange={(c) => toggle(q.no, c === true)}
              />
              <span className="text-sm font-medium">問{q.no}</span>
              <span className="text-sm text-neutral-700">{q.theme ?? ""}</span>
            </label>
          );
        })}
      </div>
      {message && <p className="text-sm text-red-700">{message}</p>}
      <DialogFooter>
        <Button onClick={submit}>選択</Button>
      </DialogFooter>
    </DialogContent>
  );
}
