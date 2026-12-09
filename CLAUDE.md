# db-cbt-practice

データベーススペシャリスト試験（CBT方式）の科目B-1・B-2を、本番に近い画面で練習するための個人用Webアプリ。自分のPCだけで動かし、デプロイはしない。

## 最初に読むもの

| ファイル | 内容 |
| --- | --- |
| `docs/concept.md` | 構想。目的、作るもの・作らないもの、技術構成、未決定のこと |
| `docs/usecase.md` | ユースケース（UC-00〜UC-13。UC-09 は欠番、UC-11 は UC-13 に統合） |
| `docs/plan.md` | 実装計画とチェックリスト。**作業はここから始める** |
| `docs/spike.md` | 技術検証の結果（PDF.js で過去問PDFを表示できること、Route Handler で配信できることを確認済み） |
| `docs/api.md`、`docs/db.md` | Route Handler の一覧と、結果JSON・解答欄の定義などのデータの形 |

`docs/ui-reference/` には本番チュートリアルのスクリーンショットがある（Git管理外、手元にだけある）。画面を作るときの参考にする。

## 決定済みの方針（詳細は concept.md）

- **Next.js だけで作る**（App Router、TypeScript）。別のバックエンドやデータベースは作らない。
- UI は **Tailwind CSS ＋ shadcn/ui**（必要な部品だけ）。MUI などは使わない。見た目は素朴な業務アプリ風にする。
- PDF の表示は **PDF.js**。クライアント側だけで動かす（SSR はしない）。
- 過去問PDF・カタログ・解答欄の定義は **Route Handler**（`app/files/[...path]/route.ts`）で配信する。`/files/programs/...`、`/files/data/...` の形で取る。
- 問題冊子PDFは**全ページが画像だけ**で文字情報がない。マーカーは**矩形方式**（ページ番号＋相対座標で保存）。OCR はしない。
- 画面は **1366×768 の固定サイズの枠**に描画し、ウィンドウに合わせて `transform: scale()` で縮小する。枠の中では、浮かせて出す部品（Radix の Select・Popover・Tooltip）は位置がずれるので使わない。選択肢はブラウザ標準の `<select>`（`components/native-select.tsx`）にする。結果の振り返り画面（`/results/<名前>`）だけは枠を使わず、ウィンドウいっぱいに出す。
- 演習の結果は **1回につき1つのJSON** を `results/` に保存する（Route Handler で保存・一覧・取得）。途中経過は IndexedDB。
- 字数は**カウンタだけ**で、上限は設けない。
- 主キー・外部キーの下線は、属性ごとのチップに切り替えボタンを付けた**専用の入力欄**で付ける。
- 採点は自動で行わない。結果一覧で解答例PDFと並べて自分で採点する。
- 白黒反転、参考資料ダイアログ、電卓は作らない。

## 未確定のこと

- 本番CBTでのリレーションシップの描き方、主キー・外部キーの下線の入力方法（後期試験の操作説明が出たら確認する）。

## ディレクトリ

| パス | 内容 | Git |
| --- | --- | --- |
| `data/catalog.json` | 問題選択画面の試験一覧（20試験） | 管理する |
| `data/answer-sheets/<試験ID>.json` | 解答欄の定義（確定版）。20試験すべてある | 管理する |
| `mise.toml` | 開発に使う道具（poppler） | 管理する |
| `data/answer-sheets/*.draft.json` | 解答欄の定義の下書き | 除外 |
| `app/`、`components/`、`lib/` | Next.js のアプリ（`components/ui/` は shadcn/ui）。API は `docs/api.md`、データの形は `docs/db.md` | 管理する |
| `.claude/skills/setup/` | 初期セットアップ手順のスキル（npm 導入、IPA からの過去問PDFダウンロード、起動確認） | 管理する |
| `.claude/skills/add-past-exam/` | 過去問を足す手順のスキル（試験IDの説明、カタログと解答欄の定義の作り方） | 管理する |
| `scripts/download_past_exams.py` | IPA の過去問題ページから DB 午後Ⅰ・Ⅱの PDF を `programs/` へダウンロードする | 管理する |
| `scripts/build_catalog.py` | `programs/` から `data/catalog.json` を作る | 管理する |
| `scripts/build_answer_sheet.py` | 解答例PDFから解答欄の定義の下書きを作る | 管理する |
| `spike/` | 技術検証のスクリプトと結果 | 管理する |
| `programs/<年度>/` | IPAの過去問PDF（2016〜2025年度の午後Ⅰ・Ⅱの問題冊子・解答例・採点講評） | 除外 |
| `results/` | 演習の結果JSON | 除外 |
| `docs/ui-reference/` | チュートリアルのスクリーンショット | 除外 |

## コマンド

```sh
# 開発サーバー（http://localhost:3000）
npm run dev

# npm パッケージを追加するとき。safe-chain が公開から日の浅い版を止めるので、日付で版を絞る
npm_config_before=2026-11-20 npm install <パッケージ>
npm_config_before=2026-11-20 npx shadcn@latest add <部品>

# Python スクリプトが使う poppler（pdftotext・pdftoppm）を入れる（mise.toml）
mise install

# カタログを作り直す（過去問PDFを追加したとき）
mise exec -- python3 scripts/build_catalog.py

# 解答欄の定義の下書きを作る（このあと問題冊子の設問ページを見て直し、<試験ID>.json として保存する）
mise exec -- python3 scripts/build_answer_sheet.py 2025r07a_db_pm1
```

Python スクリプトは `pdftotext`（poppler）を使う。poppler は Homebrew ではなく mise で入れる（`mise.toml`）。

## 作業のルール

- 回答とドキュメントは日本語で書く。
- コミットメッセージに `Co-Authored-By` を付けない。
- `programs/`、`results/`、`docs/ui-reference/`、`*.draft.json` はコミットしない（`.gitignore` 済み）。
- 過去問PDFはIPAのもの。IPAは使用に許諾・使用料は不要としているが、PDFそのものはリポジトリに入れず、外部に公開・再配布しない。
  - 画面のスクリーンショットに問題冊子の一部が写るのはよい（README の画像など）。そのときは出典（年度・期・試験・午後Ⅰ/Ⅱ・問番号）を添える（2026-12-07 決定）。
  - 解答例の文言はリポジトリに入れない（解答欄の定義に `answer` を残さない）。
- CBTSのチュートリアルのコードやデザインはコピーしない。
- 方針を変えたら、`docs/concept.md`、`docs/usecase.md`、`docs/plan.md` も合わせて直す。決めたことには日付を付ける。
