---
name: setup
description: リポジトリをクローンした直後の初期セットアップを行う。前提ツールの確認、npm パッケージの導入、IPAの過去問題ページ（https://www.ipa.go.jp/shiken/mondai-kaiotu/index.html）からの過去問PDFダウンロード・配置、起動確認までをまとめて進める。「初期セットアップして」「セットアップしたい」「環境構築して」「過去問PDFをダウンロードして」「演習を始められるようにして」などで使う。
---

# 初期セットアップ

クローン直後の状態から、ブラウザで過去問演習を始められる状態まで整える手順。

2016〜2025年度の20試験は、試験一覧（`data/catalog.json`）と解答欄の定義（`data/answer-sheets/*.json`）がリポジトリに含まれている。過去問PDF（`programs/`）と依存パッケージ（`node_modules/`）を用意すればすぐ演習できる。

## 手順

### 1. 前提ツールを確かめる

```sh
node -v     # Node.js 24 で動作確認済み
npm -v
python3 --version
curl --version
```

- 2016〜2025年度の過去問で演習するだけなら、`mise`（poppler）は不要。
- 2026年度以降など新しい過去問を追加する予定があるときだけ `mise install` を実行する。

### 2. 依存パッケージを入れる

`node_modules/` が未導入、または更新が必要な場合は `npm ci` を実行する。

```sh
npm ci
```

### 3. IPA のサイトから過去問PDFをダウンロードする

`scripts/download_past_exams.py` を使い、IPA の[過去問題ページ](https://www.ipa.go.jp/shiken/mondai-kaiotu/index.html)からデータベーススペシャリスト試験の午後Ⅰ・午後ⅡのPDF（`_qs.pdf`・`_ans.pdf`・`_cmnt.pdf`）を取得し、`programs/<年度>/` に配置する。

```sh
# 2016〜2025年度の全20試験（60ファイル）をダウンロードする
python3 scripts/download_past_exams.py
```

必要に応じてオプションを使い分ける：

```sh
# ダウンロード予定と配置済み状況だけ先に確認する
python3 scripts/download_past_exams.py --dry-run

# 特定の年度だけダウンロードする（例：最新2年分だけ先に試す）
python3 scripts/download_past_exams.py --years 2025 2024

# すでに配置済みのPDFも上書きで取り直す
python3 scripts/download_past_exams.py --force
```

- すでに正常なPDFが置いてあるファイルは自動でスキップされる。
- ネットワーク制限やプロキシ等で自動取得できない場合は、ブラウザで https://www.ipa.go.jp/shiken/mondai-kaiotu/index.html から以下の3種類を手動ダウンロードし、ファイル名を変えずに `programs/<年度>/` に置く。

| ファイル名の末尾 | 内容 | 使うところ |
| --- | --- | --- |
| `_qs.pdf` | 問題冊子 | 演習の画面（必須） |
| `_ans.pdf` | 解答例 | 結果の画面・過去問追加スクリプト |
| `_cmnt.pdf` | 採点講評 | 結果の画面 |

```text
programs/
  2025/
    2025r07a_db_pm1_qs.pdf
    2025r07a_db_pm1_ans.pdf
    2025r07a_db_pm1_cmnt.pdf
    2025r07a_db_pm2_qs.pdf
    …
```

### 4. PDF の配置を検証する

```sh
python3 scripts/download_past_exams.py --check
```

- 全60ファイルが揃っていれば `60/60 ファイル正常（不足: 0, 破損: 0）` と表示される。
- 特定年度だけダウンロードした場合は、その年度の6ファイル（午後Ⅰ・Ⅱそれぞれ `_qs.pdf`・`_ans.pdf`・`_cmnt.pdf`）が揃っていることを `ls programs/<年度>/` で確認する。

### 5. 起動して動作を確かめる

```sh
npm run dev
```

http://localhost:3000 を開き、以下を確かめる：

1. 試験の一覧に2016〜2025年度の試験が並び、「演習する」ボタンが押せること。
2. 任意の試験を開き、左側に問題冊子PDF、右側に解答欄が表示されること。

開発サーバーではなく本番ビルドで動かす場合：

```sh
npm run build
npm run start
```

### 6. 2016〜2025年度以外を追加したい場合

カタログ外の年度をダウンロードしただけでは試験の一覧に出ない（または「準備中」になる）。続けて [`add-past-exam`](../add-past-exam/SKILL.md) スキルの手順でカタログと解答欄の定義を作る。

## してはいけないこと

- ダウンロードした過去問PDF（`programs/`）を Git にコミットしない（`.gitignore` 済み）。
- ダウンロードした過去問PDFを外部に公開・再配布しない。
- PDF のファイル名を変更しない（アプリは IPA のファイル名規則で PDF を探す）。
