// Cloudflare Worker: sends Telegram messages for new orders and feedback.
// The bot token stays here (secret), never inside the website code.
//
// Variables to set in Cloudflare (Settings > Variables and Secrets):
//   BOT_TOKEN        (Secret)  token from @BotFather
//   CASHIER_CHAT_ID  (Text)    chat id that receives orders
//   OWNER_CHAT_ID    (Text)    chat id that receives ratings/comments (optional, falls back to cashier)
//   ALLOWED_ORIGIN   (Text)    your site, e.g. https://yourname.github.io  (comma-separate several)

const hits = new Map(); // simple per-IP rate limit (resets when the worker restarts)

function cors(origin) {
  return {
    "Access-Control-Allow-Origin": origin || "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const clip = (s, n) => String(s == null ? "" : s).slice(0, n);
const int = (v, min, max) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};

function reply(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers }
  });
}

function buildOrder(d) {
  const table = int(d.table, 1, 200);
  if (table === null || !Array.isArray(d.items) || d.items.length < 1 || d.items.length > 30) return null;
  let total = 0;
  const lines = [];
  for (const it of d.items) {
    const qty = int(it.qty, 1, 50);
    const price = Number(it.price);
    if (qty === null || !isFinite(price) || price < 0 || price > 100000) return null;
    total += qty * price;
    lines.push(`• ${qty} x ${esc(clip(it.name, 60))}  (${qty * price} birr)`);
  }
  let text = `🛎 <b>New order - Table ${table}</b>\n\n${lines.join("\n")}\n\n<b>Total: ${total} birr</b>`;
  const note = clip(d.note, 200).trim();
  if (note) text += `\n\n📝 ${esc(note)}`;
  return { text, kind: "order" };
}

function buildFeedback(d) {
  const food = int(d.foodRating, 1, 5);
  const service = int(d.serviceRating, 1, 5);
  const table = int(d.table, 1, 200);
  if (food === null || service === null || table === null) return null;
  const stars = (n) => "★".repeat(n) + "☆".repeat(5 - n);
  const low = food <= 2 || service <= 2;
  let text = `${low ? "🚨" : "⭐"} <b>Customer feedback - Table ${table}</b>\n\n` +
    `Food: ${stars(food)} (${food}/5)\nService: ${stars(service)} (${service}/5)`;
  const comment = clip(d.comment, 500).trim();
  if (comment) text += `\n\n💬 ${esc(comment)}`;
  return { text, kind: "feedback" };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = (env.ALLOWED_ORIGIN || "").split(",").map((s) => s.trim()).filter(Boolean);
    const originOk = allowed.length === 0 || allowed.includes(origin);
    const headers = cors(originOk ? origin || "*" : "null");

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method !== "POST") return reply({ error: "POST only" }, 405, headers);
    if (!originOk) return reply({ error: "Origin not allowed" }, 403, headers);

    // rate limit: 12 requests per minute per IP
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const now = Date.now();
    const recent = (hits.get(ip) || []).filter((t) => now - t < 60000);
    if (recent.length >= 12) return reply({ error: "Too many requests" }, 429, headers);
    recent.push(now);
    hits.set(ip, recent);
    if (hits.size > 5000) hits.clear();

    if (!env.BOT_TOKEN || !env.CASHIER_CHAT_ID) return reply({ error: "Worker not configured" }, 500, headers);

    let data;
    try {
      const raw = await request.text();
      if (raw.length > 8000) return reply({ error: "Too large" }, 413, headers);
      data = JSON.parse(raw);
    } catch (e) {
      return reply({ error: "Bad JSON" }, 400, headers);
    }

    const msg = data.type === "order" ? buildOrder(data)
      : data.type === "feedback" ? buildFeedback(data)
      : null;
    if (!msg) return reply({ error: "Invalid data" }, 400, headers);

    const chatId = msg.kind === "feedback" ? env.OWNER_CHAT_ID || env.CASHIER_CHAT_ID : env.CASHIER_CHAT_ID;
    // feedback also goes to cashier chat if owner is a different person? keep it simple: owner only.

    const tg = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: msg.text, parse_mode: "HTML" })
    });
    if (!tg.ok) return reply({ error: "Telegram failed" }, 502, headers);
    return reply({ ok: true }, 200, headers);
  }
};
