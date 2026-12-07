# db-cbt-practice

データベーススペシャリスト試験（CBT方式）の科目B-1・B-2を、本番に近い画面で練習するための個人用アプリ。自分のPCだけで動かし、デプロイはしない。

構想は [docs/concept.md](docs/concept.md) を参照。

## 必要なもの

| 道具 | 用途 |
| --- | --- |
| Node.js（24 で確認） | アプリ本体（Next.js） |
| [mise](https://mise.jdx.dev/) | poppler（`pdftotext`・`pdftoppm`）を入れる。過去問PDFを足すときのスクリプトでだけ使う |
| Python 3 | `scripts/` のスクリプト（同上） |

アプリを動かすだけなら Node.js だけでよい。

## インストール

```sh
git clone <このリポジトリ>
cd db-cbt-practice

# npm パッケージを入れる（package-lock.json の版で入れる）
npm ci
```

### 過去問PDFを置く

過去問PDFはリポジトリに含めていない（`.gitignore` で除外）。IPAの「過去問題」のページから、データベーススペシャリスト試験の午後Ⅰ・午後Ⅱの問題冊子・解答例・採点講評をダウンロードし、ファイル名を変えずに `programs/<年度>/` に置く。

```text
programs/
  2025/
    2025r07a_db_pm1_qs.pdf    # 問題冊子
    2025r07a_db_pm1_ans.pdf   # 解答例
    2025r07a_db_pm1_cmnt.pdf  # 採点講評
    2025r07a_db_pm2_qs.pdf
    …
  2024/
    …
```

試験の一覧（`data/catalog.json`）と解答欄の定義（`data/answer-sheets/`）は、2016〜2025年度の20試験分がリポジトリに入っている。PDFは、カタログに書かれた場所（`programs/2025/2025r07a_db_pm1_qs.pdf` など）にあれば表示できる。

過去問PDFはIPAのもの。外部に公開・再配布しない。

#### 過去問PDFをリポジトリに含めない理由

- IPAは、過去問の使用に許諾や使用料は要らないとしている。個人で練習に使うのは問題ない。ただし、リポジトリに入れて公開すると、IPAの文書をそのまま再配布することになる。使ってよいことと、配布してよいことは別。
- 問題冊子PDFは暗号化されていて、コピー不可の設定になっている。
- PDFは60ファイル・約100MBある。一度コミットすると、あとで消してもGitの履歴に残る。
- IPAのサイトからいつでも取り直せる。置き場所は上のとおり。

リポジトリに入っているのは、試験の一覧（テーマ名など）と、解答欄の定義（欄の名前と、図の範囲の座標）だけ。解答例の文言は入れない（下書きの `answer` は確定版に残さない）。

### 過去問PDFを足すとき（任意）

カタログにない年度のPDFを足したときは、カタログと解答欄の定義を作る。

```sh
# poppler を入れる（mise.toml）
mise install

# カタログを作り直す
mise exec -- python3 scripts/build_catalog.py

# 解答欄の定義の下書きを作る（data/answer-sheets/<試験ID>.draft.json）
mise exec -- python3 scripts/build_answer_sheet.py <試験ID>
```

下書きは、問題冊子の設問ページを見て直し、`<試験ID>.json` として保存する（手順は [docs/usecase.md](docs/usecase.md) の UC-01）。

## 起動

```sh
npm run dev
```

ブラウザで http://localhost:3000 を開く。試験を選び、演習の画面で「開始」を押すと時間が動き出す。

本番の画面に近づけるため、演習の画面は 1366×768 の枠に描き、ウィンドウが小さいときは縮小する。右上のボタンでフルスクリーンにできる。

開発サーバーでなく、ビルドして動かす場合：

```sh
npm run build
npm run start
```

## データの置き場所

| データ | 場所 |
| --- | --- |
| 演習の結果 | `results/*.json`（終了時に書き出す。Git管理外） |
| 途中経過 | ブラウザの IndexedDB（閉じても続きから再開できる） |
| 画面の設定 | ブラウザの localStorage |

詳しくは [docs/db.md](docs/db.md) を参照。

## パッケージを足すとき

safe-chain が公開から日の浅い版を止めるので、日付で版を絞って入れる。

```sh
npm_config_before=2026-11-20 npm install <パッケージ>
```
