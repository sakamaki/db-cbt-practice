import { readResultFile } from "@/lib/results-store";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  const result = await readResultFile(name);
  if (!result) return Response.json({ error: "見つからない" }, { status: 404 });
  return Response.json(result);
}
