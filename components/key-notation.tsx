"use client";

import { cn } from "cn";
import { keyMarkId, parseKeyLines } from "@/lib/answers";
import type { KeyMarks } from "@/lib/types";

/** 主キーは実線、外部キーは破線の下線で表示する（両方なら二重） */
export function KeyAttribute({ name, pk, fk }: { name: string; pk: boolean; fk: boolean }) {
  return (
    <span
      className={cn(
        "whitespace-nowrap",
        pk && "underline decoration-solid decoration-1 underline-offset-2",
        fk && "border-b border-dashed border-current pb-[3px]",
        pk && fk && "pb-[6px]",
      )}
    >
      {name}
    </span>
  );
}

/** 入力から取り出した属性ごとのチップ。チップの「主」「外」で印を切り替える */
export function KeyChips({
  text,
  marks,
  onChange,
}: {
  text: string;
  marks: KeyMarks;
  onChange?: (marks: KeyMarks) => void;
}) {
  const lines = parseKeyLines(text).filter((l) => l.relation || l.attributes.length > 0);
  if (lines.length === 0) return null;

  const toggle = (id: string, kind: "pk" | "fk") => {
    const cur = marks[id] ?? { pk: false, fk: false };
    onChange?.({ ...marks, [id]: { ...cur, [kind]: !cur[kind] } });
  };

  // parseKeyLines の行番号を保つため、元の行番号で数え直す
  const allLines = parseKeyLines(text);
  return (
    <div className="space-y-1.5">
      {allLines.map((line, li) => {
        if (!line.relation && line.attributes.length === 0) return null;
        return (
          <div key={li} className="flex flex-wrap items-center gap-1.5 text-sm">
            {line.relation && <span className="font-medium">{line.relation}（</span>}
            {line.attributes.map((name, ai) => {
              const id = keyMarkId(li, name);
              const m = marks[id] ?? { pk: false, fk: false };
              return (
                <span
                  key={`${name}-${ai}`}
                  className="inline-flex items-center gap-1 rounded border bg-white py-0.5 pl-2 pr-1"
                >
                  <KeyAttribute name={name} pk={m.pk} fk={m.fk} />
                  {onChange && (
                    <>
                      <ToggleButton active={m.pk} onClick={() => toggle(id, "pk")} title="主キー（実線の下線）">
                        主
                      </ToggleButton>
                      <ToggleButton active={m.fk} onClick={() => toggle(id, "fk")} title="外部キー（破線の下線）">
                        外
                      </ToggleButton>
                    </>
                  )}
                </span>
              );
            })}
            {line.relation && <span className="font-medium">）</span>}
          </div>
        );
      })}
    </div>
  );
}

function ToggleButton({
  active,
  onClick,
  title,
  children,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-5 w-5 rounded text-[11px] leading-none",
        active ? "bg-blue-700 text-white" : "bg-neutral-100 text-neutral-500 hover:bg-neutral-200",
      )}
    >
      {children}
    </button>
  );
}

/** 結果の表示用：行ごとに関係名と下線付きの属性を並べる */
export function KeyLinesView({
  lines,
}: {
  lines: { relation: string | null; attributes: { name: string; pk: boolean; fk: boolean }[] }[];
}) {
  return (
    <div className="space-y-1 text-sm">
      {lines.map((line, i) => (
        <div key={i} className="leading-7">
          {line.relation && <span>{line.relation}（</span>}
          {line.attributes.map((a, j) => (
            <span key={j}>
              {j > 0 && "，"}
              <KeyAttribute {...a} />
            </span>
          ))}
          {line.relation && <span>）</span>}
        </div>
      ))}
    </div>
  );
}
