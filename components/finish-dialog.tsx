"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedCount: number;
  requiredCount: number;
  saving: boolean;
  error: string | null;
  onConfirm: () => void;
};

export function FinishDialog({ open, onOpenChange, selectedCount, requiredCount, saving, error, onConfirm }: Props) {
  const shortage = requiredCount - selectedCount;
  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>演習の終了</DialogTitle>
          <DialogDescription>演習を終了して、解答を保存します。よろしいですか。</DialogDescription>
        </DialogHeader>
        {shortage > 0 && (
          <p className="rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            解答する問題の選択が{shortage}問足りません（{selectedCount} / {requiredCount}問）。
            選ばれていない問題は採点されません。
          </p>
        )}
        {error && <p className="text-sm text-red-700">{error}</p>}
        <DialogFooter>
          <Button variant="outline" disabled={saving} onClick={() => onOpenChange(false)}>
            キャンセル
          </Button>
          <Button disabled={saving} onClick={onConfirm}>
            {saving ? "保存中…" : "OK"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
