# FastGPT

A full-stack AI chat application built with the MERN stack. FastGPT streams
conversational replies from Google's Gemini models, generates images from text
prompts, and includes a credit system backed by Stripe Checkout.

---

## Features

- **Streaming chat** — replies render token by token as they are generated, so
  text appears in under a second instead of after the full response.
- **Conversation memory** — the last 20 messages of a chat are sent as context,
  so the model follows the thread instead of answering each message in isolation.
- **AI image generation** — text-to-image via ImageKit, run as a background job
  so the UI never blocks. Generated images are stored in the media library.
- **Community gallery** — users can publish generated images to a public feed.
- **Credit system** — 20 free credits on sign-up; 1 credit per text reply and
  2 per image. Credits are refunded automatically if a generation fails.
- **Stripe Checkout** — three purchasable plans, fulfilled by a signed webhook.
- **JWT authentication** — 30-day tokens, bcrypt-hashed passwords.
- **Light and dark themes** — the choice persists across sessions.
- **Markdown + syntax highlighting** — code blocks in replies are highlighted.
- **Responsive layout** — collapsible sidebar on mobile.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite, React Router 7, Tailwind CSS 4 |
| Backend | Node.js, Express 5 |
| Database | MongoDB with Mongoose |
| AI (text) | Gemini via its OpenAI-compatible endpoint |
| AI (images) | ImageKit AI image generation |
| Payments | Stripe Checkout + webhooks |
| Auth | JSON Web Tokens, bcryptjs |

---

## Project structure

```
FastGPT/
├── client/                     # React frontend (Vite)
│   ├── src/
│   │   ├── components/         # ChatBox, Message, Sidebar
│   │   ├── context/            # AppContext - auth, chats, theme, axios
│   │   ├── pages/              # Login, Credits, Community, Loading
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
| `PORT` | No | API port. Defaults to `3000`. |
| `JWT_SECRET` | Yes | Any long random string used to sign tokens. |
| `MONGODB_URI` | Yes | Connection string. The app appends `/fastgpt`. |
| `GEMINI_API_KEY` | Yes | Google AI Studio key. |
| `GEMINI_MODEL` | No | Chat model. Defaults to `gemini-3.5-flash-lite`. |
| `IMAGEKIT_PUBLIC_KEY` | Yes | From your ImageKit dashboard. |
| `IMAGEKIT_PRIVATE_KEY` | Yes | From your ImageKit dashboard. |
| `IMAGEKIT_URL_ENDPOINT` | Yes | e.g. `https://ik.imagekit.io/your_id`. |
| `STRIPE_SECRET_KEY` | For payments | Stripe secret key. |
| `STRIPE_PUBLISHABLE_KEY` | For payments | Stripe publishable key. |
| `STRIPE_WEBHOOK_SECRET` | For payments | Required so purchases actually grant credits. |
| `IMAGE_POLL_MS` | No | Image poll interval in ms. Defaults to `1500`. |
| `CLIENT_URL` | No | Fallback redirect origin if no `Origin` header. |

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

> If `STRIPE_WEBHOOK_SECRET` is unset the endpoint still accepts events but
> **skips signature verification** and logs a warning. That is convenient
> locally and unsafe in production — anyone who can reach the URL could grant
> themselves credits. Always set it before deploying.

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

All authenticated routes expect an `Authorization` header containing the JWT
(a bare token or `Bearer <token>` both work).

### Auth

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/user/register` | — | Create an account. Returns a token. |
| `POST` | `/api/user/login` | — | Log in. Returns a token. |
| `GET` | `/api/user/data` | Yes | Current user profile. |

### Chats

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/chat/create` | Yes | Create a new chat. |
| `GET` | `/api/chat/get` | Yes | List the user's chats. |
| `POST` | `/api/chat/delete` | Yes | Delete a chat by `chatId`. |

### Messages

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/message/text` | Yes | Send a prompt. Pass `stream: true` for SSE. |
| `POST` | `/api/message/image` | Yes | Start an image job. Returns a `jobId`. |
| `GET` | `/api/message/image/status/:jobId` | Yes | Poll job status. |
| `GET` | `/api/user/published-images` | — | Public community gallery. |

`POST /api/message/text` with `stream: true` returns `text/event-stream`, one
JSON payload per `data:` frame:

```
data: {"type":"delta","content":"Hel"}
data: {"type":"delta","content":"lo"}
data: {"type":"done","reply":{...},"chatName":"..."}
data: {"type":"error","message":"..."}
```

Without `stream: true` the same endpoint returns a single JSON response.

### Credits

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/credit/plan` | — | List purchasable plans. |
| `POST` | `/api/credit/purchase` | Yes | Create a Checkout session. |
| `POST` | `/api/credit/webhook` | Stripe | Fulfilment. Raw body, signature verified. |

---

## How it works

### Streaming replies

The text endpoint streams Server-Sent Events. The client reads the body with a
`ReadableStream` reader and appends each delta to the message as it arrives, so
the first characters appear in roughly a second even when the full answer takes
several. The completed reply is written to MongoDB and the credit deducted only
after the stream finishes.

### Image generation

Images are produced by an ImageKit `ik-genimg` transformation, which takes
roughly 45–60 seconds. Rather than holding the HTTP request open, the API:

1. saves the user's prompt and returns a `jobId` immediately,
2. polls ImageKit in the background until the final image is ready,
3. uploads it to the media library and appends it to the chat,
4. refunds the 2 credits automatically if anything fails.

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

**"The model is rate limited right now"** — Gemini free-tier quota is per model.
Wait, or set `GEMINI_MODEL` to a different model.

**"The model is not available on this API key"** — Google retires models
periodically. List what your key supports:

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

---

## Security notes

- `.env` files are git-ignored in both `client/` and `server/`. **Never commit
  them.** If a key is ever pushed, rotate it immediately — removing the file in
  a later commit does not remove it from history.
- Password hashes are never returned by the API; the auth middleware strips
  them at the query level.
- Login failures return one generic message for both a wrong password and an
  unknown email, so the API cannot be used to enumerate registered users.
- The Stripe webhook verifies signatures whenever `STRIPE_WEBHOOK_SECRET` is
  set, and is safe to replay.
- Chats and image jobs are scoped to their owner; one account cannot read or
  delete another's data.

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
