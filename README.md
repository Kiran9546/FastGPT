# FastGPT

A full-stack AI chat application built with the MERN stack. FastGPT streams
conversational replies from Google's Gemini models, generates images from text
prompts, and includes a credit system backed by Stripe Checkout.

---

## Features

- **Streaming chat** — replies render token by token as they are generated.
  Stop a reply mid-way (Esc), regenerate the last one, edit and resend your
  latest prompt, retry a failed request, rate replies as helpful or not, and
  copy messages or code. If the connection drops, what already arrived is kept.
- **Conversation memory** — the last 20 messages of a chat are sent as context.
- **Conversations** — pin favourites to the top, grouped by date, searchable,
  renamable from the sidebar or header, copy or export as Markdown or plain
  text, delete with confirmation. The sidebar can be collapsed (`Ctrl/Cmd+B`).
- **AI image generation** — text-to-image via ImageKit, run as a background job
  so the UI never blocks. Download, publish or delete images from the gallery.
- **Community gallery** — users can publish generated images to a public feed.
- **Credit system** — 20 free credits on sign-up; 1 credit per text reply and
  2 per image, reserved atomically on the server and refunded automatically if
  a generation fails. A usage history is shown on the Credits page.
- **Stripe Checkout** — three purchasable plans, fulfilled by a signed webhook.
- **Accounts** — JWT sessions, bcrypt-hashed passwords, password reset by email,
  change password and
  sign out of all devices.
- **Light and dark themes** — the choice persists across sessions.
- **Markdown + syntax highlighting** — GitHub-flavoured Markdown, highlighted
  code blocks with a copy button, rendered safely.
- **Responsive layout** — collapsible sidebar on mobile.
- **Keyboard shortcuts** — `/` focuses the composer, `Esc` stops a reply,
  `Ctrl/Cmd+Shift+O` starts a new chat, `Ctrl/Cmd+B` toggles the sidebar, `F2`
  / `Delete` rename or delete the focused chat. The full list is under the
  conversation menu.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite, React Router 7, Tailwind CSS 4 |
| Backend | Node.js, Express 5 |
| Database | MongoDB with Mongoose |
| AI (text) | Gemini via its OpenAI-compatible endpoint |
| AI (images) | ImageKit AI image generation |
| Payments | Stripe Checkout + webhooks |
| Security | helmet, express-rate-limit, bcrypt, Mongoose sanitizeFilter |
| Auth | JSON Web Tokens, bcryptjs |

---

## Project structure

```
FastGPT/
├── client/                     # React frontend (Vite)
│   ├── src/
│   │   ├── components/         # ChatBox, Message, Sidebar
│   │   │   ├── fx/             # Tilt, Reveal, NetworkCanvas, icons, backgrounds
│   │   │   └── landing/        # Landing page hero and story illustrations
│   │   ├── context/            # AppContext - auth, chats, theme, axios
│   │   ├── fx/                 # Motion hooks (tilt, parallax, reveal, count-up)
│   │   ├── pages/              # Landing, Login, Credits, Community, Loading
│   │   ├── assets/             # Icons, images, sample data
│   │   └── App.jsx
│   └── .env                    # Not committed - see .env.example
│
└── server/                     # Express API
    ├── configs/                # db, gemini, openai, imageKit
    ├── controllers/            # user, chat, message, credit
    ├── middlewares/            # JWT auth guard
    ├── models/                 # User, Chat, Transaction
    ├── routes/                 # Route definitions
    ├── makeMaster.js           # Admin CLI (see Admin tooling)
    ├── testImage.js            # Image pipeline smoke test
    ├── server.js               # Entry point
    └── .env                    # Not committed - see .env.example
```

---

## Prerequisites

