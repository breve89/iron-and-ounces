// Checks that push payloads decrypt with the reference implementation and that the VAPID token verifies.
import ece from "http_ece";
import crypto from "node:crypto";
import assert from "node:assert";
import { sendPush, b64u } from "../src/webpush.js";

const ua = crypto.createECDH("prime256v1"); ua.generateKeys();
const auth = crypto.randomBytes(16);
const sub = { endpoint: "https://web.push.apple.com/QTest123", keys: { p256dh: ua.getPublicKey().toString("base64url"), auth: auth.toString("base64url") } };

const v = await globalThis.crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const env = { VAPID_PUBLIC: b64u.encode(await globalThis.crypto.subtle.exportKey("raw", v.publicKey)), VAPID_PRIVATE: (await globalThis.crypto.subtle.exportKey("jwk", v.privateKey)).d, VAPID_SUBJECT: "https://example.com/" };

let seen;
await sendPush(sub, { title: "Rest is over", body: "Next: Bench press, set 2 of 4" }, env, async (url, init) => { seen = { url, init }; return new Response(null, { status: 201 }); });

const plain = ece.decrypt(Buffer.from(seen.init.body), { version: "aes128gcm", privateKey: ua, authSecret: auth });
assert.deepStrictEqual(JSON.parse(plain.toString()), { title: "Rest is over", body: "Next: Bench press, set 2 of 4" });

const [, t, k] = seen.init.headers.Authorization.match(/^vapid t=([^,]+), k=(.+)$/);
assert.strictEqual(k, env.VAPID_PUBLIC);
const [h, p, s] = t.split(".");
const claims = JSON.parse(Buffer.from(p, "base64url"));
assert.strictEqual(claims.aud, "https://web.push.apple.com");
assert.ok(claims.exp > Date.now() / 1000 && claims.exp < Date.now() / 1000 + 24 * 3600);
assert.ok(await globalThis.crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, v.publicKey, b64u.decode(s), new TextEncoder().encode(h + "." + p)));
assert.strictEqual(seen.init.headers["Content-Encoding"], "aes128gcm");
console.log("crypto ok: payload decrypts, VAPID token verifies");
