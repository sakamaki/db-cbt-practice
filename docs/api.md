# API（Route Handler）

2026-12-06 作成。自分のPCの `next dev`／`next start` だけで使う。認証はない。

## ファイルの配信

### `GET /files/<パス>`

`app/files/[...path]/route.ts`。`programs/`（過去問PDF）と `data/`（カタログ・解答欄の定義）の下のファイルを返す。

| 例 | 返すもの |
| --- | --- |
| `/files/programs/2025/2025r07a_db_pm1_qs.pdf` | 問題冊子PDF（`application/pdf`） |
| `/files/data/catalog.json` | カタログ |
| `/files/data/answer-sheets/2025r07a_db_pm1.json` | 解答欄の定義 |

- 返すのは `.pdf` と `.json` だけ。
- 次の場合は404にする：`programs/`・`data/` 以外のパス、`..` などで外に出るパス、下書き（`*.draft.json`）、ないファイル。
- Range リクエストには対応しない（いつもファイル全体を返す）。

## 解答欄の定義

### `GET /api/answer-sheets`

`app/api/answer-sheets/route.ts`。確定版の解答欄の定義がある試験のIDを返す。問題選択画面で、演習を始められる試験を決めるのに使う。

```json
["2025r07a_db_pm1"]
```

## 演習の結果

結果JSONの形は [db.md](db.md) を参照。

### `GET /api/results`

`app/api/results/route.ts`。`results/` にある結果の要約を、終了した日時の新しい順に返す。`results/` がなければ空の配列。

```json
[
  {
    "name": "2025r07a_db_pm1_20261206-1910.json",
    "examId": "2025r07a_db_pm1",
    "eraLabel": "令和7年度",
    "subject": "B-1",
    "legacyName": "午後Ⅰ",
    "selectedQuestions": [1, 2],
    "finishedAt": "2026-12-06T10:10:59.338Z",
    "elapsedSeconds": 64
  }
]
```

### `POST /api/results`

結果JSONを1つ、`results/<試験ID>_<YYYYMMDD-HHmm>.json` として保存する。日時は終了時刻（PCのローカル時刻）。

- 同じ名前のファイルがあれば上書きせず、`-2`、`-3` … を付ける。
- 成功すると 201 と `{ "name": "<ファイル名>" }` を返す。
- 形が正しくなければ 400（`version` が1、`examId` が英数字と `_` だけ、`finishedAt` が日時、`answers`・`selectedQuestions` が配列であることを確かめる）。

### `GET /api/results/<ファイル名>`

`app/api/results/[name]/route.ts`。結果JSONを1つ返す。ファイル名は英数字・`_`・`-` と `.json` だけを受け付け、それ以外やないファイルは404。

### `DELETE /api/results/<ファイル名>`

`app/api/results/[name]/route.ts`。結果を削除する（2026-12-07 追加）。ファイルは消さず、`results/deleted/<元の名前>_deleted-<UTCの日時>.json` へ移す。一覧には出なくなるが、手で `results/` に戻せば元に戻る。成功は 204、ファイル名が正しくないかないファイルは404。
