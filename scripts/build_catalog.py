#!/usr/bin/env python3
"""programs/ 配下の過去問PDFから、問題選択用のカタログ data/catalog.json を作る。

- 年度・科目・ファイルの組み合わせは、ファイル名から決める。
- 大問の数と題材は、解答例PDF（文字情報あり）の「問１」「出題趣旨」から取る。
  題材は出題趣旨の「本問では，〜を題材として」の「〜」の部分。
"""
import json, re, subprocess, sys, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROGRAMS = ROOT / "programs"
OUT = ROOT / "data" / "catalog.json"

ERA = {"h": "平成", "r": "令和"}
SUBJECT = {
    "pm1": {"subject": "B-1", "legacy_name": "午後Ⅰ", "minutes": 90, "answer_count": 2},
    "pm2": {"subject": "B-2", "legacy_name": "午後Ⅱ", "minutes": 120, "answer_count": 1},
}
NAME_RE = re.compile(r"^(\d{4})([hr])(\d{2})([a-z]+)_db_(pm[12])_(qs|ans|cmnt)\.pdf$")
KIND = {"qs": "question", "ans": "answer", "cmnt": "comment"}


def pdf_text(path: Path) -> str:
    out = subprocess.run(["pdftotext", str(path), "-"], capture_output=True, check=True).stdout
    return unicodedata.normalize("NFKC", out.decode("utf-8", "replace"))


def parse_questions(ans_text: str):
    # 「問1」の見出しで区切る（NFKC 正規化で全角数字は半角になる）
    parts = re.split(r"(?m)^\s*問\s?([1-9])\s*$", ans_text)
    questions = []
    for i in range(1, len(parts), 2):
        no = int(parts[i])
        body = re.sub(r"\s+", "", parts[i + 1])
        m = re.search(r"本問では,(.{1,60}?)を(?:題材|例)(?:に|と(?:して|し)),", body)
        if not m:
            # 「本問では」の後に題材がない年度は、出題趣旨の冒頭の「〜を題材に」を探す
            m = re.search(r"([^,。]{1,60}?)を(?:題材|例)(?:に|と(?:して|し)),", body[:400])
        questions.append({"no": no, "theme": m.group(1) if m else None})
    # 同じ番号が重複した場合は最初のものを使う
    seen, uniq = set(), []
    for q in questions:
        if q["no"] not in seen:
            seen.add(q["no"]); uniq.append(q)
    return sorted(uniq, key=lambda q: q["no"])


def main():
    exams = {}
    for f in sorted(PROGRAMS.rglob("*.pdf")):
        m = NAME_RE.match(f.name)
        if not m:
            continue
        year, era, era_year, term, pm, kind = m.groups()
        key = f"{year}{era}{era_year}{term}_db_{pm}"
        e = exams.setdefault(key, {
            "id": key,
            "year": int(year),
            "era_label": f"{ERA[era]}{int(era_year)}年度" if not (era == 'h' and era_year == '31') else "平成31年度（令和元年度）",
            "exam": "データベーススペシャリスト試験",
            **SUBJECT[pm],
            "files": {},
            "questions": [],
        })
        e["files"][KIND[kind]] = f.relative_to(ROOT).as_posix()

    for e in exams.values():
        ans = e["files"].get("answer")
        if ans:
            e["questions"] = parse_questions(pdf_text(ROOT / ans))
        e["question_count"] = len(e["questions"])

    catalog = {
        "version": 1,
        "description": "問題選択画面で使う過去問の一覧。scripts/build_catalog.py で programs/ から生成する。",
        "exams": sorted(exams.values(), key=lambda e: (-e["year"], e["subject"])),
    }
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)}: {len(exams)} exams", file=sys.stderr)


if __name__ == "__main__":
    main()
