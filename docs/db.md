# データの形

2026-12-06 作成。データベースは使わず、JSONファイルとブラウザの localStorage に置く。型の定義は `lib/types.ts`。

## 置き場所の一覧

| データ | 置き場所 | 作り方 |
| --- | --- | --- |
| カタログ | `data/catalog.json` | `scripts/build_catalog.py` |
| 解答欄の定義 | `data/answer-sheets/<試験ID>.json` | `scripts/build_answer_sheet.py` の下書きを手で直す（UC-01） |
| 演習の結果 | `results/<試験ID>_<YYYYMMDD-HHmm>.json` | 演習の終了時にアプリが書き出す（Git管理外）。削除したものは `results/deleted/` へ移す |
| 画面の設定 | ブラウザの localStorage | アプリ |
| 途中経過 | ブラウザの IndexedDB（データベース `db-cbt-practice`、ストア `progress`） | 演習中にアプリが保存する |

## カタログ（`data/catalog.json`）

`{ version, description, exams: CatalogExam[] }`。`CatalogExam` の項目は concept.md の「技術構成」を参照（`id`、`year`、`era_label`、`subject`、`legacy_name`、`minutes`、`answer_count`、`files`、`questions`、`question_count`）。

## 解答欄の定義（`data/answer-sheets/<試験ID>.json`）

```json
{
  "examId": "2025r07a_db_pm1",
  "status": "reviewed",
  "reviewNote": "…",
  "questions": [
    {
      "no": 1,
      "theme": "大学の講義受講管理システム",
      "items": [
        { "id": "1-1-a", "label": "設問1 (1) a", "symbol": "a", "type": "text" },
        { "id": "1-3-ア", "label": "設問1 (3) ア", "symbol": "ア", "type": "text", "keyNotation": true }
      ]
    }
  ]
}
```

欄（`items`）の項目：

| 項目 | 内容 |
| --- | --- |
| `id` | 欄のID。**大問の中でだけ一意**（問1と問2に同じ `1-1` がある）。アプリでは `<大問番号>:<id>` を欄のキーにする |
| `label` | 表示名（例：設問1 (3) ア） |
| `symbol` | 空欄記号（あれば） |
| `type` | `text`（1行）／`textarea`（複数行、字数カウンタ付き）／`choice`（`options` から1つ選ぶ）／`diagram`（図に描く。`figureArea` があれば解答欄に図を切り出して出す） |
| `options` | `choice` の選択肢 |
| `hint` | 字数の目安（例：70字以内）。超えても入力は止めない |
| `figure` | `diagram` で描く図（例：図1） |
| `figureArea` | `diagram` で、問題冊子から切り出す図の範囲。`{ "page": 8, "x": 0.1035, "y": 0.4239, "w": 0.8146, "h": 0.4789 }`（ページは1始まり、座標はページに対する相対値）。図の見出し（「図1 …」）は含めず、注記は含める（2026-12-07 追加） |
| `keyNotation` | `true` なら主キー・外部キーの下線を付ける入力欄にする |
| `note` | 補足（例：第3正規形でない場合だけ答える） |

## 演習中の解答（画面の中だけ）

```ts
type AnswerValue = { text: string; keys?: Record<string, { pk: boolean; fk: boolean }> };
type Answers = Record<string /* <大問番号>:<欄のid> */, AnswerValue>;
```

- `choice` は選んだ選択肢の文字列を `text` に入れる（未選択は空文字）。
- `keyNotation` の欄は、`text` を行ごとに分け、「関係名（属性，属性）」の形なら括弧の前を関係名、中を属性とする。括弧がなければ行全体を「，」「,」「、」で区切って属性とする（`lib/answers.ts` の `parseKeyLines`）。
- 下線の印 `keys` のキーは `<行番号>:<属性名>`。属性を書き換えると、その属性の印は外れる。

## 結果JSON（`results/*.json`）

```json
{
  "version": 1,
  "examId": "2025r07a_db_pm1",
  "year": 2025,
  "eraLabel": "令和7年度",
  "subject": "B-1",
  "legacyName": "午後Ⅰ",
  "selectedQuestions": [1, 2],
  "requiredCount": 2,
  "startedAt": "2026-12-06T10:09:55.369Z",
  "finishedAt": "2026-12-06T10:10:59.338Z",
  "timeLimitSeconds": 5400,
  "elapsedSeconds": 64,
  "finishedBy": "user",
  "answers": [
    {
      "questionNo": 2,
      "itemId": "1-2-b-根拠",
      "label": "設問1 (2) (b) 根拠",
      "type": "textarea",
      "text": "受注番号→顧客コード という部分関数従属がある\nため。",
      "charCount": 27
    },
    {
      "questionNo": 2,
      "itemId": "1-2-b-関係スキーマ",
      "label": "設問1 (2) (b) 第3正規形に分解した関係スキーマ",
      "type": "textarea",
      "text": "受注（受注番号，顧客コード）\n受注明細（受注番号，明細番号，数量）",
      "charCount": 33,
      "keys": [
        { "relation": "受注", "attributes": [{ "name": "受注番号", "pk": true, "fk": false }, { "name": "顧客コード", "pk": false, "fk": false }] }
      ]
    }
  ]
}
```

