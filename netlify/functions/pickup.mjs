// POST /api/pickup — copies a website pickup request into the Google Sheet.
// The page also submits the same form to Netlify Forms, so the request is stored in both places.
import { sendToSheet } from "../lib/sheet.mjs";

const clip = (s, n = 300) => String(s ?? "").trim().slice(0, n);

export default async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  let d;
  try {
    d = await req.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }
  if (d.website) return Response.json({ ok: true }); // honeypot filled: likely a bot
  if (!d.name || !d.phone) return Response.json({ ok: false, error: "name and phone required" }, { status: 400 });

  const result = await sendToSheet({
    type: "order",
    source: "Website pickup form",
    fields: {
      name: clip(d.name), phone: clip(d.phone, 40), location: clip(d.location), service: clip(d.service),
      plan: clip(d.plan), date: clip(d.date, 20), notes: clip(d.message, 1000),
    },
  });
  return Response.json({ ok: Boolean(result.ok), order: result.order || null });
};

export const config = { path: "/api/pickup" };
