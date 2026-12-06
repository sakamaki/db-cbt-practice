import { readdir } from "node:fs/promises";
import path from "node:path";

// デプロイしないので、ビルド時のファイル追跡（トレース）の対象から外す。
const DIR = path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "answer-sheets");

/** 解答欄の定義（確定版）がある試験のIDの一覧 */
export async function GET() {
  let names: string[] = [];
  try {
    names = await readdir(DIR);
  } catch {
    // フォルダがなければ空
  }
  const ids = names
    .filter((n) => n.endsWith(".json") && !n.endsWith(".draft.json"))
    .map((n) => n.slice(0, -".json".length))
    .sort();
  return Response.json(ids);
}
