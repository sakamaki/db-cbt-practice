import { readFile, stat } from "node:fs/promises";
import path from "node:path";

// programs/（過去問PDF）と data/（カタログ・解答欄の定義）の下のファイルだけを返す。
// デプロイしないので、ビルド時のファイル追跡（トレース）の対象から外す。
const ROOT = path.join(/*turbopackIgnore: true*/ process.cwd());
const ALLOWED_DIRS = ["programs", "data"];
const CONTENT_TYPES: Record<string, string> = {
  ".pdf": "application/pdf",
  ".json": "application/json; charset=utf-8",
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const segments = (await params).path;
  const [top] = segments;
  if (!ALLOWED_DIRS.includes(top)) {
    return new Response("Not Found", { status: 404 });
  }

  const baseDir = path.join(ROOT, top);
  const filePath = path.resolve(ROOT, ...segments);
  if (!filePath.startsWith(baseDir + path.sep)) {
    return new Response("Not Found", { status: 404 });
  }

  const contentType = CONTENT_TYPES[path.extname(filePath).toLowerCase()];
  if (!contentType || filePath.endsWith(".draft.json")) {
    return new Response("Not Found", { status: 404 });
  }

  try {
    const info = await stat(filePath);
    if (!info.isFile()) {
      return new Response("Not Found", { status: 404 });
    }
    const body = await readFile(filePath);
    return new Response(body, {
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(info.size),
        "Cache-Control": "no-cache",
      },
    });
  } catch {
    return new Response("Not Found", { status: 404 });
  }
}
