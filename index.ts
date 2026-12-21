// Zaytan team bot (Supabase Edge Function). The only secret you add: BOT_TOKEN
import { createClient } from "npm:@supabase/supabase-js@2";

const TOKEN = Deno.env.get("BOT_TOKEN") ?? "";
const URL_ = Deno.env.get("SUPABASE_URL")!;
const db = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info" };

async function secret() {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("hook:" + TOKEN));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function tg(method: string, body: unknown) {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return await r.json();
}
const send = (chat: number, text: string, extra: object = {}) => tg("sendMessage", { chat_id: chat, text: text.slice(0, 4000), ...extra });
const isBoss = (r: string) => r === "ceo" || r === "manager";
const B = { cafe: "☕ New cafe / አዲስ ካፌ", find: "🔎 Websites / ድረ-ገጾች", tasks: "✅ Tasks / ስራዎች", ann: "📢 Announce", task: "➕ New task", done: "✔️ Done / ጨርሻለሁ", cancel: "✖️ Cancel / ሰርዝ" };
const kb = (rows: string[][]) => ({ reply_markup: { keyboard: rows.map((r) => r.map((text) => ({ text }))), resize_keyboard: true } });
const menu = (role: string) => kb(isBoss(role) ? [[B.cafe, B.find], [B.tasks, B.task], [B.ann]] : [[B.cafe, B.find], [B.tasks]]);
const setState = (id: number, state: unknown) => db.from("bot_users").update({ state }).eq("chat_id", id);
async function people(roles: string[]) {
  const { data } = await db.from("bot_users").select("chat_id").in("role", roles);
  return (data ?? []).map((u) => Number(u.chat_id));
}
const STAFF = ["ceo", "manager", "sales", "team"];
async function broadcast(a: { id: string; title: string; body?: string | null }) {
  for (const id of await people(STAFF)) {
    await send(id, `📢 ${a.title}${a.body ? "\n\n" + a.body : ""}`, { reply_markup: { inline_keyboard: [[{ text: "💬 Comment", callback_data: "c:" + a.id }]] } });
  }
}
async function toBosses(text: string, extra: object = {}) {
  for (const id of await people(["ceo", "manager"])) await send(id, text, extra);
}
async function savePhoto(fileId: string, folder: string, n: number) {
  const f = await tg("getFile", { file_id: fileId });
  if (!f.ok) return null;
  const bytes = await (await fetch(`https://api.telegram.org/file/bot${TOKEN}/${f.result.file_path}`)).arrayBuffer();
  const path = `${folder}/${n}-${fileId.slice(-12)}.jpg`;
  const { error } = await db.storage.from("menus").upload(path, bytes, { contentType: "image/jpeg", upsert: true });
  return error ? null : path;
}

async function onCallback(q: any) {
  const chat = q.from.id;
  await tg("answerCallbackQuery", { callback_query_id: q.id });
  const { data: me } = await db.from("bot_users").select("*").eq("chat_id", chat).maybeSingle();
  if (!me || me.role === "pending") return;
  const [k, a, b] = String(q.data).split(":");
  if (k === "c") {
    await setState(chat, { step: "comment", ann: a });
    return send(chat, "Write your comment:", kb([[B.cancel]]));
  }
  if (k === "r" && me.role === "ceo" && ["sales", "team", "manager"].includes(b)) {
    await db.from("bot_users").update({ role: b }).eq("chat_id", Number(a)).neq("role", "ceo");
    await send(Number(a), `You are approved as ${b} ✅`, menu(b));
    return send(chat, "Approved.");
  }
}

