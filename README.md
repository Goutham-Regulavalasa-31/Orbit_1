# Orbit deployment

## Vercel staging

Import the repository root as a Vercel project and use Node.js 24. The checked-in
configuration builds Vite as static assets and routes the API and WebSocket
endpoint to the same Node.js function in Mumbai. Set the Preview environment
variables `MONGODB_URI`, `MONGODB_DB_NAME=orbit_staging`,
`ACCESS_TOKEN_SECRET`, and `REFRESH_TOKEN_SECRET`. Add the Cloudinary and
Gemini settings for the features you plan to test. Leave the frontend API and
socket URLs unset so both use the deployment origin.

Use a protected preview deployment. Socket.IO uses MongoDB change streams and
a TTL-indexed `socket_events` collection for delivery between function instances.
Vercel limits function request bodies to 4.5 MB, including multipart overhead.
Use small files for staging and verify the upload size requirements before a
public launch.

## Standalone Node deployment

Use Node.js 24 LTS. Build from the repository root.

```sh
npm --prefix client ci
npm --prefix client run build
npm --prefix server ci --omit=dev
npm --prefix server start
```

Set `NODE_ENV=production`, `PORT`, `MONGODB_URI`, and two distinct random token secrets of at least 32 characters using your host's environment settings. See [server/.env.example](server/.env.example) for Cloudinary and Gemini settings.

For staging, explicitly set `MONGODB_DB_NAME=orbit_staging` and use the staging database user's URI for `MONGODB_URI`. The database name defaults to `orbit` when the setting is omitted.

Keep `client/dist` beside the `server` directory in the deployed artifact. Leave `VITE_API_BASE_URL`, `VITE_SOCKET_URL`, and `CORS_ORIGIN` unset for the same-origin deployment.

Terminate HTTPS at the ingress and forward API and Socket.IO traffic to the same Node service. Enable WebSocket upgrades. If the ingress replaces forwarding headers, set `TRUST_PROXY` to the trusted proxy IPs or CIDRs and verify per-client rate limiting. Use `/health` for the HTTP health probe.

On staging, verify sign-in, session refresh, direct navigation to a frontend route, MongoDB-backed reads and writes, media uploads, real-time messages, and AI summaries with the intended service credentials.
