# db-cbt-practice

データベーススペシャリスト試験（CBT方式）の科目B-1・B-2を、本番に近い画面で練習するための個人用Webアプリ。自分のPCだけで動かし、デプロイはしない。

## 最初に読むもの

| ファイル | 内容 |
| --- | --- |
| `docs/concept.md` | 構想。目的、作るもの・作らないもの、技術構成、未決定のこと |
| `docs/usecase.md` | ユースケース（UC-00〜UC-13。UC-09 は欠番、UC-11 は UC-13 に統合） |
| `docs/plan.md` | 実装計画とチェックリスト。**作業はここから始める** |
| `docs/spike.md` | 技術検証の結果（PDF.js で過去問PDFを表示できることを確認済み） |

`docs/ui-reference/` には本番チュートリアルのスクリーンショットがある（Git管理外、手元にだけある）。画面を作るときの参考にする。

## 決定済みの方針（詳細は concept.md）

- **Next.js だけで作る**（App Router、TypeScript）。別のバックエンドやデータベースは作らない。
- UI は **Tailwind CSS ＋ shadcn/ui**（必要な部品だけ）。MUI などは使わない。見た目は素朴な業務アプリ風にする。
- PDF の表示は **PDF.js**。クライアント側だけで動かす（SSR はしない）。
- 問題冊子PDFは**全ページが画像だけ**で文字情報がない。マーカーは**矩形方式**（ページ番号＋相対座標で保存）。OCR はしない。
- 画面は **1366×768 の固定サイズの枠**に描画し、ウィンドウに合わせて `transform: scale()` で縮小する。
- 演習の結果は **1回につき1つのJSON** を `results/` に保存する（Route Handler で保存・一覧・取得）。途中経過は IndexedDB。
- 字数は**カウンタだけ**で、上限は設けない。
- 主キー・外部キーの下線は、属性ごとのチップに切り替えボタンを付けた**専用の入力欄**で付ける。
- 採点は自動で行わない。結果一覧で解答例PDFと並べて自分で採点する。
- 白黒反転、参考資料ダイアログ、電卓は作らない。

## 未確定のこと

- **PDFの配信方法**：Route Handler（例：`app/files/[...path]/route.ts` で `programs/` 配下だけを返す）を第一候補にしている。`concept.md` にはシンボリックリンク方式（`public/` → `programs/`）の記述が残っている。plan.md のステップ1で動作を確かめてから決め、concept.md を直す。
- 本番CBTでのリレーションシップの描き方、主キー・外部キーの下線の入力方法（後期試験の操作説明が出たら確認する）。

## ディレクトリ

| パス | 内容 | Git |
| --- | --- | --- |
| `data/catalog.json` | 問題選択画面の試験一覧（20試験） | 管理する |
| `data/answer-sheets/<試験ID>.json` | 解答欄の定義（確定版）。今は `2025r07a_db_pm1` だけ | 管理する |
| `data/answer-sheets/*.draft.json` | 解答欄の定義の下書き | 除外 |
| `scripts/build_catalog.py` | `programs/` から `data/catalog.json` を作る | 管理する |
| `scripts/build_answer_sheet.py` | 解答例PDFから解答欄の定義の下書きを作る | 管理する |
| `spike/` | 技術検証のスクリプトと結果 | 管理する |
| `programs/<年度>/` | IPAの過去問PDF（2016〜2025年度の午後Ⅰ・Ⅱの問題冊子・解答例・採点講評） | 除外 |
| `results/` | 演習の結果JSON | 除外 |
| `docs/ui-reference/` | チュートリアルのスクリーンショット | 除外 |

## コマンド

```sh
# カタログを作り直す（過去問PDFを追加したとき）
python3 scripts/build_catalog.py

# 解答欄の定義の下書きを作る（このあと問題冊子の設問ページを見て直し、<試験ID>.json として保存する）
python3 scripts/build_answer_sheet.py 2025r07a_db_pm1
```

Python スクリプトは `pdftotext`（poppler）を使う。

## 作業のルール

- 回答とドキュメントは日本語で書く。
- コミットメッセージに `Co-Authored-By` を付けない。
- `programs/`、`results/`、`docs/ui-reference/`、`*.draft.json` はコミットしない（`.gitignore` 済み）。
- 過去問PDFはIPAのもの。IPAは使用に許諾・使用料は不要としているが、外部に公開・再配布はしない。CBTSのチュートリアルのコードやデザインはコピーしない。
- 方針を変えたら、`docs/concept.md`、`docs/usecase.md`、`docs/plan.md` も合わせて直す。決めたことには日付を付ける。
- まだ一度もコミットしていない（すべて未追跡の状態）。
