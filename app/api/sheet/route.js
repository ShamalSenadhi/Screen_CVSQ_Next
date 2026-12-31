export const maxDuration = 60;
export async function POST(req) {
  const url = process.env.GOOGLE_SHEET_URL;
  if (!url) return Response.json({ error: "GOOGLE_SHEET_URL is not set" }, { status: 503 });
  try {
    const body = await new Response(req.body.pipeThrough(new DecompressionStream("gzip"))).text();
    if (body.length > 3e7) return Response.json({ error: "too large" }, { status: 413 });
    const out = await (await fetch(url, { method: "POST", body, cache: "no-store" })).json();
    return Response.json(out, { status: out.ok ? 200 : 502 });
  } catch { return Response.json({ error: "Google Sheet did not accept the data" }, { status: 502 }); }
}
