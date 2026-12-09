#!/usr/bin/env python3
"""IPAの過去問題ページからデータベーススペシャリスト試験（午後Ⅰ・午後Ⅱ）のPDFを取得する。

取得元: https://www.ipa.go.jp/shiken/mondai-kaiotu/index.html
配置先: programs/<年度>/<IPAのファイル名>.pdf

- 引数なしの場合は data/catalog.json に登録されている全年度（2016〜2025年度）を対象にする。
- すでに配置済みの正常なPDFはスキップする（--force で上書き）。
- 通信には curl を使う（macOS 等で Python の SSL 証明書設定に依存しないようにするため）。
- ダウンロードしたPDFはリポジトリに含めず、外部に公開・再配布しないこと。
"""
import argparse
import json
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path
from urllib.parse import urljoin

ROOT = Path(__file__).resolve().parent.parent
PROGRAMS = ROOT / "programs"
CATALOG = ROOT / "data" / "catalog.json"

INDEX_URL = "https://www.ipa.go.jp/shiken/mondai-kaiotu/index.html"
YEAR_PAGE_RE = re.compile(r'href="([^"]*/mondai-kaiotu/(\d{4})[a-z]\d{2}\.html)"')
DB_PDF_RE = re.compile(r'href="([^"]*_db_pm[12]_(?:qs|ans|cmnt)\.pdf)"')


def require_curl() -> None:
    if shutil.which("curl") is None:
        sys.exit("エラー: curl が見つかりません。curl をインストールしてから再実行してください。")


def fetch_text(url: str) -> str:
    res = subprocess.run(
        ["curl", "-fsSL", "--retry", "2", "--connect-timeout", "15", url],
        capture_output=True,
        text=True,
    )
    if res.returncode != 0:
        raise RuntimeError(f"取得に失敗しました: {url}\n{res.stderr.strip()}")
    return res.stdout


def is_valid_pdf(path: Path) -> bool:
    if not path.is_file() or path.stat().st_size == 0:
        return False
    with path.open("rb") as f:
        return f.read(5) == b"%PDF-"


def download_pdf(url: str, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + ".part")
    try:
        res = subprocess.run(
            ["curl", "-fsSL", "--retry", "2", "--connect-timeout", "15", "-o", str(tmp), url],
            capture_output=True,
            text=True,
        )
        if res.returncode != 0:
            raise RuntimeError(f"ダウンロードに失敗しました: {url}\n{res.stderr.strip()}")
        if not is_valid_pdf(tmp):
            raise RuntimeError(f"取得したファイルが正しいPDFではありません: {url}")
        tmp.replace(dest)
    except Exception:
        if tmp.exists():
            tmp.unlink()
        raise


def catalog_years() -> list[int]:
    if not CATALOG.is_file():
        sys.exit(f"エラー: {CATALOG.relative_to(ROOT)} が見つかりません。--years で年度を指定してください。")
    data = json.loads(CATALOG.read_text(encoding="utf-8"))
    return sorted({int(exam["year"]) for exam in data.get("exams", [])}, reverse=True)


def check_catalog_files() -> int:
    if not CATALOG.is_file():
        print(f"エラー: {CATALOG.relative_to(ROOT)} が見つかりません。", file=sys.stderr)
        return 1
    data = json.loads(CATALOG.read_text(encoding="utf-8"))
    missing: list[str] = []
    invalid: list[str] = []
    total = 0
    for exam in data.get("exams", []):
        for rel in exam.get("files", {}).values():
            total += 1
            p = ROOT / rel
            if not p.exists():
                missing.append(rel)
            elif not is_valid_pdf(p):
                invalid.append(rel)

    ok = total - len(missing) - len(invalid)
    print(f"確認結果: {ok}/{total} ファイル正常（不足: {len(missing)}, 破損: {len(invalid)}）")
    for rel in missing:
        print(f"  [不足] {rel}")
    for rel in invalid:
        print(f"  [破損] {rel}")
    return 0 if not missing and not invalid else 1


