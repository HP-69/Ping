<p align="center">
  <img src="docs/assets/hero-banner.svg" alt="Ping — Real-Time End-to-End Encrypted Messenger" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/HP-69/Ping/actions/workflows/ci.yml"><img src="https://github.com/HP-69/Ping/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A522-3fb950?style=flat-square&logo=node.js&logoColor=white" alt="Node.js 22+">
  <img src="https://img.shields.io/badge/Express-5.3-6fd0f7?style=flat-square" alt="Express 5.3">
  <img src="https://img.shields.io/badge/Socket.IO-4.8-a08cff?style=flat-square" alt="Socket.IO 4.8">
  <img src="https://img.shields.io/badge/React-19.3-61dafb?style=flat-square&logo=react&logoColor=black" alt="React 19.3">
  <img src="https://img.shields.io/badge/MongoDB-Mongoose%209.13-47a248?style=flat-square&logo=mongodb&logoColor=white" alt="MongoDB Mongoose 9.13">
  <img src="https://img.shields.io/badge/E2EE-AES--256--GCM-c4b8ff?style=flat-square" alt="AES-256-GCM">
  <img src="https://img.shields.io/badge/Tests-30%2F30%20passing-3fb950?style=flat-square" alt="30 of 30 tests passing">
</p>

<p align="center">
  <strong><a href="#quick-start">Quick Start</a></strong> &nbsp;·&nbsp;
  <strong><a href="#system-architecture">Architecture</a></strong> &nbsp;·&nbsp;
  <strong><a href="#dynamic-workflows">Workflows</a></strong> &nbsp;·&nbsp;
  <strong><a href="#api-and-socketio-reference">API &amp; Socket.IO</a></strong> &nbsp;·&nbsp;
  <strong><a href="#wire-crypto-and-storage-formats">Crypto &amp; Wire</a></strong> &nbsp;·&nbsp;
  <strong><a href="#tests-and-ci">Tests &amp; CI</a></strong> &nbsp;·&nbsp;
  <strong><a href="docs/presentation/index.html">Interactive Presentation</a></strong>
</p>

> [!TIP]
> **Interactive Offline Presentation:** Open [`docs/presentation/index.html`](docs/presentation/index.html) directly in any browser (zero build step, zero external CDNs) to explore Ping's architecture, run live simulators, and test real SHA-256 / HMAC-SHA256 / Web Crypto `AES-256-GCM` envelopes. Keyboard controls: `←`/`→` switch slides, `Space` toggles auto-tour, `F` enters fullscreen.

| Slide | Interactive Module | What You Can Try |
| :--- | :--- | :--- |
| 1 | **Overview** | Animated KPI counters (`46` REST routes, `25` Socket.IO events, `30` tests) and live packet pipeline |
| 2 | **Architecture Explorer** | Click any of 16 real modules to spotlight connections, source path, and concurrency invariants |
| 3 | **Outbox & Receipts Simulator** | Toggle offline mode, replay duplicate `clientId` (`11000`), toggle DM `readReceipts`, step group ticks |
| 4 | **Rooms & Visibility Boundary** | Test `NFKC` normalization, `listed: !accessHash`, online-name `409` checks, and `visibleFrom()` sliders |
| 5 | **Sync & Pagination Lab** | Sweep delta count past `2000` (`reset: true`), inspect `60s` sync margin, step `before`/`until` cursors |
| 6 | **WebRTC Call State Machine** | Drive `call:start`, `call:accept`, `call:signal`, `elsewhere`, `busy`, decline, and `45s` ring timeout |
| 7 | **Sweeper & Safety Lab** | Trigger `sweep()`, test GridFS ref-counting, expired-guest skipping, and MIME inline XSS allow-list |
| 8 | **Live Crypto & HMAC Inspector** | Generate real `e2e1.` envelopes, `AAD`, 30-digit safety codes, and signed `/api/message/file/:id?sig=` URLs |

## Table of Contents

