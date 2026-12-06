import { isExamResult, listResults, saveResultFile } from "@/lib/results-store";

/** 保存済みの結果の一覧（新しい順） */
export async function GET() {
  return Response.json(await listResults());
}

/** 結果を results/ に1つのJSONファイルとして保存する */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSONではない" }, { status: 400 });
  }
  if (!isExamResult(body)) {
    return Response.json({ error: "結果の形が正しくない" }, { status: 400 });
  }
  const name = await saveResultFile(body);
  return Response.json({ name }, { status: 201 });
}
