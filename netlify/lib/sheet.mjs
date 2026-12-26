// Sends an order, pickup request or lead to the laundry's Google Sheet via its Apps Script web app.
// Needs SHEETS_WEBHOOK_URL and SHEETS_WEBHOOK_SECRET (Netlify environment variables).
// Never throws: a sheet problem must not break the chat or the form.

export async function sendToSheet({ type, source, fields, transcript = "" }) {
  const url = process.env.SHEETS_WEBHOOK_URL;
  const secret = process.env.SHEETS_WEBHOOK_SECRET;
  if (!url || !secret) return { ok: false, skipped: true };
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, type, source, fields, transcript: String(transcript).slice(0, 4000) }),
      redirect: "follow",
      signal: AbortSignal.timeout(15000),
    });
    const out = await res.json().catch(() => ({ ok: false, error: "non-JSON reply " + res.status }));
    if (!out.ok) console.error("sheet write failed", out.error);
    return out;
  } catch (e) {
    console.error("sheet write error", e);
    return { ok: false, error: String(e) };
  }
}
