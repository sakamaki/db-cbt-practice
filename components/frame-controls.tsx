"use client";

import { Maximize, Minimize } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/native-select";
import { FRAME_SIZES, type FrameSizeKey, useFrame } from "@/lib/frame";

/** 画面の解像度の選択と、フルスクリーンの切り替え */
export function FrameControls() {
  const { sizeKey, setSizeKey, isFullscreen, toggleFullscreen, scale, fill } = useFrame();
  return (
    <div className="flex items-center gap-1.5">
      {/* ウィンドウいっぱいに描く画面では、解像度は関係ない */}
      {!fill && (
        <NativeSelect
          value={sizeKey}
          onChange={(e) => setSizeKey(e.target.value as FrameSizeKey)}
          className="h-7 text-xs"
          title={`解像度（表示倍率 ${Math.round(scale * 100)}%）`}
          aria-label="解像度"
        >
          {Object.keys(FRAME_SIZES).map((k) => (
            <option key={k} value={k}>
              {k.replace("x", "×")}
            </option>
          ))}
        </NativeSelect>
      )}
      <Button
        variant="outline"
        size="icon"
        className="size-7 text-neutral-800"
        onClick={toggleFullscreen}
        title={isFullscreen ? "フルスクリーンを終える" : "フルスクリーン"}
      >
        {isFullscreen ? <Minimize className="size-3.5" /> : <Maximize className="size-3.5" />}
      </Button>
    </div>
  );
}
