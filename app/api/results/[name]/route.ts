import { deleteResultFile, readResultFile } from "@/lib/results-store";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  const result = await readResultFile(name);
  if (!result) return Response.json({ error: "見つからない" }, { status: 404 });
  return Response.json(result);
}

/** 結果を削除する。ファイルは消さず results/deleted/ へ移す */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  if (!(await deleteResultFile(name))) return Response.json({ error: "見つからない" }, { status: 404 });
  return new Response(null, { status: 204 });
}
