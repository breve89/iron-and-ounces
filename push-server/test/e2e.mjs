// Run with `wrangler dev --port 8787` going. A fake push service on :8790 decrypts what arrives.
import http from "node:http";
import crypto from "node:crypto";
import ece from "http_ece";
const ua = crypto.createECDH("prime256v1"); ua.generateKeys(); const auth = crypto.randomBytes(16);
const got = [];
const srv = http.createServer((req, res) => { const c = []; req.on("data", (d) => c.push(d)); req.on("end", () => {
  const msg = JSON.parse(ece.decrypt(Buffer.concat(c), { version: "aes128gcm", privateKey: ua, authSecret: auth }).toString());
  got.push({ path: req.url, t: Date.now(), msg, ttl: req.headers.ttl }); res.writeHead(201); res.end(); }); }).listen(8790);
const sub = { endpoint: "http://localhost:8790/dev1", keys: { p256dh: ua.getPublicKey().toString("base64url"), auth: auth.toString("base64url") } };
const W = "http://localhost:8787", O = "https://breve89.github.io";
const post = (p, b, origin = O) => fetch(W + p, { method: "POST", headers: { "content-type": "application/json", Origin: origin }, body: JSON.stringify(b) }).then(async (r) => [r.status, r.headers.get("access-control-allow-origin"), await r.text()]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const id1 = "dev-aaaaaaaaaaaaaaaa", id2 = "dev-bbbbbbbbbbbbbbbb", id3 = "dev-cccccccccccccccc";
let seq = Date.now();
const t0 = Date.now();
console.log("preflight", await fetch(W + "/schedule", { method: "OPTIONS", headers: { Origin: O } }).then((r) => [r.status, r.headers.get("access-control-allow-origin")]));
console.log("bad origin", await post("/schedule", { id: id1, seq: 1, at: Date.now() + 2000, sub }, "https://evil.example"));
console.log("bad host", await post("/schedule", { id: id1, seq: ++seq, at: Date.now() + 2000, sub: { ...sub, endpoint: "https://evil.example/x" } }));
console.log("too far", await post("/schedule", { id: id1, seq: ++seq, at: Date.now() + 3600e3, sub }));
console.log("schedule 1", await post("/schedule", { id: id1, seq: ++seq, at: t0 + 3000, sub: { ...sub, endpoint: sub.endpoint.replace("dev1", "one") }, title: "Rest is over", body: "Next: Bench, set 2 of 4" }));
// device 2: schedule then cancel
console.log("schedule 2", await post("/schedule", { id: id2, seq: ++seq, at: t0 + 3000, sub: { ...sub, endpoint: sub.endpoint.replace("dev1", "two") } }));
console.log("cancel 2", await post("/cancel", { id: id2, seq: ++seq }));
// device 3: reschedule later (+15 s style), then a stale older request that must be ignored
const s3 = ++seq;
console.log("schedule 3", await post("/schedule", { id: id3, seq: s3 + 10, at: t0 + 5000, sub: { ...sub, endpoint: sub.endpoint.replace("dev1", "three") }, body: "moved" }));
console.log("stale 3", await post("/schedule", { id: id3, seq: s3, at: t0 + 2000, sub: { ...sub, endpoint: sub.endpoint.replace("dev1", "three") }, body: "stale" }));
await sleep(7000);
console.log("received", got.map((g) => ({ path: g.path, after: g.t - t0, msg: g.msg, ttl: g.ttl })));
srv.close();
