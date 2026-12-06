#!/bin/sh
# Next.js で programs/ のPDFを配信できるかを確かめる（plan.md ステップ0）。
# 使い方: sh spike/serve_check.sh <ポート>   （next dev か next start を起動しておく）
PORT=${1:-3000}
BASE="http://localhost:$PORT"
F=programs/2025/2025r07a_db_pm1_qs.pdf

curl -s -o /dev/null --retry 60 --retry-connrefused --retry-delay 1 "$BASE/" || exit 1

check() { # ラベル URL ローカルのファイル
  out=$(curl -s -o /tmp/serve_check.bin -w '%{http_code} %{content_type} %{size_download}' "$2")
  same=$(cmp -s /tmp/serve_check.bin "$3" && echo 一致 || echo 不一致)
  echo "$1	$out	$same"
}
echo "ローカルのサイズ: $(wc -c < "$F" | tr -d ' ')"
check "Route Handler" "$BASE/files/$F" "$F"
check "symlink      " "$BASE/$F" "$F"
check "カタログ     " "$BASE/files/data/catalog.json" data/catalog.json
check "解答欄の定義 " "$BASE/files/data/answer-sheets/2025r07a_db_pm1.json" data/answer-sheets/2025r07a_db_pm1.json
echo "Range（Route Handler）: $(curl -s -o /dev/null -w '%{http_code} %{size_download}' -H 'Range: bytes=0-1023' "$BASE/files/$F")"
echo "Range（symlink）      : $(curl -s -o /dev/null -w '%{http_code} %{size_download}' -H 'Range: bytes=0-1023' "$BASE/$F")"
echo "拒否されるべきもの:"
for p in "files/programs/..%2Fpackage.json" "files/programs/%2E%2E/package.json" "files/data/answer-sheets/2025r07a_db_pm1.draft.json" "files/package.json" "files/results/x.json"; do
  echo "  $p -> $(curl -s -o /dev/null -w '%{http_code}' "$BASE/$p")"
done