- **Node.js 18+** (20+ recommended)
- **MongoDB** — a local instance or a MongoDB Atlas cluster
- **A Gemini API key** — from [Google AI Studio](https://aistudio.google.com/apikey)
- **An ImageKit account** — for image generation and storage
- **A Stripe account** — only if you want the credit-purchase flow

---

## Getting started

### 1. Clone and install

```bash
git clone https://github.com/<your-username>/FastGPT.git
cd FastGPT

cd server && npm install
cd ../client && npm install
```

### 2. Configure the backend

Copy the example file and fill in your own values:

```bash
cd server
cp .env.example .env
```

| Variable | Required | Description |
| --- | --- | --- |
| `MONGODB_URI` | Yes | Connection string. Data lives in the `fastgpt` database. |
| `JWT_SECRET` | Yes | Long random string (32+ characters, e.g. `openssl rand -hex 32`). Shorter values are refused when `NODE_ENV=production`. |
| `GEMINI_API_KEY` | Yes | Google AI Studio key. |
| `IMAGEKIT_PUBLIC_KEY` | Yes | From your ImageKit dashboard. |
| `IMAGEKIT_PRIVATE_KEY` | Yes | From your ImageKit dashboard. Server only. |
| `IMAGEKIT_URL_ENDPOINT` | Yes | `https://` URL, e.g. `https://ik.imagekit.io/your_id`. |
| `CLIENT_URL` | In production | Origin of the web app, e.g. `https://app.example.com`. Used for the CORS allowlist and Stripe redirects. |
| `CORS_ORIGINS` | No | Extra allowed origins, comma separated. |
| `NODE_ENV` | In production | Set to `production` to enforce the production checks and HSTS. |
| `TRUST_PROXY` | Behind a proxy | Number of reverse proxies in front of the API (usually `1` on Render, Railway, Heroku or behind nginx), so rate limits see real client IPs. |
| `PORT` | No | API port. Defaults to `3000`. |
| `JWT_EXPIRES_IN` | No | Session length. Defaults to `7d`. |
| `GEMINI_MODEL` | No | Chat model. Defaults to `gemini-3.5-flash-lite`. |
| `GEMINI_BASE_URL` | No | Override the Gemini OpenAI-compatible endpoint (e.g. a proxy). |
| `IMAGE_POLL_MS` | No | Image poll interval in ms. Defaults to `1500`. |
| `STRIPE_SECRET_KEY` | For payments | Stripe secret key. |
| `STRIPE_WEBHOOK_SECRET` | For payments | Without it purchases are never credited (unsigned webhooks are rejected). |
| `SMTP_HOST` | For password reset | SMTP server, e.g. `smtp.resend.com`, `smtp.gmail.com`. |
| `SMTP_PORT` | No | Defaults to `587` (STARTTLS). |
| `SMTP_SECURE` | No | `true` for port 465 (implicit TLS). |
| `SMTP_USER` / `SMTP_PASS` | For password reset | SMTP credentials. |
| `MAIL_FROM` | For password reset | Sender, e.g. `FastGPT <no-reply@your-domain.com>`. |
| `PASSWORD_RESET_DEV_CONSOLE` | No | `true` prints reset links to the server console instead of emailing them. Development only; ignored in production. |

The server checks these at startup and exits with a list of the missing
variable **names** (never their values) if anything required is absent.

### 3. Configure the frontend

```bash
cd client
cp .env.example .env
```

| Variable | Description |
| --- | --- |
| `VITE_SERVER_URL` | Base URL of the API, e.g. `http://localhost:3000`. |

> **Note:** every `VITE_`-prefixed variable is compiled into the public
> JavaScript bundle. Never put a secret in the client `.env`.

### 4. Run it

Two terminals:

```bash
# Terminal 1 - API on http://localhost:3000
cd server
npm run server        # nodemon, auto-restarts on changes
# or: npm start       # plain node, for production

# Terminal 2 - UI on http://localhost:5173
cd client
npm run dev
```

Open <http://localhost:5173>, create an account, and start chatting. New
accounts begin with 20 credits.

---

## Stripe setup

Creating a Checkout session is only half the flow. **Credits are granted by the
webhook**, so without it a customer pays and receives nothing.

### Local development

```bash
stripe listen --forward-to localhost:3000/api/credit/webhook
```

Copy the `whsec_...` value it prints into `STRIPE_WEBHOOK_SECRET` in
`server/.env`, then restart the API.

### Production

1. In the Stripe Dashboard, add an endpoint:
   `https://your-domain.com/api/credit/webhook`
2. Subscribe it to `checkout.session.completed` and
   `checkout.session.async_payment_succeeded`.
3. Put the signing secret into `STRIPE_WEBHOOK_SECRET`.

> Unsigned webhooks are always rejected. If `STRIPE_WEBHOOK_SECRET` is unset
> the endpoint answers `503` and no purchase is credited, so set it before
> taking payments. (Earlier versions accepted unsigned events when the secret
> was missing, which would have let anyone forge a "payment completed" event.)

The webhook is idempotent: replayed events do not grant credits twice.

---

## Admin tooling

The repository ships a small CLI for flagging an account as an **admin
(master) account**. Such accounts skip every credit check, are never charged
for messages or images, and cannot purchase plans.

```bash
cd server
node makeMaster.js user@example.com            # grant
node makeMaster.js user@example.com --revoke   # revoke
```

The flag can only be set from the database or this script — there is
deliberately **no API endpoint** to grant it, so it cannot be escalated through
the web app. The script touches only that one field; names, emails, passwords
and credit balances are left untouched.

---

## API reference

Authenticated routes expect `Authorization: Bearer <token>` (a bare token is
still accepted for older clients). Errors use real HTTP status codes
(`400` invalid input, `401` signed out, `402` not enough credits, `404` not
found or not yours, `409` email taken, `429` rate limited) with a body of
`{ "success": false, "message": "..." }`.

### Auth

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/user/register` | — | Create an account. Returns a token. |
| `POST` | `/api/user/login` | — | Log in. Returns a token. |
| `GET` | `/api/user/data` | Yes | Current user profile. |
| `POST` | `/api/user/change-password` | Yes | `currentPassword`, `newPassword`. Signs out other devices; returns a fresh token. |
| `POST` | `/api/user/logout-all` | Yes | Revokes every token issued for the account. |
| `GET` | `/api/user/auth-options` | — | `{ passwordReset }`: whether reset email is configured. |
| `POST` | `/api/user/forgot-password` | — | `email`. Same response whether or not the account exists. |
| `POST` | `/api/user/reset-password` | — | `token`, `password`. Single use; signs out every session. |

### Chats

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/chat/create` | Yes | Create a new chat. (Was `GET`.) |
| `GET` | `/api/chat/get` | Yes | List the user's chats. |
| `POST` | `/api/chat/rename` | Yes | `chatId`, `name`. Does not move the chat up the list. |
| `POST` | `/api/chat/pin` | Yes | `chatId`, `pinned`. Pinned chats are listed first. |
| `POST` | `/api/chat/delete` | Yes | Delete a chat and its generated images. |

### Messages

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/message/text` | Yes | `chatId`, `prompt` (max 8,000 chars). `stream: true` for SSE, `regenerate: true` to redo the last reply, `editLast: true` to replace the latest prompt and its reply. |
| `POST` | `/api/message/image` | Yes | `chatId`, `prompt` (max 1,000 chars), `isPublished`, `editLast`. Returns a `jobId`. |
| `GET` | `/api/message/image/status/:jobId` | Yes | Poll job status (owner only). |
| `POST` | `/api/message/image/publish` | Yes | `chatId`, `messageId`, `isPublished`. |
| `POST` | `/api/message/image/delete` | Yes | `chatId`, `messageId`. Also removes the file from ImageKit. |
| `POST` | `/api/message/feedback` | Yes | `chatId`, `messageId`, `value` (`"up"`, `"down"` or `null`). Assistant replies only. |
| `GET` | `/api/user/published-images` | — | Public gallery. `?page=&limit=` (max 60). |

`POST /api/message/text` with `stream: true` returns `text/event-stream`, one
JSON payload per `data:` frame:

```
data: {"type":"delta","content":"Hel"}
data: {"type":"delta","content":"lo"}
data: {"type":"done","reply":{...},"chatName":"...","credits":19}
data: {"type":"error","message":"..."}
```

Without `stream: true` the same endpoint returns a single JSON response.

### Credits

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/credit/plan` | — | List purchasable plans. |
| `GET` | `/api/credit/history` | Yes | Latest 50 credit movements (spends, refunds, purchases). |
| `POST` | `/api/credit/purchase` | Yes | Create a Checkout session. |
| `POST` | `/api/credit/webhook` | Stripe | Fulfilment. Raw body, signature verified. |

---

## How it works

### Streaming replies

The text endpoint streams Server-Sent Events. The client reads the body with a
`ReadableStream` reader and appends each delta to the message as it arrives, so
the first characters appear in roughly a second even when the full answer takes
several. The completed reply is written to MongoDB when the stream finishes.

Pressing **Stop** closes the connection; the server aborts the provider call,
saves whatever had arrived (marked as stopped) and keeps the credit. If nothing
had arrived yet, the credit is refunded.

### Credits

Costs are fixed on the server (1 per text reply, 2 per image). A credit is
**reserved before** the AI provider is called, with a single conditional
database update that only succeeds if the balance still covers it, so
parallel requests cannot overspend. If the provider fails, the reservation is
refunded exactly once (refunds carry a unique key in the `creditledgers`
collection). Every movement is recorded there and shown on the Credits page.

### Image generation

Images are produced by an ImageKit `ik-genimg` transformation, which takes
roughly 45–60 seconds. Rather than holding the HTTP request open, the API:

1. saves the user's prompt and returns a `jobId` immediately,
2. polls ImageKit in the background until the final image is ready,
3. uploads it to the media library and appends it to the chat,
4. refunds the 2 credits automatically if anything fails.

Jobs are stored in MongoDB (`imagejobs`, auto-deleted after a day), so a
server restart mid-generation no longer loses the refund: on startup any
interrupted job is marked failed and refunded once.

The browser polls the status endpoint and renders the image when it lands.

### Choosing a model

`GEMINI_MODEL` matters a lot for responsiveness. Measured on the same prompt:

| Model | Approx. latency |
| --- | --- |
| `gemini-3.5-flash-lite` (default) | ~1.1 s |
| `gemini-3.1-flash-lite` | ~1.8 s |
| `gemini-3.5-flash` | ~11.5 s |
| `gemini-3.6-flash` | 17 s+ (a reasoning model) |

The lite model is the right default for interactive chat. Switch to a heavier
model if you want deeper answers and can accept the wait.

---

## Troubleshooting

**"The AI service is busy right now"** — usually the Gemini free-tier quota,
which is per model. Wait, or set `GEMINI_MODEL` to a different model. The
server log has the provider's exact error (users only see a generic message).

**Every reply fails with "couldn't complete this request"** — check the server
log; a common cause is a retired model. List what your key supports:

```bash
curl -H "Authorization: Bearer $GEMINI_API_KEY" \
  https://generativelanguage.googleapis.com/v1beta/openai/models
```

**Payment succeeds but no credits arrive** — the webhook is not reaching your
server. See [Stripe setup](#stripe-setup).

**Image generation times out** — check `IMAGEKIT_URL_ENDPOINT` and confirm AI
generation is enabled on your ImageKit plan. Test the pipeline directly:

```bash
cd server
node testImage.js "a red sailboat on a calm lake"
```

**UI shows stale content after pulling changes** — Vite caches transformed
modules. Restart the dev server, or `rm -rf client/node_modules/.vite`.

**`EADDRINUSE`** — port 3000 or 5173 is already taken by another process.

**"Too many requests"** — rate limits are per account for AI endpoints and per
IP for sign-in. Behind a reverse proxy, set `TRUST_PROXY` or every user will
share one IP's limit.

---

## Security notes

**Authentication**
- Passwords are hashed with bcrypt (work factor 12); older hashes are upgraded
  on the next sign-in. New passwords need 8+ characters (max 72 bytes, the
  bcrypt limit).
- JWTs are HS256-only, expire after 7 days by default, and carry a token
  version: changing the password or "Sign out of all devices" revokes every
  older token.
- Tokens are sent in the `Authorization` header (never in URLs), which also
  means the API is not exposed to CSRF.
- Sign-in failures return one message whether or not the email exists, and the
  check takes the same time either way. Registration has to report a taken
  email; it is rate limited instead.

**Authorization and data**
- Identity always comes from the verified token. Every chat, image and job
  query is scoped to that user; another user's ids simply return `404`.
- Input is type-checked and length-limited on the server; ids must be valid
  ObjectIds. Mongoose `sanitizeFilter` blocks `$` operators smuggled in
  through request bodies.
- `credits`, `isMaster` and `tokenVersion` can never be set through the API.
  Master accounts are granted only by `makeMaster.js`.

**Abuse protection**
- Rate limits: sign-in (10 failures per 15 min per IP+email, 50 per IP),
  registration, AI text (20/min) and images (5/min, 2 running at once) per
  account, and a 300/min per-IP ceiling on the whole API.
- Request bodies are capped at 64 KB; request headers must arrive within 20 s.

**AI safety**
- Provider keys stay on the server. The model gets a system prompt stating it
  has no tools or authority, but that is guidance, not the boundary: nothing
  the model outputs can change credits, accounts or data, because those
  operations are decided by server code that never reads model output.
- Replies are rendered as Markdown without raw HTML, with `javascript:` and
  other unsafe links removed, and **images in replies are not loaded** (a
  prompt-injected reply could otherwise leak the conversation through an image
  URL). Code is escaped before highlighting.
- Prompt injection cannot be fully prevented; these controls limit what it can
  achieve.

**Headers and transport**
- The API sends a strict CSP (`default-src 'none'`), `nosniff`,
  `frame-ancestors 'none'`, `no-referrer`, `Cache-Control: no-store`, and HSTS
  when `NODE_ENV=production`. CORS only allows `CLIENT_URL`/`CORS_ORIGINS`
  (plus localhost in development).
- The production frontend build includes a Content Security Policy that only
  allows scripts from its own origin. When hosting the built `client/dist`,
  also send `Content-Security-Policy: frame-ancestors 'none'`,
  `X-Content-Type-Options: nosniff` and `Strict-Transport-Security` as
  response headers (a `<meta>` tag cannot set these).

**Logging and secrets**
- Logs carry ids and status codes only, never prompts, image URLs, tokens,
  passwords or provider response bodies. Users see generic error messages.
- `.env` files are git-ignored in both `client/` and `server/`. **Never commit
  them.** If a key is ever pushed, rotate it; removing the file later does
  not remove it from history. Only `VITE_`-prefixed values reach the browser,
  and none of them are secret.

**Password reset**
- Requires SMTP to be configured; otherwise "Forgot password?" is hidden and
  the endpoint answers `503`.
- Tokens are 256-bit random values. Only their SHA-256 hash is stored, they
  expire after 30 minutes, only the newest one works, and redeeming one is a
  single atomic delete, so a link works exactly once.
- The link carries the token in the URL fragment (`#token=`), which browsers
  never send to servers, so it stays out of logs and Referer headers; the
  page removes it from the address bar.
- "Forgot password" returns the same message, with the same timing, whether
  or not the email has an account. Requests are limited per IP and per
  address (3 an hour) so nobody can flood an inbox.
- A reset (or a password change) signs out every session and sends the owner
  a "your password was changed" email.

**Known limitations**
- `imagekit@6` depends on an old `uuid` with a moderate advisory that only
  affects `v3/v5/v6` called with a buffer; the SDK only calls `v4()`, so it is
  not reachable here.
- Sessions use a token in `localStorage`. The CSP and safe rendering are the
  defence against XSS stealing it; moving to `HttpOnly` cookies would need
  CSRF protection and same-site hosting.

---

## Available scripts

**Server**

| Command | Description |
| --- | --- |
| `npm run server` | Start with nodemon (development). |
| `npm start` | Start with node (production). |

**Client**

| Command | Description |
| --- | --- |
| `npm run dev` | Vite dev server. |
| `npm run build` | Production build to `dist/`. |
| `npm run preview` | Preview the production build. |
| `npm run lint` | Run ESLint. |

---

## License

No license has been specified. Add one (for example MIT) if you intend others
to reuse this code.
