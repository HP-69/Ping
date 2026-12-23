<p align="center"><img src="client/public/pingy.svg" width="96" alt="Pingy, the Ping mascot"></p>

<h1 align="center">Ping</h1>

<p align="center">Real-time chat: pick a name, join a room, start talking. No sign-up.</p>

<p align="center"><a href="https://github.com/HP-69/Ping/actions/workflows/ci.yml"><img src="https://github.com/HP-69/Ping/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a></p>

## What you can do

| | |
| :--- | :--- |
| **Join a room** | Type a name and a room, open an invite link, or pick one from the room list |
| **Create a room** | Open to anyone who knows its name, or end-to-end encrypted and by invite link only |
| **Message** | Reply, react, edit, forward, star, search, and send messages that disappear |
| **Share** | Photos, video, audio, documents, camera shots and voice messages |
| **Call** | One-to-one voice and video over WebRTC |
| **Go private** | End-to-end encrypted one-to-one chats, and groups only you can add people to |
| **Run a room** | Admins, permissions, and per-person delivery and read receipts |
| **Post a status** | Text, photo or video that vanishes after 24 hours |
| **Stay in control** | Block, mute, archive, pin, privacy settings, light and dark themes |
| **Ask Pingy** | A draggable helper bird that answers questions about the app |

Messages written offline wait on your device and send when you reconnect.

## Run it locally

You need Node.js 22 or newer, [pnpm](https://pnpm.io) and MongoDB.

```bash
git clone https://github.com/HP-69/Ping.git
cd Ping
pnpm install
cp server/.env.example server/.env
cp client/.env.example client/.env
```

In `server/.env`, set:

```env
MONGO_URI=mongodb://127.0.0.1:27017/ping
```

If MongoDB isn't already running, start it with `docker compose up -d`. Then:

```bash
pnpm dev
```

Open <http://localhost:5173> pick a name and create a room. To try a conversation, join the same room under a second name in a private window.

## Names and rooms

- **You are a guest.** Joining creates an identity that lives in that browser until you choose **Leave Ping** or the session ends (`JWT_EXPIRES_IN`). It can't be recovered or moved to another device.
- **Names aren't verified.** Ping only refuses a name that someone online in the room is already using.
- **Open rooms are open.** Anyone who knows the name or has the link (`/?room=lobby`) can join. They only appear in the public room list if an admin turns that on.
- **Encrypted rooms need the link.** Knowing the name is not enough.
- **Empty rooms are deleted**, with their messages and files, when the last person leaves. Guests whose session ended are removed from their rooms.
- **You see messages from the moment you join**, not the ones before.
- **The first person in a room is its admin.** An admin can remove someone, but that person can come back.

## Settings

**`server/.env`**

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/ping` | Local or Atlas connection string |
| `JWT_SECRET` | development only | Signs sessions and media links. Required in production: `openssl rand -base64 32` |
| `JWT_EXPIRES_IN` | `7d` | How long a guest identity lasts |
| `NODE_ENV` | `development` | Set to `production` when live |
| `PORT` | `5001` | API and socket port |
| `ALLOWED_ORIGINS` | localhost | Comma-separated sites allowed to connect |
| `MAX_FILE_SIZE_MB` | `2048` | Largest upload. Files are stored in MongoDB, so mind your storage plan |
| `TURN_URL`, `TURN_USERNAME`, `TURN_CREDENTIAL` | empty | Relay for calls between strict networks |

**`client/.env`** (read at build time)

| Variable | Purpose |
| :--- | :--- |
| `VITE_API_URL`, `VITE_SOCKET_URL` | Server address. Leave empty when the server also serves the client |

## Put it online

The server also serves the built client, so one Node process is enough:

```bash
pnpm install
pnpm build
NODE_ENV=production pnpm start
```

- Set `MONGO_URI`, `JWT_SECRET` and `ALLOWED_ORIGINS` on the host.
- Use HTTPS. Browsers block the microphone, camera and calls without it.
- Run a single server process: presence and calls are kept in memory.

## Moving a database

This copies every collection and uploaded file into a new, empty database. The source is only read.

```bash
cd server
SOURCE_URI="<old connection string>/<old database>" TARGET_URI="<new connection string>/ping" pnpm db:migrate
```

## How it works

```mermaid
graph LR
    UI[React UI] --> Store[Local store and outbox]
    Store -->|REST| API[Express]
    API --> DB[(MongoDB and GridFS)]
    API -->|events| Socket[Socket.IO]
    Socket --> Store
    Store <-->|WebRTC| Peer[Other browser]
```

Each message gets an ID on the device that wrote it, so a retry never creates a duplicate. After a reconnect, the client asks the server for everything it missed.

| Path | Contents |
| :--- | :--- |
| `client/src/state` | Store, sync, encryption keys, calls, notifications |
| `client/src/lib/crypto.js` | The encryption itself |
| `client/src/components` | Screens, chat view, Pingy |
| `server/services` | Messages, chats, rooms, media, expiry |
| `server/realtime` | Sockets, presence, call signalling |
| `server/controllers`, `server/routes` | REST API |

## Encryption and privacy

| Chat | Who can read it |
| :--- | :--- |
| Encrypted room | People with the invite link |
| One-to-one chat | The two of you |
| Open room, private group, status | Members, and whoever runs the server |

Encryption happens in the browser with Web Crypto (AES-256-GCM), so it needs HTTPS or localhost. A lock next to a chat's name shows that it is on.

- **Encrypted rooms** use a random secret that sits after the `#` in the invite link. Browsers never send that part to the server. The server only stores a hash of a token derived from it, to check that people joining have the link.
- **One-to-one chats** use a key agreed between both browsers (ECDH P-256). Compare the safety code in the contact info to be sure nobody swapped the keys. Ping refuses to send if someone's key ever changes.
- **Files** each get their own key, which travels inside the encrypted message. Encrypted chats take files up to 200 MB.

What encryption does **not** cover:

- The server still sees who talks to whom, when, how much, what kind of file it is, reactions, and the names and descriptions of rooms.
- Keys never rotate. Someone removed from an encrypted room who kept the link can come back, and a leaked key opens older messages too.
- The server delivers the app itself, so you have to trust it to send honest code.
- This has not been audited. Don't rely on it where lives or livelihoods are at stake.

Links to files in open rooms are signed, but anyone given such a link can open it. You can only see and contact people you share a room or chat with.

## Tests

```bash
pnpm test
```

These run against a temporary in-memory MongoDB, never the one in `server/.env`.

## Author

Hard Patel ([@HP-69](https://github.com/HP-69))
