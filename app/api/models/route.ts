import { NextResponse } from "next/server";
export async function GET(req: Request) {
  const key = req.headers.get("x-groq-key") || process.env.GROQ_API_KEY;
  if (!key) return NextResponse.json({ error: "No key" }, { status: 401 });
  const r = await fetch("https://api.groq.com/openai/v1/models", { headers: { Authorization: `Bearer ${key}` } });
  if (!r.ok) return NextResponse.json({ error: `Groq returned ${r.status}` }, { status: r.status });
  const j = (await r.json()) as { data: { id: string; active?: boolean; owned_by?: string }[] };
  const ids = j.data.filter((m) => m.active !== false && !/whisper|tts|guard|playai|distil|orpheus|compound|safeguard/i.test(m.id)).map((m) => m.id).sort();
  return NextResponse.json({ models: ids });
}