def discover_year_pages() -> dict[int, str]:
    html = fetch_text(INDEX_URL)
    pages: dict[int, str] = {}
    for m in YEAR_PAGE_RE.finditer(html):
        href, year_str = m.groups()
        pages[int(year_str)] = urljoin(INDEX_URL, href)
    return pages


def discover_db_pdfs(year_url: str) -> list[tuple[str, str]]:
    html = fetch_text(year_url)
    seen: dict[str, str] = {}
    for m in DB_PDF_RE.finditer(html):
        abs_url = urljoin(year_url, m.group(1))
        fname = abs_url.rsplit("/", 1)[-1]
        seen[fname] = abs_url
    return sorted(seen.items())


def main() -> int:
    parser = argparse.ArgumentParser(
        description="IPAの過去問題ページからデータベーススペシャリスト試験（午後Ⅰ・Ⅱ）のPDFをダウンロードする。"
    )
    parser.add_argument(
        "--years",
        type=int,
        nargs="+",
        metavar="YYYY",
        help="ダウンロードする年度を西暦で指定（例: --years 2025 2024）。省略時は data/catalog.json の全年度。",
    )
    parser.add_argument(
        "--all",
        action="store_true",
        help="IPAの過去問題一覧ページにある全年度を対象にする。",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="ダウンロードせず、対象のファイル一覧と配置状況だけ表示する。",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="すでに配置済みのPDFも再ダウンロードして上書きする。",
    )
    parser.add_argument(
        "--delay",
        type=float,
        default=0.3,
        help="リクエスト間の待機秒数（デフォルト: 0.3）。",
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="ネットワークに接続せず、data/catalog.json のPDFが programs/ に揃っているか確認する。",
    )
    args = parser.parse_args()

    if args.check:
        return check_catalog_files()

    require_curl()

    print(f"一覧ページを取得中: {INDEX_URL}")
    year_pages = discover_year_pages()
    if not year_pages:
        print("エラー: IPAの過去問題ページから年度リンクを見つけられませんでした。", file=sys.stderr)
        return 1

    if args.all:
        target_years = sorted(year_pages.keys(), reverse=True)
    elif args.years:
        target_years = sorted(set(args.years), reverse=True)
    else:
        target_years = catalog_years()

    downloaded = 0
    skipped = 0
    failed = 0

    for year in target_years:
        page_url = year_pages.get(year)
        if not page_url:
            print(f"[{year}] IPAのページが見つかりません（スキップ）", file=sys.stderr)
            failed += 1
            continue

        print(f"[{year}] ページを確認中: {page_url}")
        try:
            pdfs = discover_db_pdfs(page_url)
        except Exception as e:
            print(f"[{year}] エラー: {e}", file=sys.stderr)
            failed += 1
            continue

        if not pdfs:
            print(f"[{year}] データベーススペシャリスト試験（午後Ⅰ・Ⅱ）のPDFが見つかりませんでした。")
            continue

        for fname, pdf_url in pdfs:
            dest = PROGRAMS / str(year) / fname
            rel = dest.relative_to(ROOT).as_posix()
            if not args.force and is_valid_pdf(dest):
                print(f"  [済] {rel}")
                skipped += 1
                continue

            if args.dry_run:
                print(f"  [予定] {rel} <- {pdf_url}")
                continue

            print(f"  [取得] {rel}")
            try:
                download_pdf(pdf_url, dest)
                downloaded += 1
            except Exception as e:
                print(f"  [失敗] {rel}: {e}", file=sys.stderr)
                failed += 1

            if args.delay > 0:
                time.sleep(args.delay)

        if args.delay > 0:
            time.sleep(args.delay)

    if args.dry_run:
        print(f"ドライラン完了（配置済み: {skipped}件）")
    else:
        print(f"完了（取得: {downloaded}件, スキップ: {skipped}件, 失敗: {failed}件）")

    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
