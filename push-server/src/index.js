// Iron & Ounces push server: sends a lock-screen alert when a rest timer ends.
// Each device gets one Durable Object. Its alarm fires at the end of the rest and sends a Web Push.
import { DurableObject } from "cloudflare:workers";
import { sendPush } from "./webpush.js";

const MAX_AHEAD = 15 * 60 * 1000; // rests longer than 15 minutes are not scheduled
const PUSH_HOSTS = [/^web\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^[a-z0-9-]+\.notify\.windows\.com$/];

const ok = (data, cors, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", ...cors } });

function corsFor(req, env) {
  const origin = req.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!allowed.includes(origin)) return null;
  return { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "content-type", "Access-Control-Max-Age": "86400", Vary: "Origin" };
}

function validSub(s, env) {
  if (!s || typeof s.endpoint !== "string" || s.endpoint.length > 1000 || !s.keys || typeof s.keys.p256dh !== "string" || typeof s.keys.auth !== "string") return false;
  if (s.keys.p256dh.length > 200 || s.keys.auth.length > 50) return false;
  let u;
  try { u = new URL(s.endpoint); } catch { return false; }
  if (env.TEST_PUSH_ORIGIN && u.origin === env.TEST_PUSH_ORIGIN) return true; // local testing only, never set in production
  return u.protocol === "https:" && PUSH_HOSTS.some((r) => r.test(u.hostname));
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const cors = corsFor(req, env);
    if (req.method === "OPTIONS") return new Response(null, { status: cors ? 204 : 403, headers: cors || {} });
    if (url.pathname === "/") return new Response("Iron & Ounces push server", { headers: { "content-type": "text/plain" } });
    if (req.method !== "POST" || !["/schedule", "/cancel"].includes(url.pathname)) return new Response("Not found", { status: 404 });
    if (!cors) return new Response("Origin not allowed", { status: 403 });
    let b;
    try { b = await req.json(); } catch { return ok({ error: "bad json" }, cors, 400); }
    if (typeof b.id !== "string" || !/^[a-zA-Z0-9-]{16,64}$/.test(b.id) || !Number.isFinite(b.seq)) return ok({ error: "bad request" }, cors, 400);
    const stub = env.DEVICE.get(env.DEVICE.idFromName(b.id));
    if (url.pathname === "/cancel") return ok(await stub.cancel(b.seq), cors);
    const now = Date.now();
    if (!Number.isFinite(b.at) || b.at < now - 5000 || b.at > now + MAX_AHEAD) return ok({ error: "bad time" }, cors, 400);
    if (!validSub(b.sub, env)) return ok({ error: "bad subscription" }, cors, 400);
    const msg = { title: String(b.title || "Rest is over").slice(0, 60), body: String(b.body || "Time for your next set.").slice(0, 140) };
    return ok(await stub.schedule({ seq: b.seq, at: Math.max(b.at, now + 500), sub: { endpoint: b.sub.endpoint, keys: { p256dh: b.sub.keys.p256dh, auth: b.sub.keys.auth } }, msg }), cors);
  },
};

export class Device extends DurableObject {
  // Newer requests win, so a late "schedule" can't undo a "cancel" sent after it.
  async newer(seq) {
    const last = (await this.ctx.storage.get("seq")) || 0;
    if (seq <= last) return false;
    await this.ctx.storage.put("seq", seq);
    return true;
  }
  async schedule(job) {
    if (!(await this.newer(job.seq))) return { ok: true, stale: true };
    await this.ctx.storage.put("job", job);
    await this.ctx.storage.setAlarm(job.at);
    return { ok: true, at: job.at };
  }
  async cancel(seq) {
    if (!(await this.newer(seq))) return { ok: true, stale: true };
    await this.ctx.storage.delete("job");
    await this.ctx.storage.deleteAlarm();
    return { ok: true };
  }
  async alarm() {
    const job = await this.ctx.storage.get("job");
    if (!job) return;
    await this.ctx.storage.delete("job");
    const r = await sendPush(job.sub, job.msg, this.env);
    if (!r.ok && r.status !== 404 && r.status !== 410) console.log("push failed", r.status, await r.text());
  }
}