async function onMessage(m: any) {
  if (m.chat.type !== "private") return;
  const chat = m.chat.id, text = (m.text ?? "").trim();
  const name = [m.from.first_name, m.from.last_name].filter(Boolean).join(" ");
  let { data: me } = await db.from("bot_users").select("*").eq("chat_id", chat).maybeSingle();

  if (text.startsWith("/claim ")) {
    const { data: s } = await db.from("bot_setup").select("claim_code").eq("id", 1).single();
    if (s?.claim_code && text.slice(7).trim() === s.claim_code) {
      await db.from("bot_users").upsert({ chat_id: chat, name, role: "ceo", state: null });
      await db.from("bot_setup").update({ claim_code: null }).eq("id", 1);
      return send(chat, "Welcome, CEO 👑", menu("ceo"));
    }
    return send(chat, "That code is not valid.");
  }
  if (!me) {
    await db.from("bot_users").insert({ chat_id: chat, name });
    for (const id of await people(["ceo"])) {
      await send(id, `New person: ${name}${m.from.username ? " @" + m.from.username : ""}`, { reply_markup: { inline_keyboard: [["sales", "team", "manager"].map((r) => ({ text: r, callback_data: `r:${chat}:${r}` }))] } });
    }
    return send(chat, "Request sent. Please wait for the CEO to approve you.");
  }
  if (me.role === "pending") return send(chat, "Still waiting for approval.");
  const st = me.state;
  if (text === "/start" || text === B.cancel) { await setState(chat, null); return send(chat, "Choose:", menu(me.role)); }

  if (text === B.cafe) { await setState(chat, { step: "name", d: {}, photos: [] }); return send(chat, "Cafe name?", kb([[B.cancel]])); }
  if (text === B.find) { await setState(chat, { step: "find" }); return send(chat, "Type a cafe name (or * for all):", kb([[B.cancel]])); }
  if (text === B.tasks) {
    await setState(chat, null);
    const { data } = await db.from("tasks").select("*").eq("status", "open").order("created_at", { ascending: false }).limit(15);
    return send(chat, data?.length ? data.map((t) => `• ${t.title}${t.due_date ? " (due " + t.due_date + ")" : ""}${t.description ? "\n  " + t.description : ""}`).join("\n\n") : "No open tasks.", menu(me.role));
  }
  if (text === B.ann && isBoss(me.role)) { await setState(chat, { step: "ann" }); return send(chat, "Write the announcement. First line is the title.", kb([[B.cancel]])); }
  if (text === B.task && isBoss(me.role)) { await setState(chat, { step: "task" }); return send(chat, "Write the task. First line is the title.", kb([[B.cancel]])); }

  switch (st?.step) {
    case "name": case "phone": case "address": case "details": {
      if (!text) return send(chat, "Please send text.");
      st.d[st.step] = text.slice(0, 2000);
      const next: Record<string, [string, string]> = {
        name: ["phone", "Cafe phone number?"], phone: ["address", "Address?"],
        address: ["details", "Details: opening hours, colors, menu notes?"],
        details: ["photos", "Send menu photos one by one. Then press Done."],
      };
      const [step, ask] = next[st.step];
      st.step = step;
      await setState(chat, st);
      return send(chat, ask, step === "photos" ? kb([[B.done], [B.cancel]]) : {});
    }
    case "photos": {
      if (m.photo) {
        st.folder ??= `bot/${crypto.randomUUID()}`;
        const p = await savePhoto(m.photo[m.photo.length - 1].file_id, st.folder, m.message_id);
        if (!p) return send(chat, "That photo failed. Send it again.");
        // Separate rows of state would race when an album arrives; Telegram is limited to 1 connection.
        st.photos.push(p);
        await setState(chat, st);
        return send(chat, `Photo ${st.photos.length} saved.`);
      }
      if (text !== B.done) return send(chat, "Send a photo, or press Done.");
      const d = st.d;
      const { error } = await db.from("leads").insert({ name: d.name, phone: d.phone, address: d.address, details: d.details, photos: st.photos, sender_name: me.name, bot_chat_id: chat, user_id: null });
      if (error) return send(chat, "Could not save. Press Done again.");
      await setState(chat, null);
      await toBosses(`☕ NEW CAFE from ${me.name}\n\nName: ${d.name}\nPhone: ${d.phone}\nAddress: ${d.address}\nDetails: ${d.details}\nPhotos: ${st.photos.length}`);
      for (const id of await people(["ceo"])) {
        for (const p of st.photos) {
          const { data } = await db.storage.from("menus").createSignedUrl(p, 3600);
          if (data) await tg("sendPhoto", { chat_id: id, photo: data.signedUrl, caption: d.name });
        }
      }
      return send(chat, "Sent to the CEO ✅", menu(me.role));
    }
    case "find": {
      const q = text === "*" ? "" : text.replace(/[%_]/g, "");
      const { data } = await db.from("leads").select("name,website_url").eq("status", "done").ilike("name", `%${q}%`).limit(30);
      return send(chat, data?.length ? data.map((l) => `${l.name}\n${l.website_url ?? "(link not added yet)"}`).join("\n\n") : "Nothing found.");
    }
    case "comment": {
      if (!text) return send(chat, "Please send text.");
      const { data: a } = await db.from("announcements").select("title,comments_enabled").eq("id", st.ann).maybeSingle();
      await setState(chat, null);
      if (!a?.comments_enabled) return send(chat, "Comments are closed.", menu(me.role));
      await db.from("comments").insert({ announcement_id: st.ann, user_id: null, author_name: me.name, body: text });
      await toBosses(`💬 ${me.name} on "${a.title}":\n${text}`);
      return send(chat, "Comment added.", menu(me.role));
    }
    case "ann": case "task": {
      if (!isBoss(me.role) || !text) return send(chat, "Please send text.");
      const [title, ...rest] = text.split("\n");
      const body = rest.join("\n").trim() || null;
      await setState(chat, null);
      if (st.step === "ann") {
        const { data, error } = await db.from("announcements").insert({ title, body, comments_enabled: true }).select().single();
        if (error) return send(chat, "Could not post.", menu(me.role));
        await broadcast(data);
      } else {
        const { error } = await db.from("tasks").insert({ title, description: body });
        if (error) return send(chat, "Could not add.", menu(me.role));
        for (const id of await people(STAFF)) await send(id, `✅ New task: ${title}${body ? "\n" + body : ""}`);
      }
      return send(chat, "Done.", menu(me.role));
    }
  }
  return send(chat, "Choose a button:", menu(me.role));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const u = new URL(req.url);
  if (!TOKEN) return new Response("Add the BOT_TOKEN secret in Supabase first.");

  // Open ?setup=1 once. It only ever points the bot at this function.
  if (u.searchParams.has("setup")) {
    const r = await tg("setWebhook", { url: `${URL_}/functions/v1/bot`, secret_token: await secret(), max_connections: 1, allowed_updates: ["message", "callback_query"] });
    return new Response(r.ok ? "Bot connected ✅" : "Failed: " + r.description);
  }

  // Website asks the bot to push an announcement it just saved.
  if (u.searchParams.has("broadcast")) {
    const jwt = (req.headers.get("authorization") ?? "").replace("Bearer ", "");
    const { data: { user } } = await db.auth.getUser(jwt);
    const { data: p } = user ? await db.from("profiles").select("role,approved").eq("id", user.id).maybeSingle() : { data: null };
    if (p?.role !== "admin" || !p.approved) return new Response("no", { status: 403, headers: cors });
    const { id } = await req.json();
    const { data: a } = await db.from("announcements").select("*").eq("id", id).single();
    if (a) await broadcast(a);
    return new Response("ok", { headers: cors });
  }

  if (req.headers.get("x-telegram-bot-api-secret-token") !== await secret()) return new Response("no", { status: 401 });
  try {
    const up = await req.json();
    if (up.callback_query) await onCallback(up.callback_query);
    else if (up.message) await onMessage(up.message);
  } catch (e) {
    console.error(e);
  }
  return new Response("ok");
});