- 時刻は ISO 8601（UTC）。
- `requiredCount`・`timeLimitSeconds`：解答する問題の数と制限時間。B-1 を「1問だけ」で解いたときは `1` と `2700`（45分）になる（2026-12-07 追加。以前の結果は本番どおりの値）。
- `finishedBy`：`user`（「終了」→「OK」）か `timeout`（時間切れの自動終了）。2026-12-07 から時間切れでは終了しないので、`timeout` は以前の結果だけ。
- `elapsedSeconds`：かかった時間。2026-12-07 から、制限時間を超えた分も含める（`timeLimitSeconds` より大きくなる）。以前は制限時間で打ち切っていた。
- `answers` には、選んだ大問の**すべての欄**を入れる（未解答は `text` が空文字）。選ばなかった大問の解答は保存しない。
- `charCount` は改行と空白も1字と数える（`\r\n` は1字）。
- `keys` は `keyNotation` の欄だけ。
- ステップ5で、次の3つを省略可能な項目として足した（`version` は1のまま。ステップ4で保存した結果にはない）。
  - `annotations`：`{ markers, lines }`。マーカーと線（下の「マーカーと線」）。
  - `reviewKeys`：後で見直すの印が付いた欄のキー（`<大問番号>:<欄のid>`）。選んだ大問の欄だけ。
  - `memo`：メモの文字列。

## マーカーと線（`lib/annotations.ts`）

座標はページの幅・高さに対する相対値（0〜1）。ページ番号は1始まり。拡大率や画面の幅が変わっても、同じ位置に出る。

```json
{
  "markers": [{ "id": "…", "page": 1, "x": 0.228, "y": 0.094, "w": 0.542, "h": 0.086, "color": "red" }],
  "lines": [{ "id": "…", "page": 12, "x1": 0.27, "y1": 0.42, "x2": 0.63, "y2": 0.42, "kind": "one-to-many" }]
}
```

- `color`：`red`／`blue`／`yellow`。
- `kind`：`one-to-one`／`one-to-many`／`supertype`。`one-to-many` は (x2, y2) の側が「多」、`supertype` は (x2, y2) の側がスーパータイプ（2026-12-07 から描けない。以前に描いたものの表示だけ）。
- `triangles`：三角のマークの配列 `[{ "id": "…", "page": 8, "x": 0.32, "y": 0.71, "dir": "up" }]`。(x, y) は三角の中心、`dir` は頂点の向き（`up`／`right`／`down`／`left`）。2026-12-07 追加。以前の途中経過・結果JSONにはない（ないときは空として扱う）。
- `points`：折り曲げ点の配列 `[{ "x": 0.63, "y": 0.30 }, …]`（始点側から順に）。直線のときは持たない（2026-12-06 追加。以前の結果JSON・途中経過はそのまま読める）。

## 途中経過（IndexedDB、`lib/progress-store.ts`）

データベース `db-cbt-practice`、オブジェクトストア `progress`（キーは `examId`）。試験ごとに1件。

```ts
type ExamProgress = {
  version: 1;
  examId: string;
  startedAt: string;    // 最初に開始した時刻
  savedAt: string;      // 最後に保存した時刻
  elapsedMs: number;    // これまでに使った時間。閉じている間は増えない
  resumeCount: number;  // 再開した回数
  requiredCount?: number; // 解答する問題の数。省略は本番どおり（2026-12-07 追加）
  selected: number[];
  answers: Answers;
  annotations: Annotations;
  reviewKeys: string[];
  memo: string;
  currentKey: string | null;
};
```

- 結果を保存できたら消す。「最初からやり直す」でも消す。
- 結果JSONには `resumeCount`（再開した回数）を足した。`elapsedSeconds` は、閉じていた間を除いた、実際に使った時間。

## 画面の設定（localStorage）

| キー | 内容 |
| --- | --- |
| `frameSize` | 枠の解像度（`1366x768` か `1920x1080`） |
| `examLayout` | 演習画面の左右の幅（`react-resizable-panels` のレイアウト。例：`{"question":62,"answer":38}`） |
