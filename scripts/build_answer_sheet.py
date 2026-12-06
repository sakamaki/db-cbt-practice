#!/usr/bin/env python3
"""解答例PDFから、解答欄の定義の下書き data/answer-sheets/<試験ID>.draft.json を作る。

使い方: python3 scripts/build_answer_sheet.py 2025r07a_db_pm1

- 問・設問・小問・枝（(a)(b)）・空欄記号の骨組みを、解答例PDFの文字から推定する。
- 欄の種類は推定なので、問題冊子の設問ページを見て人が直す。直したものを
  data/answer-sheets/<試験ID>.json として保存する（下書きは上書きされても構わない）。
- 下書きの各欄には、見直しの手がかりとして解答例の文字を answer に入れる。確定版には残さない。
"""
import json, re, subprocess, sys, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG = ROOT / "data" / "catalog.json"
OUT_DIR = ROOT / "data" / "answer-sheets"

KANA = (
    "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン"
    "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん"
)
LINE_RE = re.compile(
    r"^\s*(?:設問\s?(?P<q>\d+))?\s*(?:\((?P<sub>\d+)\))?\s*(?:\((?P<br>[a-z])\))?\s*"
    r"(?:(?P<sym>[" + KANA + r"]|[a-z])(?=\s))?\s*(?P<rest>.*)$"
)


def layout_text(path: Path) -> str:
    out = subprocess.run(["pdftotext", "-layout", str(path), "-"], capture_output=True, check=True).stdout
    return unicodedata.normalize("NFKC", out.decode("utf-8", "replace"))


def split_questions(text: str):
    parts = re.split(r"(?m)^\s*問\s?([1-9])\s*$", text)
    return [(int(parts[i]), parts[i + 1]) for i in range(1, len(parts), 2)]


def answer_body(block: str) -> list[str]:
    # 「設問 解答例・解答の要点 備考」の見出しより後ろだけを使う
    m = re.search(r"設問\s+解答例", block)
    lines = block[m.end():].splitlines() if m else block.splitlines()
    drop = re.compile(r"(©|\d+/\d+\s*$|^\s*$)")
    return [l for l in lines if not drop.search(l)]


def build_items(lines):
    items, q, sub, br = [], None, None, None
    pending = None  # 記号のない小問。続く行を見て種類を決める

    def label():
        s = f"設問{q}" if q else "設問"  # q == 0: 設問が一つだけで番号がない
        if sub: s += f" ({sub})"
        if br: s += f" ({br})"
        return s

    def flush():
        nonlocal pending
        if pending:
            body = pending["body"]
            short = [t for t in body if len(t) <= 8]
            # 短い語が多数ばらばらに並ぶ → 図（概念データモデル）とみなす
            if len(body) >= 4 and len(short) / len(body) > 0.7:
                pending["item"]["type"] = "diagram"
            else:
                joined = "".join(body)
                pending["item"]["type"] = "textarea" if len(joined) > 20 else "text"
            pending["item"]["answer"] = " / ".join(body)
            items.append(pending["item"])
            pending = None

    for raw in lines:
        m = LINE_RE.match(raw)
        g = m.groupdict()
        new_head = g["q"] or g["sub"] or g["br"]
        if new_head or g["sym"]:
            flush()
            if g["q"]:
                q, sub, br = int(g["q"]), None, None
            if g["sub"]:
                sub, br = int(g["sub"]), None
            if g["br"]:
                br = g["br"]
            if q is None:
                # 設問が一つだけの問では「設問N」が書かれず「(1)」から始まる
                if not g["sub"]:
                    continue
                q = 0
            if g["sym"]:
                ans = g["rest"].strip()
                item = {"id": "", "label": f"{label()} {g['sym']}", "symbol": g["sym"], "type": "text"}
                # 属性名をカンマで並べた解答は関係スキーマの空欄 → 主キー・外部キーの印を付ける
                if "," in ans and "。" not in ans:
                    item["keyNotation"] = True
                item["answer"] = ans
                items.append(item)
                continue
            item = {"id": "", "label": label(), "type": None}
            pending = {"item": item, "body": [t for t in re.split(r"\s{2,}", g["rest"].strip()) if t]}
        elif pending is not None:
            pending["body"] += [t for t in re.split(r"\s{2,}", raw.strip()) if t]
    flush()
    for it in items:
        it["id"] = re.sub(r"[^0-9a-zA-Z" + KANA + r"]+", "-", it["label"].replace("設問", "")).strip("-")
    return items


def main():
    exam_id = sys.argv[1]
    exam = next(e for e in json.loads(CATALOG.read_text())["exams"] if e["id"] == exam_id)
    text = layout_text(ROOT / exam["files"]["answer"])
    themes = {q["no"]: q["theme"] for q in exam["questions"]}
    sheet = {
        "examId": exam_id,
        "status": "draft",
        "questions": [
            {"no": no, "theme": themes.get(no), "items": build_items(answer_body(block))}
            for no, block in split_questions(text)
        ],
    }
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out = OUT_DIR / f"{exam_id}.draft.json"
    out.write_text(json.dumps(sheet, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {out.relative_to(ROOT)}", file=sys.stderr)


if __name__ == "__main__":
    main()
