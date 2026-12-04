# Iron & Ounces push server

Sends a lock-screen alert when a rest timer ends. It runs on Cloudflare Workers (free plan).
Each device gets a Durable Object whose alarm fires at the end of the rest and sends a Web Push.

- `src/index.js`: `/schedule` and `/cancel` endpoints, plus the Durable Object.
- `src/webpush.js`: VAPID signing and aes128gcm payload encryption with WebCrypto.
- `npm test` checks the encryption against the `http_ece` reference library.

Deploy: `npx wrangler deploy`, then `npx wrangler secret put VAPID_PRIVATE`.
The public VAPID key lives in `wrangler.toml` and in the app's `IO_PUSH` config.