- [Overview and Features](#overview-and-features)
- [Quick Start](#quick-start)
- [Environment Configuration](#environment-configuration)
- [System Architecture](#system-architecture)
- [Dynamic Workflows](#dynamic-workflows)
- [Wire, Crypto and Storage Formats](#wire-crypto-and-storage-formats)
- [API and Socket.IO Reference](#api-and-socketio-reference)
- [Error Handling and Status Codes](#error-handling-and-status-codes)
- [Concurrency, State Management and Ordering](#concurrency-state-management-and-ordering)
- [Platform, Security and Durability Matrix](#platform-security-and-durability-matrix)
- [Repository Module Map](#repository-module-map)
- [Constants, Limits and Validation Rules](#constants-limits-and-validation-rules)
- [Database Migration](#database-migration)
- [Tests and CI](#tests-and-ci)
- [Editable Architecture Files](#editable-architecture-files)
- [Intentional Limitations](#intentional-limitations)
- [Author and License](#author-and-license)

---

## Overview and Features

Ping is a guest-first real-time messenger built as a single-process Node.js server (`Express 5.3` + `Socket.IO 4.8` + `Mongoose 9.13` + `GridFS`) paired with a `React 19.3` / `Vite 7` / `Tailwind CSS v4` client. Joining requires no account or password—pick a display name and enter or create a room.

| Capability | Details (verified in source) |
| :--- | :--- |
| **Rooms & Private Groups** | Open rooms (accessible by name or `/?room=slug`), encrypted rooms (accessible only via `#fragment` invite link, never listed), and private groups (up to `1024` members, no `roomKey`) |
| **Messaging & Outbox** | Text, reply quotes (snapshot survives deletion), emoji reactions (1 per user), edit (`15 min` window), forward, star, search, disappearing timers (`0`, `24h`, `7d`, `90d`), and durable IndexedDB outbox with UUID `clientId` |
| **Media & Voice Notes** | Photos, video, audio, documents, camera snapshots, and waveform voice messages streamed straight into MongoDB GridFS (`MAX_FILE_SIZE_MB`, default `2048 MB`; encrypted chats capped at `200 MB` client-side) |
| **Receipts & Presence** | Per-recipient `sent` (circle), `delivered` (circle check), and `read` (blue circle check) state with `3s` offline disconnect grace, typing/recording indicators (`2.5s` throttle / `5s` TTL), and privacy toggles |
| **End-to-End Encryption** | Browser-native Web Crypto `AES-256-GCM` (`e2e1.` prefix) with `AAD = "${chatId}|${sender}"`, `ECDH P-256` DMs with TOFU key pinning and 30-digit safety codes, `HKDF-SHA256` room keys, and per-file random keys |
| **1:1 WebRTC Calls** | Audio and video calls relayed over Socket.IO signalling (`call:start`, `accept`, `signal`, `end`) with `45s` ring timeout, STUN + optional TURN relay, multi-tab `elsewhere` dismissal, and call-log messages |
| **24-Hour Statuses** | Text (max `700` chars, `#RRGGBB` background), photo, or video updates visible only to non-blocked 1:1 contacts, with viewer lists and encrypted DM replies |
| **Moderation & Privacy** | Group/room admins, `onlyAdminsSend`, `onlyAdminsEdit`, `listed` room directory toggle, block/unblock (silent message & presence hiding), mute, archive, pin, and `markUnread` |
| **Offline Sync & Caching** | `localforage` IndexedDB snapshot (`50` messages/chat, debounced `1s`), reconnect delta sync (`60s` margin, `>2000` reset threshold), and gap-free cursor pagination |
| **Pingy Mascot** | Draggable, theme-aware helper bird (`client/src/components/mascot/helpTopics.js`) answering `15` keyword-scored help topics offline |

---

## Quick Start

### Prerequisites

- **Node.js `>= 22`** (uses `node --test`, `Map.groupBy`, `String.prototype.toWellFormed`)
- **pnpm `^11.1.2`** (configured via `devEngines.packageManager` in root `package.json`)
- **MongoDB** (local install, Docker via `docker-compose.yml`, or MongoDB Atlas)

### Local Development (macOS / Linux)

```bash
git clone https://github.com/HP-69/Ping.git
cd Ping
pnpm install
cp server/.env.example server/.env
cp client/.env.example client/.env
docker compose up -d   # starts mongo:latest on 127.0.0.1:27017 (skip when using Atlas)
pnpm dev               # runs server (:5001) and client (:5173) concurrently
```

### Local Development (Windows PowerShell)

```powershell
git clone https://github.com/HP-69/Ping.git
cd Ping
pnpm install
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
docker compose up -d
pnpm dev
```

Open `http://localhost:5173`, pick a name, and create a room. To test real-time delivery, open a second private window and join the same room under a different name.

### Production Build (Single Node Process)

When `client/dist` exists, `server/app.js` serves the built frontend with immutable caching on `/assets/*` and SPA fallback for `GET` requests:

```bash
pnpm install
VITE_API_URL= VITE_SOCKET_URL= pnpm build   # empty: the client talks to the server it came from
NODE_ENV=production pnpm start
```

Set `JWT_SECRET` in `server/.env` once and keep it: a new value signs everyone out and invalidates existing media links. When the client is hosted elsewhere, build it with `VITE_API_URL` and `VITE_SOCKET_URL` set to the server's URL, and list the client's URL in `CLIENT_ORIGIN`.

### Root & Workspace Scripts

| Command | Scope | Underlying Script |
| :--- | :--- | :--- |
| `pnpm dev` | Root | `concurrently` running `ping-server dev` (cyan) and `ping-client dev` (magenta) |
| `pnpm dev:server` | Server | `nodemon server.js` |
| `pnpm dev:client` | Client | `vite` |
| `pnpm build` | Client | `vite build` (outputs to `client/dist`) |
| `pnpm start` | Server | `node server.js` |
| `pnpm lint` | Server + Client | `eslint .` in each workspace |
| `pnpm test` | Server | `node --test test/*.test.js` (uses `MongoMemoryServer`, never touches `.env`) |
| `pnpm --filter ping-client lint` | Client | `eslint .` |
| `pnpm --filter ping-server db:migrate` | Server | `node scripts/migrateDb.js` |

---

## Environment Configuration

### Backend (`server/.env`)

Verified from `server/config/env.js` and `server/config/db.js`:

| Variable | Default | Notes |
| :--- | :--- | :--- |
| `PORT` | `5001` | HTTP + Socket.IO listen port |
| `NODE_ENV` | `development` | When `production`: requires your own `JWT_SECRET`, sets `trust proxy` to `1`, enforces `CLIENT_ORIGIN` |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/ping` | Atlas or local connection string, including the database name. Never logged on failure (contains credentials); retries every `5s` |
| `JWT_SECRET` | `ping_jwt_secret_dev_key` | **Required in production** (throws on startup if unset or still the `.env.example` value). Also keys media HMAC-SHA256 signatures |
| `JWT_EXPIRES_IN` | `7d` | Lifetime of guest JWTs; also drives offline guest expiry sweep via `sessionLifetimeMs()` |
| `CLIENT_ORIGIN` | `localhost:5173`, `127.0.0.1:5173`, `localhost:3000`, `localhost:5001` | Comma-separated origins (supports `*`). Always allows non-production and missing `Origin` |
| `MAX_FILE_SIZE_MB` | `2048` | Parsed and multiplied by `1024 * 1024`. Server sets `server.requestTimeout = 0` for large uploads |
| `TURN_URL` | *(empty)* | Comma-separated TURN relay URLs appended after `stun:stun.l.google.com:19302` |
| `TURN_USERNAME` | `""` | Optional TURN username |
| `TURN_CREDENTIAL` | `""` | Optional TURN credential |

`MONGO_URI` and `ALLOWED_ORIGINS`, the names used by earlier versions, still work when the new ones are not set.

### Using MongoDB Atlas

1. Create a cluster, then add a database user with read and write access.
2. Under **Network Access**, allow the IP address of the machine that runs the server.
3. Copy the driver connection string into `MONGODB_URI`, and put the database name before the `?`: `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/ping?retryWrites=true&w=majority`. Percent-encode special characters in the password.
4. Start the server. It logs `[MongoDB] Connected to ...`, and `GET /api/health` returns `200`. Indexes and the GridFS `uploads` bucket are created automatically.

### Frontend (`client/.env`, read at build time)

| Variable | Default | Notes |
| :--- | :--- | :--- |
| `VITE_API_URL` | `""` (same origin) | Backend origin for REST calls and signed media URLs |
| `VITE_SOCKET_URL` | `VITE_API_URL` or same origin | Socket.IO server origin |

---

## System Architecture

<p align="center">
  <img src="docs/assets/architecture-flow.svg" alt="Ping Layered System Architecture" width="100%" />
</p>

### Layer Breakdown

| Layer | Directory / Files | Responsibilities |
| :--- | :--- | :--- |
| **1. Presentation & UI** | `client/src/components/**` | Floating-card dark/light UI, `ChatWindow`, `Composer` (draft map + `MAX_HEIGHT = 160px`), `VoiceRecorder` (`fftSize = 1024`), `StatusViewer`, `CallOverlay`, `Pingy` mascot |
| **2. Client State & Crypto** | `client/src/state/*`, `client/src/lib/*` | `useSyncExternalStore` store, serialized `inOrder` Socket.IO event queue, IndexedDB outbox + `50` msg/chat cache, Web Crypto `AES-256-GCM` / `ECDH P-256` / `HKDF-SHA256`, WebRTC peer manager |
| **3. Edge & Security** | `server/app.js`, `server/middleware/*` | Helmet CSP, `compression`, CORS, rate limiters (`1200/min` API with `/message/file/` exempt, `60/15m` auth), DB readiness gate (`503`), Bearer JWT check, Multer→GridFS zero-RAM streaming |
| **4. Routes, Services & Realtime** | `server/routes/*`, `controllers/*`, `services/*`, `realtime/*` | 6 route groups (`46` endpoints), single write path `createMessage()`, `Socket.IO` gateway + in-memory `hub.js`, 1:1 WebRTC call relay (`calls.js`), `30s` background `sweeper.js` |
| **5. Persistence & External** | `server/config/db.js`, `models/*`, STUN/TURN | MongoDB pool (`2–20`, `autoIndex: false`), 4 Mongoose models, GridFS bucket `uploads`, Google STUN (`stun.l.google.com:19302`), optional TURN relay, direct browser-to-browser DTLS/SRTP |

### Mermaid Component Architecture

```mermaid
flowchart TB
  subgraph Client["Browser Client (React 19 + Vite 7)"]
    UI["UI Components & Pingy"]
    Store["state/store.js (External Store)"]
    Engine["state/engine.js (inOrder Queue + Flush)"]
    Crypto["lib/crypto.js & state/keys.js (Web Crypto)"]
    IDB[("IndexedDB (localforage)")]
    RTC["state/call.js (RTCPeerConnection)"]
  end

  subgraph Edge["Edge & Middleware (server/app.js)"]
    MW["Helmet CSP · CORS · gzip · Rate Limits"]
    Auth["middleware/auth.js (JWT)"]
    Multer["middleware/upload.js (Multer Stream)"]
  end

  subgraph Server["Single Node.js Process (Express 5 + Socket.IO 4.8)"]
    Routes["6 Route Groups / 5 Controllers"]
    Services["Domain Services (createMessage, rooms, chats, media)"]
    GW["realtime/gateway.js & hub.js (In-Memory Map)"]
    Calls["realtime/calls.js (45s Ring Timer)"]
    Sweeper["services/sweeper.js (30s Cleanup)"]
  end

  subgraph Data["Persistence & Media"]
    Mongo[("MongoDB: users, chats, messages, statuses")]
    GridFS[("GridFS Bucket: uploads.files & uploads.chunks")]
    Peer["Peer Browser (DTLS/SRTP via STUN/TURN)"]
  end

  UI --> Store
  UI --> Engine
  Engine --> Crypto
  Engine --> IDB
  Engine -->|HTTPS /api/* & XHR| MW
  Engine <-->|Socket.IO WS/Polling| GW
  RTC <-->|call:signal SDP/ICE| GW
  RTC <-->|Direct Media| Peer

  MW --> Auth --> Routes
  Routes --> Multer --> GridFS
  Routes --> Services
  Services --> Mongo
  Services --> GridFS
  Services --> GW
  Calls --> Services
  Sweeper --> Mongo
  Sweeper --> GridFS
  Sweeper --> GW
```

---

## Dynamic Workflows

### 1. Guest Join, Room Creation and Encrypted Access

Every `POST /api/auth/join` creates a fresh guest identity (`googleId: "guest_<uuid>"`, `email: "<uuid>@guest.ping.invalid"`). Room names are `NFKC`-normalized with leading `#` stripped and whitespace collapsed to `-`. Encrypted rooms derive both the AES key and the `access` token locally from the URL `#fragment`, which browsers never transmit to the server.

```mermaid
sequenceDiagram
  autonumber
  actor Browser
  participant Keys as client/state/keys.js
  participant Auth as POST /api/auth/join
  participant Rooms as services/rooms.js
  participant DB as MongoDB

  Browser->>Keys: roomRequest({ room, secret, create, listed })
  opt Encrypted room (#secret present)
    Keys->>Keys: Validate 43-char base64url + Web Crypto available
    Keys->>Keys: access = HKDF-SHA256(secret, "ping room access")
  end
  Keys->>Auth: { name, room, create, description, listed, access, publicKey }
  Auth->>Rooms: createOrFindRoom(body)
  Rooms->>Rooms: parseRoom() -> NFKC, strip #+, spaces -> "-"
  alt create === true
    Rooms->>DB: Chat.create({ roomKey, accessHash: sha256(access), listed: listed && !accessHash })
    Note over Rooms,DB: Duplicate roomKey (11000) returns HTTP 409
  else join existing
    Rooms->>DB: Chat.findOne({ roomKey })
    Rooms->>Rooms: Verify accessHash matches sha256(access) (403 otherwise)
  end
  Rooms->>Rooms: requireFreeName() against online participants only (409 if clash)
  Auth->>DB: User.create(guest identity)
  Auth->>Rooms: addToRoom() (atomic participants cap 1024; first user becomes admin)
  Rooms->>DB: postSystem("joined") with joinedAt = now - 1ms
  Auth-->>Browser: 201 { token (JWT), user, roomId, encrypted }
```

### 2. Idempotent Encrypted Message Send and Receipt Lifecycle

All messages—text, files, system notices, and call logs—enter MongoDB through `createMessage()` in `server/services/messages.js`. Retries with the same `clientId` converge on the unique partial index `chat_client_id`.

```mermaid
sequenceDiagram
  autonumber
  actor Sender
  participant IDB as IndexedDB Outbox
  participant Crypto as lib/crypto.js
  participant API as POST /api/message/:chatId
  participant DB as MongoDB
  participant Hub as realtime/hub.js
  actor Peer

  Sender->>IDB: Queue item with UUID clientId (status: pending)
  IDB->>Crypto: seal(key, "${chatId}|${sender}", { text, file? })
  Crypto-->>IDB: "e2e1." + base64url(12B IV || ciphertext || 16B tag)
  IDB->>API: { content, clientId, replyTo?, forwarded? }
  API->>API: requireChat(), requireSender(), requireSealed()
  API->>DB: Message.create() (unique partial chat_client_id)
  alt Duplicate retry (code 11000)
    DB-->>API: Return existing message (HTTP 200)
  else New message
    DB-->>API: Stored (HTTP 201, undeliveredTo = others, unreadBy = reachable)
    API->>DB: Update Chat.lastMessage only if lastMessageAt <= createdAt
    API->>Hub: pushMessage("message:new", participants - deletedFor)
    Hub-->>Peer: socket "message:new"
    Peer->>Peer: Decrypt inside serialized inOrder queue
    Peer->>Hub: socket "delivered" { chatId }
    Hub->>DB: $pull undeliveredTo, $set deliveredAt[uid]
    Hub-->>Sender: socket "receipt" { kind: "delivered" }
    Peer->>Hub: socket "read" { chatId } (when tab visible + focused)
    alt DM & privacy.readReceipts === false
      Hub->>DB: $pull unreadBy (no readAt or receipt emitted)
    else Normal read
      Hub->>DB: $pull unreadBy, $set readAt[uid]
      Hub-->>Sender: socket "receipt" { kind: "read" }
    end
  end
  API-->>IDB: Drop clientId from outbox & mark confirmed
```

### 3. Reconnect Catch-Up Sync and Gap-Free Pagination

```mermaid
flowchart TD
  Connect["Socket connects -> trigger sync()"] --> Calc["since = lastSync ? (lastSync - 60,000 ms) : now"]
  Calc --> Fetch["Parallel: GET /api/message/sync, /users/me, /users, /status"]
  Fetch --> Query["Server: Message.find({ updatedAt >= since }).limit(2001)"]
  Query --> Check{"changed.length > 2000?"}
  Check -- "Yes (reset: true)" --> Drop["Client drops cached message lists & reloads active chat"]
  Check -- "No (reset: false)" --> Merge["Client merge(): keep newer updatedAt; drop removed/<= visibleFrom"]
  Drop --> Done["Update lastSync = serverTime"]
  Merge --> Done
  Done --> Flush["Emit delivered{}, flushAll() pending outbox, persist() in 1s"]
  Fetch -- "Transient error (non-401)" --> Retry["Retry sync() in 4,000 ms"]
```

### 4. Signed GridFS Media Upload, Range Streaming and Ref-Counted Delete

```mermaid
sequenceDiagram
  autonumber
  actor Sender
  participant XHR as lib/api.js (XHR)
  participant MW as canUpload + Multer
  participant GFS as GridFS (uploads)
  participant API as GET /api/message/file/:id
  actor Viewer

  Sender->>Sender: If encrypted: sealFile(blob) -> random 32B key + 12B IV
  Sender->>XHR: FormData (name="encrypted" if E2EE, type, clientId, file)
  XHR->>MW: POST /api/message/:chatId/file (progress throttled >= 2%)
  MW->>MW: Verify chat membership & onlyAdminsSend BEFORE reading stream
  MW->>GFS: Pipe multipart stream directly into GridFS (zero RAM buffering)
  MW->>MW: Match MIME to message type, then re-check membership
  alt Upload interrupted, handler fails, or duplicate clientId
    MW->>GFS: releaseFile(url) cleans up orphaned upload
  else Stored
    MW-->>Sender: 201 message with HMAC-signed ?sig=<32-char base64url>
  end
  Viewer->>API: GET /api/message/file/:id?sig=... (optional Range: bytes=s-e)
  API->>API: timingSafeEqual(sig, HMAC-SHA256("file:" + id).slice(0, 32))
  API->>API: Check INLINE allow-list (blocks HTML/SVG XSS -> attachment)
  API->>GFS: openDownloadStream(id, { start, end: end + 1 })
  API-->>Viewer: 200 OK / 206 Partial Content / 416 Range Not Satisfiable
  Note over API,GFS: On res "close", stream.destroy() stops MongoDB reads immediately
```

### 5. WebRTC One-to-One Call Signalling

```mermaid
sequenceDiagram
  autonumber
  actor Caller
  participant Calls as realtime/calls.js
  actor Callee

  Caller->>Calls: call:start { chatId, kind: "audio"|"video" }
  Calls->>Calls: Check 1:1, not blocked, not busy; assign UUID & 45s ring timer
  alt Callee is already in a call
    Calls-->>Caller: call:ended { outcome: "busy" } + log call message
  else Callee has blocked caller
    Note over Calls: call.silent = true (never rings callee; expires as missed)
  else Ringing
    Calls-->>Callee: call:incoming { callId, chatId, from, kind }
    Callee->>Callee: getUserMedia() + createPeer() BEFORE signalling accept
    Callee->>Calls: call:accept { callId }
    Calls-->>Callee: Sibling tabs receive call:ended { outcome: "elsewhere" }
    Calls-->>Caller: call:accepted { callId }
    Caller<<-->>Callee: call:signal relays SDP offer/answer & queued ICE candidates
    Caller<<-->>Callee: Direct DTLS/SRTP media (STUN / optional TURN)
    Callee->>Calls: call:end { callId }
    Calls-->>Caller: call:ended { callId, outcome: "completed" }
    Calls->>Calls: createMessage({ type: "call", outcome, duration })
  end
```

### 6. Background Sweeper, Guest Expiry and Graceful Shutdown

```mermaid
flowchart LR
  subgraph Timer["startSweeper() every 30s (running guard, timer.unref())"]
    S1["Delete expired Status docs (batch 500) -> releaseFile()"]
    S2["Delete expired Message docs (batch 500) -> releaseFile() -> emit message:removed"]
    S3["Find offline guest_* users past JWT_EXPIRES_IN (limit 100)"]
    S4["removeFromGroup() -> promote heir admin if needed -> deleteIfEmpty()"]
    S5["Delete empty rooms created > 1 hour ago"]
    S1 --> S2 --> S3 --> S4 --> S5
  end

  subgraph Shutdown["SIGINT / SIGTERM Handler (server.js)"]
    D1["Set stopping = true; arm 10s force-exit timer (.unref())"]
    D2["stopSweeper()"]
    D3["await io.close()"]
    D4["await disconnectDB() -> process.exit(0)"]
    D1 --> D2 --> D3 --> D4
  end
```

---

## Wire, Crypto and Storage Formats

<p align="center">
  <img src="docs/assets/wire-and-schema-layout.svg" alt="Wire, Cryptography and Receipt Layout" width="100%" />
</p>

### Encryption Coverage by Chat Type

| Chat Type | Key Agreement | Server Can Read Content? | Server Metadata Still Visible |
| :--- | :--- | :--- | :--- |
| **Encrypted Room** | Random 32-byte secret in URL `#fragment` → `HKDF-SHA256` (`"ping room messages"` / `"ping room access"`) | No (`requireSealed()` enforces `e2e1.`) | Room name/description, participants, timestamps, file type & byte length, reactions |
| **One-to-One DM** | `ECDH P-256` (set-once 87-char public key, TOFU-pinned in `localStorage["keys"].pins`) → `HKDF-SHA256` (`"ping direct messages"`) | No (once both peers have keys) | Participants, timestamps, file type & size, reactions, read receipts |
| **Open Room / Private Group / Status** | None | Yes | Full plaintext and signed media links |

### MongoDB Collections and Indexes

`server/config/db.js` runs with `autoIndex: false`. On connect, it explicitly drops two obsolete legacy indexes (`chatId_1_clientId_1` and `file.expiresAt_1`) before calling `model.createIndexes()` on all four models:

| Collection | Key Fields | Indexes |
| :--- | :--- | :--- |
| `users` | `googleId` (req, unique), `email` (req, unique, lower), `userName` (unique sparse, 3–30), `displayName` (max 50), `bio` (max 160), `publicKey` (87-char base64url, set once), `expiredAt`, `blocked[]`, `privacy.{lastSeen, readReceipts}` | `displayName: 1, userName: 1` · `isActive: 1, lastSeen: -1` |
| `chats` | `participants[]`, `directKey`, `roomKey`, `accessHash`, `listed`, `isGroup`, `name` (max 100), `description` (max 2048), `admins[]`, `onlyAdminsSend`, `onlyAdminsEdit`, `disappearing` (sec), `lastMessage`, `lastMessageAt`, `state` (`Mixed`, `minimize: false`) | `participants: 1, updatedAt: -1` · unique partial `directKey` · unique partial `roomKey` · partial `listed: 1, lastMessageAt: -1` |
| `messages` | `chatId`, `sender`, `type` (`text\|image\|video\|audio\|document\|system\|call`), `content` (max 262144), `file`, `clientId`, `replyTo`, `forwarded`, `editedAt`, `expiresAt`, `reactions[]`, `starredBy[]`, `recipients[]`, `undeliveredTo[]`, `unreadBy[]`, `deliveredAt` Map, `readAt` Map, `deleted`, `deletedFor[]`, `system`, `call` | `chatId: 1, createdAt: -1, _id: -1` · `chatId: 1, updatedAt: 1` · unique partial **`chat_client_id`** (`chatId, clientId`) · `unreadBy: 1, chatId: 1` · `undeliveredTo: 1` · `starredBy: 1, createdAt: -1` · sparse `expiresAt: 1` · sparse `file.url: 1` |
| `statuses` | `user`, `type` (`text\|image\|video`), `content` (max 700), `background` (default `#075E54`), `file`, `viewers[{user, at}]`, `expiresAt` (`+24h`) | `expiresAt: 1` · `user: 1, createdAt: 1` |
| `uploads.files` / `uploads.chunks` | GridFS bucket `uploads`, `contentType`, `metadata.{mime, uploadedBy}` | Default GridFS indexes |

---

## API and Socket.IO Reference

Total: **46 REST endpoints** (`4` public, `1` HMAC-signed, `41` Bearer JWT) and **25 Socket.IO events** (`7` client→server, `18` server→client).

### Public, Auth and Room Directory (4)

| Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Returns `200 { status: "ok", dbConnected: true }` or `503` while starting |
| `GET` | `/api/config` | Public | Returns `{ maxFileSize, iceServers }` |
| `POST` | `/api/auth/join` | Public (60/15m) | Create guest user and join or create a room; returns `201 { token, user, roomId, encrypted }` |
| `GET` | `/api/rooms` | Public | Top `50` listed non-empty rooms sorted by online count (queried from top `200` by `lastMessageAt`) |

### Chats (`/api/chats`, 13 — all Bearer JWT)

| Method | Path | Purpose |
| :--- | :--- | :--- |
| `GET` | `/` | List viewer's non-hidden chats with unread aggregation |
| `POST` | `/` | Open or create 1:1 DM (or self-chat) via `directKey` |
| `POST` | `/group` | Create private group (no `roomKey`, max `1024` members) |
| `POST` | `/join` | Join existing room or create with `create: true` |
| `GET` | `/:chatId` | Fetch single chat view for viewer |
| `PATCH` | `/:chatId` | Update `disappearing`, `name` (groups only; rooms keep name), `description`, `listed` (open rooms), `onlyAdminsSend`, `onlyAdminsEdit` |
| `DELETE` | `/:chatId` | Hide/clear 1:1 chat for viewer only (groups must be left) |
| `PUT` | `/:chatId/avatar` | Upload group avatar (`avatar` field, max `10 MB`, jpeg/png/webp/gif) |
| `PUT` | `/:chatId/state` | Update per-member `archived`, `pinned`, `mutedUntil`, `markedUnread` |
| `POST` | `/:chatId/clear` | Advance `clearedAt` and pull `unreadBy`/`starredBy` for viewer |
| `POST` | `/:chatId/members` | Admin adds known users (sets `joinedAt = now - 1ms`) |
| `DELETE` | `/:chatId/members/:userId` | Leave group (self) or remove member (admin); deletes empty room |
| `PUT` | `/:chatId/admins/:userId` | Promote/demote admin (refuses removing last admin) |

### Messages (`/api/message`, 15)

| Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/file/:id` | HMAC `sig` | Stream GridFS bytes with `Range` (`206`/`416`), `?download=1`, sandbox CSP (rate-limit exempt) |
| `GET` | `/sync` | JWT | Catch-up deltas since `?since=<ISO>` (`LIMIT = 2000`, returns `reset` flag) |
| `GET` | `/search` | JWT | Global regex search across plaintext messages/filenames (max `100`, skips `e2e1.`) |
| `GET` | `/starred` | JWT | Starred visible messages (max `200`) |
| `POST` | `/forward` | JWT | Copy unencrypted messages across chats (max `100` msgs, `50` chats; rejects `e2e1.`) |
| `GET` | `/:chatId` | JWT | Cursor pagination (`limit` `1..100`, default `50`; `?before=id`; `?until=id`) |
| `POST` | `/:chatId` | JWT | Send text message (idempotent via `clientId`) |
| `POST` | `/:chatId/file` | JWT | Upload attachment via `canUpload` + Multer→GridFS stream |
| `PUT` | `/:chatId/read` | JWT | Mark chat as read and emit `chat:read` |
| `GET` | `/:chatId/search` | JWT | In-chat regex search (max `100`, skips `e2e1.`) |
| `GET` | `/:chatId/media` | JWT | Fetch `kind=media\|docs\|links` (max `200`) |
| `PATCH` | `/:chatId/:messageId` | JWT | Edit own message within `15 min` (forbids downgrading `e2e1.` to plaintext) |
| `DELETE` | `/:chatId/:messageId` | JWT | `?scope=me` hides for viewer; default deletes for everyone (sender or group admin) + `releaseFile()` |
| `PUT` | `/:chatId/:messageId/reaction` | JWT | Set/replace/clear 1 emoji reaction per user (validated via Unicode Pictographic regex) |
| `PUT` | `/:chatId/:messageId/star` | JWT | Toggle star for viewer only |

### Statuses (`/api/status`, 5 — all Bearer JWT)

| Method | Path | Purpose |
| :--- | :--- | :--- |
| `GET` | `/` | Active (`expiresAt > now`) statuses from self and non-blocked 1:1 contacts |
| `POST` | `/` | Post text (max `700`, `#RRGGBB`) or image/video status |
| `PUT` | `/:id/view` | Record view once and emit `status:viewed` / `status:seen` |
| `POST` | `/:id/reply` | Reply to another user's status as a message in the 1:1 chat |
| `DELETE` | `/:id` | Delete own status, `releaseFile()`, emit `status:deleted` |

### Users (`/api/users`, 9 — all Bearer JWT)

| Method | Path | Purpose |
| :--- | :--- | :--- |
| `GET` | `/` | List known users (self, current/past chat members, blocked users) |
| `GET` | `/search` | Search known users by `userName` or `displayName` (max `20`) |
| `GET` | `/me` | Fetch own private user view (includes `email`, `blocked`, `privacy`) |
| `PUT` | `/profile` | Update `userName` (`^[a-z0-9._]{3,30}$`), `displayName` (50), `bio` (160) |
| `PUT` | `/avatar` | Upload avatar (`avatar` field, max `10 MB`, jpeg/png/webp/gif) |
| `DELETE` | `/avatar` | Clear avatar and `releaseFile()` |
| `PUT` | `/key` | Set `publicKey` **once** (returns `409` if already set) |
| `PUT` | `/privacy` | Update `lastSeen` (`everyone\|nobody`) and `readReceipts` (`boolean`) |
| `PUT` | `/:userId/block` | Block or unblock user (cannot block self) |

### Socket.IO Events (25 Total)

Handshake authenticates via `socket.handshake.auth.token` (`verifyToken` + `User.exists`). Transport config: `pingInterval: 10000`, `pingTimeout: 8000`, `maxHttpBufferSize: 1e6`.

| Direction | Event | Payload / Notes |
| :--- | :--- | :--- |
| **Client → Server (7)** | `typing` | `{ chatId, state: "typing" \| "recording" \| null }` (volatile emit, throttled `2.5s`) |
| | `delivered` | `{ chatId? }` — marks pending messages delivered (all chats if omitted) |
| | `read` | `{ chatId }` — marks chat read, clears `markedUnread`, emits `chat:read` |
| | `call:start` | `{ chatId, kind: "audio" \| "video" }` → ack `{ ok, callId }` |
| | `call:accept` | `{ callId }` → dismisses sibling tabs (`elsewhere`), notifies caller |
| | `call:signal` | `{ callId, data }` — relays SDP offer/answer & ICE candidates to peer socket |
| | `call:end` | `{ callId }` — ends call (`completed` / `declined` / `missed`) and logs call message |
| **Server → Client (18)** | `message:new` | Serialized message (encrypted if E2EE; `clientId` only to sender) |
| | `message:update` | Edited, reacted, starred, or deleted-for-everyone message |
| | `message:removed` | `{ chatId, ids[] }` — deleted-for-me or sweeper expiry |
| | `receipt` | `{ chatId, userId, kind: "delivered" \| "read", at }` |
| | `typing` | `{ chatId, userId, state }` (auto-clears after `5s` client-side) |
| | `chat:upsert` | Per-member serialized chat view |
| | `chat:removed` | `{ chatId }` — left/removed from group or deleted 1:1 chat |
| | `chat:read` | `{ chatId, unreadCount }` |
| | `user:update` | Public user view (presence masked per audience if blocked or `lastSeen: "nobody"`) |
| | `me:update` | Private user view for self |
| | `status:new` | Newly created status |
| | `status:deleted` | `{ statusId }` |
| | `status:viewed` | `{ statusId, viewer: { user, at } }` (owner only) |
| | `status:seen` | `{ statusId }` (viewer sync across tabs) |
| | `call:incoming` | `{ callId, chatId, from, kind }` (also replayed on reconnect while ringing) |
| | `call:accepted` | `{ callId }` (caller's originating socket only) |
| | `call:signal` | `{ callId, data }` |
| | `call:ended` | `{ callId, outcome: "completed" \| "declined" \| "missed" \| "busy" \| "elsewhere" }` |

---

## Error Handling and Status Codes

All HTTP errors pass through `errorHandler` in `server/utils/http.js`. Server errors (`>= 500`) log to stderr and return a generic `"Something went wrong"` message.

| HTTP Status | Trigger |
| :--- | :--- |
| `200 OK` | Reads, updates, and duplicate `clientId` idempotent retries (`created: false`) |
| `201 Created` | New guest join, group, message, forward batch, status, status reply |
| `206 Partial Content` | Valid HTTP `Range` request on `/api/message/file/:id` |
| `400 Bad Request` | Invalid ObjectId, text over limit, missing file, malformed or interrupted upload, file whose MIME type does not match its message type, bad room name/access token, plaintext in encrypted room, edit past `15 min`, Mongoose `ValidationError`/`CastError` |
| `401 Unauthorized` | Missing/invalid/expired Bearer JWT or deleted account (client auto-signs out on `401`) |
| `403 Forbidden` | Non-member access, non-admin group action, invalid HMAC file signature, missing/wrong encrypted room invite, blocked sender |
| `404 Not Found` | Missing route, chat, message, status, user outside `knownIds`, room not found, file not found |
| `409 Conflict` | Room already exists (`create: true`), online display-name clash, `publicKey` already set, already in a call, call answered on another device |
| `413 Payload Too Large` | Multer `LIMIT_FILE_SIZE` exceeded (`MAX_FILE_SIZE_MB`) |
| `416 Range Not Satisfiable` | Invalid byte range on `/api/message/file/:id` |
| `429 Too Many Requests` | Rate limit hit (`1200/min` on `/api`, `60/15m` on `/api/auth`) |
| `503 Service Unavailable` | MongoDB not yet connected (`/api/health` and DB readiness gate) |

Socket.IO errors are returned through the acknowledgement callback `{ ok: false, error }` via the `handle()` wrapper in `server/realtime/gateway.js` so malformed payloads never crash the process.

---

## Concurrency, State Management and Ordering

- **Idempotent Message Writes:** Every outgoing message gets `crypto.randomUUID()` on the client. Concurrent retries race against the unique partial index `chat_client_id`; losers catch MongoDB error `11000` and return the winning document.
- **Monotonic Chat Previews:** `Chat.lastMessage` / `lastMessageAt` only update when `{ $or: [{ lastMessageAt: null }, { lastMessageAt: { $lte: message.createdAt } }] }`, preventing out-of-order concurrent sends from rewinding the preview.
- **Concurrent DM & Room Creation:** `directKey` (`[a, b].sort().join(":")`) and `roomKey` both use unique partial indexes so simultaneous creates converge cleanly (`11000` retries read for DMs, returns `409` for rooms).
- **Atomic Room Cap & Admin Bootstrapping:** `addToRoom()` checks `participants.${MAX_GROUP_SIZE - 1}: { $exists: false }` atomically, and only sets `admins: [userId]` when `"admins.0": { $exists: false }`.
- **Serialized Client Decryption Queue:** `inOrder()` in `client/src/state/engine.js` chains `message:new`, `message:update`, `message:removed`, `receipt`, `chat:upsert`, `chat:removed`, and `chat:read` on a promise queue so an async Web Crypto decryption never lets a receipt overtake its message.
- **Per-Chat Outbox Flushing:** `flush(chatId)` uses a `flushing` `Set` to guarantee strict sequential delivery per chat. Transient failures (`!status`, `>=500`, `401`, `408`, `429`) retry after `5s`; permanent `4xx` errors mark the item `failed` for manual retry/cancel.
- **Session Epoch Guard:** A monotonically incrementing `session` counter in `engine.js` discards stale HTTP/socket promises after sign-out or room switch.
- **Sweeper Non-Overlap Guard:** `startSweeper()` guards its `30s` interval with a `running` boolean so slow DB sweeps never stack.
- **Presence Anti-Flicker:** Disconnecting a socket waits `OFFLINE_GRACE_MS = 3000` before flipping `isActive` offline; `addSocket`/`removeSocket` count multi-tab sockets per user ID.

---

## Platform, Security and Durability Matrix

| Aspect | Behavior |
| :--- | :--- |
| **Browser Crypto Requirement** | Web Crypto (`crypto.subtle`) requires `HTTPS` or `localhost`. On plain HTTP, Ping degrades gracefully: DMs fall back to unencrypted and encrypted rooms are refused with a clear error |
| **Media Upload XSS Defense** | Only `image/(jpeg\|png\|gif\|webp\|avif\|bmp)`, `video/*`, `audio/*`, and `application/pdf` serve inline. HTML, SVG, and all other types force `Content-Type: application/octet-stream`, `Content-Disposition: attachment`, and `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox` |
| **Header & Caching Hygiene** | `no-transform` keeps `compression` from corrupting HTTP `206` byte ranges; `filename*=UTF-8''` preserves Unicode filenames (`toWellFormed()`) |
| **Search Isolation** | Server-side regex search escapes metacharacters (`escapeRegex`) and excludes `e2e1.` ciphertext (`NOT_SEALED`) so short queries cannot leak ciphertext matches; clients search encrypted chats locally (`HISTORY_PAGES = 20`, up to `2000` msgs) |
| **Zero-RAM Media Uploads** | `gridFsStorage` pipes multipart file streams straight into GridFS; `releaseFile()` checks both `Message` and `Status` before deleting bytes so forwarded copies stay alive |
| **Leave Ping Hygiene** | Choosing **Leave Ping** calls `leaveAllRooms()`, wipes `localStorage` (`keys`), revokes blob URLs, and calls `db.clear()` on IndexedDB |
| **Failure Recovery** | MongoDB retries connection every `5s`; client `loadConfig()` retries every `5s`; `sync()` retries every `4s`; Socket.IO reconnect backoff is `500ms`–`5000ms` |

---

## Repository Module Map

```text
Ping/
├── .github/workflows/ci.yml        # GitHub Actions: Node 22 tests, lint, build
├── docker-compose.yml              # Local MongoDB container (ping_mongodb :27017)
├── docs/
│   ├── assets/                     # Animated dark-theme SVGs (zero <script>)
│   │   ├── hero-banner.svg
│   │   ├── architecture-flow.svg
│   │   └── wire-and-schema-layout.svg
│   ├── architecture/               # Editable Eraser.io DSL + guide
│   │   ├── ping-architecture.eraser
│   │   ├── ping-workflows.eraser
│   │   └── README.md
│   └── presentation/
│       └── index.html              # Offline 8-slide interactive presentation
├── server/                         # Express 5 + Socket.IO 4.8 + Mongoose 9.13
│   ├── server.js                   # HTTP bootstrap (requestTimeout=0), graceful shutdown
│   ├── app.js                      # Helmet CSP, CORS, rate limits, routes, SPA dist/
│   ├── config/{env,db}.js          # Env parsing, STUN/TURN, pool 2-20, index prep
│   ├── middleware/{auth,upload}.js # JWT helpers, Multer GridFS streaming
│   ├── models/{User,Chat,Message,Status}.js
│   ├── routes/*Route.js            # 6 route modules (46 REST endpoints)
│   ├── controllers/*Controller.js  # 5 request controllers
│   ├── services/                   # chats, media, members, messages, rooms, sweeper, users
│   ├── realtime/{gateway,hub,calls}.js
│   ├── utils/{http,sealed}.js      # HttpError, validation, e2e1. enforcement
│   ├── scripts/migrateDb.js        # Read-only source -> empty target DB copier
│   └── test/{api,env,migrateDb}.test.js + helpers.js
└── client/                         # React 19.3 + Vite 7 + Tailwind CSS v4
    ├── public/{pingy.svg,default-avatar.jpeg}
    └── src/
        ├── App.jsx, main.jsx, index.css
        ├── lib/                    # api, crypto, emoji, files, format, media, rooms, utils
        ├── state/                  # store, engine, keys, call, notify, preferences
        └── components/             # auth, call, chat, common, mascot, panels, rooms, status, ui
```

---

## Constants, Limits and Validation Rules

| Constant / Rule | Exact Value | Source |
| :--- | :--- | :--- |
| Max group / room size | `1024` members | `server/services/chats.js` |
| Edit window | `15 * 60 * 1000` ms (`15 min`) | `server/controllers/messageController.js` |
| Disappearing options | `[0, 86400, 604800, 7776000]` sec (`Off`, `24h`, `7d`, `90d`) | `server/controllers/chatController.js` |
| Status TTL & text length | `24 * 60 * 60 * 1000` ms (`24h`), max `700` chars | `server/models/Status.js` |
| Message text max (plain / sealed) | `65,536` chars / `262,144` chars (`e2e1.`) | `server/utils/sealed.js` |
| Forward batch limit | `100` messages × `50` target chats | `server/controllers/messageController.js` |
| Page size (`getMessages`) | default `50`, clamped `1..100` | `server/controllers/messageController.js` |
| Sync delta limit & margin | `LIMIT = 2000` (`reset` if `> 2000`), `SYNC_MARGIN_MS = 60_000` ms | `messageController.js`, `engine.js` |
| Encrypted client file cap | `200 * 1024 * 1024` bytes (`200 MB`) | `client/src/components/chat/ChatWindow.jsx` |
| Avatar upload cap | `min(maxFileSize, 10 MB)`, jpeg/png/webp/gif, cropped `640×640` | `middleware/upload.js`, `lib/media.js` |
| Voice waveform samples | max `64` floats clamped `0..1` (`analyser.fftSize = 1024`) | `messageController.js`, `VoiceRecorder.jsx` |
| Name / username / bio / room | Display `50`, username `3–30` (`[a-z0-9._]`), bio `160`, room `40` (desc `200` / group `2048`) | `User.js`, `Chat.js`, `rooms.js` |
| `clientId` max length | `64` chars | `server/controllers/messageController.js` |
| Room secret / access token | `43` chars base64url (32 bytes) | `client/src/lib/crypto.js`, `rooms.js` |
| ECDH public key length | `87` chars base64url (uncompressed P-256 point) | `server/services/users.js` |
| Media signature length | `32` chars base64url (`HMAC-SHA256`) | `server/services/media.js` |
| Call ring timeout | `45_000` ms (`45s`) | `server/realtime/calls.js` |
| Sweeper interval & batch | `30_000` ms (`30s`), `500` docs/batch, `100` guests/rooms | `services/sweeper.js`, `members.js` |
| Unused empty room grace | `60 * 60 * 1000` ms (`1 hour`) | `server/services/members.js` |
| Offline socket grace | `3000` ms (`3s`) | `server/realtime/gateway.js` |
| Socket.IO heartbeat & buffer | `pingInterval: 10000`, `pingTimeout: 8000`, `maxHttpBufferSize: 1e6` | `server/realtime/gateway.js` |
| Rate limits | `1200 / 1 min` (`/api`, files exempt), `60 / 15 min` (`/api/auth`) | `server/app.js` |
| MongoDB pool & timeouts | `maxPoolSize: 20`, `minPoolSize: 2`, `socketTimeoutMS: 45000`, `serverSelectionTimeoutMS: 5000`, `heartbeatFrequencyMS: 10000` | `server/config/db.js` |
| Graceful shutdown timeout | `10,000` ms (`10s`) force exit | `server/server.js` |
| Client cache & typing timers | `50` msgs/chat, `1s` persist debounce, `5s` typing TTL, `2.5s` typing throttle | `client/src/state/engine.js` |
| DB migration batching | `8 MB` or `500` docs (`promoteValues: false`) | `server/scripts/migrateDb.js` |

---

## Database Migration

`server/scripts/migrateDb.js` copies every non-system collection—including GridFS `uploads.files` and `uploads.chunks`—from a read-only source URI into an empty target URI while preserving exact BSON types (`promoteValues: false`). Indexes are rebuilt automatically when the server starts.

```bash
cd server
SOURCE_URI="<old-uri>/<old-db>" TARGET_URI="<new-uri>/ping" pnpm db:migrate
```

Both URIs must explicitly include a database name other than `test`, and migration aborts if any target collection already contains data.

---

## Tests and CI

Run the full backend integration suite against an isolated `MongoMemoryServer`:

```bash
pnpm test
```

Latest verified result: **30 / 30 passing** (`~2.1s`):

- **`server/test/api.test.js` (27 tests):** auth & socket rejection, concurrent DM dedup, live delivery & receipts, `clientId` retry idempotency, outsider access checks, reply/react/edit/star/search/delete, signed Range file streaming & forwarded ref-count deletion, HTML/SVG XSS & `413` refusal, malformed upload cleanup, group roles/history/receipts/admin inheritance, clearing/deleting/sync, gap-free paging & `until` jump, room normalization & empty-room deletion, bad join & online-name `409`, concurrent room join rush, private group isolation, stranger invisibility, encrypted room enforcement & ciphertext search exclusion, set-once public key, listed room directory, expired guest sweep, live new-user broadcast without email, blocking & presence masking, read-receipts privacy toggle, status visibility/views/replies, disappearing message sweep, and WebRTC call ring/accept/signal/log/decline.
- **`server/test/env.test.js` (2 tests):** current and earlier variable names, and refusal of a missing or published `JWT_SECRET` in production.
- **`server/test/migrateDb.test.js` (1 test):** copies BSON documents (verifying `Long` type preservation) and `700 KB` GridFS files (`3` chunks), and refuses a non-empty target.

**CI Workflow** (`.github/workflows/ci.yml`): runs on `push` and `pull_request` to `main` using `ubuntu-latest` and Node.js `22` — installs backend deps (`npm install`), runs `npm run lint` and `npm test`, installs frontend deps, runs `npm run lint`, and runs `npm run build` with `VITE_API_URL` and `VITE_SOCKET_URL` set to `http://localhost:5001`.

---

## Editable Architecture Files

- [`docs/architecture/ping-architecture.eraser`](docs/architecture/ping-architecture.eraser) — full 4-layer Eraser.io Architecture DSL
- [`docs/architecture/ping-workflows.eraser`](docs/architecture/ping-workflows.eraser) — sequence flows in Eraser.io DSL
- [`docs/architecture/README.md`](docs/architecture/README.md) — import guide and visual index
- [`docs/presentation/index.html`](docs/presentation/index.html) — offline interactive 8-slide presentation

---

## Intentional Limitations

- **Single server process:** Online presence (`realtime/hub.js`) and active call state (`realtime/calls.js`) live in memory. Horizontal scaling would require a shared Socket.IO adapter and external state store.
- **Unrecoverable guest identities:** Joining creates an ephemeral browser session tied to `localStorage`. Leaving Ping or letting `JWT_EXPIRES_IN` expire permanently forfeits that identity.
- **No key rotation or forward secrecy:** Room secrets and ECDH keys never rotate. Someone removed from an encrypted room who saved the `#fragment` link can rejoin, and a leaked key decrypts older messages.
- **Metadata & server trust:** The server still observes participants, timestamps, message counts, file types, ciphertext sizes, reactions, and room names/descriptions, and serves the web client bundle itself.
- **Signed file links are bearer URLs:** Anyone given a signed link to a file in an unencrypted room can fetch it while the file exists.
- **No group calls & no third-party security audit:** Calls are strictly 1:1. Do not rely on Ping's encryption for high-stakes or regulated communications.

---

## Author and License

Created by **Hard Patel** ([@HP-69](https://github.com/HP-69)) · Licensed under **ISC**.
