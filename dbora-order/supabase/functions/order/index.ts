import { createClient } from "npm:@supabase/supabase-js@2";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
const CASHIER = (Deno.env.get("CASHIER_CHAT_ID") || "8190292040").trim();
const SELF = Deno.env.get("SUPABASE_URL") + "/functions/v1/order";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "GET,POST,OPTIONS" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const tg = async (m: string, body: unknown) =>
  (await fetch(`https://api.telegram.org/bot${TOKEN}/${m}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
const secret = async () => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("hook:" + TOKEN)))].map(x => x.toString(16).padStart(2, "0")).join("");
const btn = (text: string, data: string) => ({ inline_keyboard: [[{ text, callback_data: data }]] });
let hooked = false;
const hookUp = async () => (await tg("setWebhook", { url: SELF, secret_token: await secret(), allowed_updates: ["message", "callback_query"] })).ok;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method === "GET") {
    const id = new URL(req.url).searchParams.get("id");
    if (!id) {
      if (!TOKEN) return json({ token_set: false });
      const me = await tg("getMe", {});
      if (!me.ok) return json({ token_set: true, token_works: false, reason: me.description });
      const webhook = await hookUp();
      const chat = await tg("getChat", { chat_id: CASHIER });
      return json({ token_set: true, token_works: true, bot: "@" + me.result.username, webhook_set: webhook,
        cashier_id_ends_with: CASHIER.slice(-4), cashier_reachable: chat.ok, reason: chat.ok ? null : chat.description });
    }
    const { data } = await db.from("orders").select("status").eq("id", id).maybeSingle();
    return data ? json(data) : json({ error: "Not found" }, 404);
  }
  const body = await req.json().catch(() => null);
  if (!body) return json({ error: "Bad request" }, 400);
  if (!TOKEN) return json({ error: "Ordering is not set up yet. Please tell the cashier." }, 503);

  // Telegram button press
  const hook = req.headers.get("x-telegram-bot-api-secret-token");
  if (hook) {
    if (hook !== await secret()) return json({ error: "Forbidden" }, 403);
    const m = body.message;
    if (m?.text?.startsWith("/start")) {
      const match = String(m.chat.id) === CASHIER;
      await tg("sendMessage", { chat_id: m.chat.id, text: `Your chat ID: ${m.chat.id}\n` +
        (match ? "✅ This is the cashier chat. Orders will arrive here." : "❌ This is NOT the saved cashier ID. Save the number above as CASHIER_CHAT_ID in Supabase.") });
      return json({ ok: true });
    }
    const c = body.callback_query;
    if (!c || String(c.from.id) !== CASHIER) return json({ ok: true });
    const [status, id] = String(c.data).split(":");
    const from = status === "accepted" ? "new" : status === "ready" ? "accepted" : null;
    if (from) {
      const { data } = await db.from("orders").update({ status }).eq("id", id).eq("status", from).select("id");
      if (data?.length) await tg("editMessageText", {
        chat_id: c.message.chat.id, message_id: c.message.message_id,
        text: c.message.text + (status === "accepted" ? "\n\n✅ Accepted" : "\n🔔 Ready"),
        reply_markup: status === "accepted" ? btn("🔔 Ready", "ready:" + id) : { inline_keyboard: [] },
      });
    }
    await tg("answerCallbackQuery", { callback_query_id: c.id });
    return json({ ok: true });
  }

  // New order
  const table = Number(body.table);
  const want: { n: string; q: number }[] = Array.isArray(body.items) ? body.items.slice(0, 40) : [];
  if (!Number.isInteger(table) || table < 1 || table > 15) return json({ error: "Choose a table from 1 to 15" }, 400);
  if (!want.length || want.some(i => !Number.isInteger(i.q) || i.q < 1 || i.q > 20)) return json({ error: "Check your items" }, 400);
  const { data: menu } = await db.from("menu_items").select("name,price");
  const price = new Map((menu ?? []).map(m => [m.name, m.price]));
  if (want.some(i => !price.has(i.n))) return json({ error: "The menu has changed. Refresh the page." }, 400);
  const since = new Date(Date.now() - 600000).toISOString();
  const { count } = await db.from("orders").select("id", { count: "exact", head: true }).eq("table_no", table).gte("created_at", since);
  if ((count ?? 0) >= 6) return json({ error: "Too many orders from this table. Please call the cashier." }, 429);

  if (!hooked) hooked = await hookUp();
  const items = want.map(i => ({ n: i.n, q: i.q, p: price.get(i.n)! }));
  const total = items.reduce((s, i) => s + i.p * i.q, 0);
  const note = String(body.note ?? "").slice(0, 200);
  const { data: o, error } = await db.from("orders").insert({ table_no: table, items, total, note }).select("id").single();
  if (error) return json({ error: "Could not save the order" }, 500);
  const text = `🍽 TABLE ${table}\n\n` + items.map(i => `${i.q} × ${i.n} = ${i.p * i.q}`).join("\n") +
    (note ? `\n\n📝 ${note}` : "") + `\n\nTotal: ${total} ETB (VAT included)`;
  const sent = await tg("sendMessage", { chat_id: CASHIER, text, reply_markup: btn("✅ Accept", "accepted:" + o.id) });
  if (!sent.ok) {
    await db.from("orders").update({ status: "failed" }).eq("id", o.id);
    return json({ error: "The cashier did not receive it. Please call." }, 502);
  }
  return json({ id: o.id, total });
});
