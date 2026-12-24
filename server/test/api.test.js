import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import mongoose from "mongoose";
import { io as connect } from "socket.io-client";
import { client, startServer } from "./helpers.js";

let server;
let anon;
const people = {};
const sockets = [];

const rooms = new Set();
const login = async (name, room = "lobby", extra = {}) => {
  const create = !rooms.has(room);
  rooms.add(room);
  const { body } = await anon("POST", "/api/auth/join", { name, room, create, ...extra });
  assert.ok(body.token, body.msg);
  const socket = connect(server.url, { auth: { token: body.token }, transports: ["websocket"] });
  sockets.push(socket);
  await new Promise((resolve, reject) => {
    socket.on("connect", resolve);
    socket.on("connect_error", reject);
  });
  return {
    id: body.user._id,
    token: body.token,
    roomId: body.roomId,
    api: client(server.url, body.token),
    socket,
    emit: (event, payload) => socket.timeout(3000).emitWithAck(event, payload),
    next: (event, match = () => true) =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`No ${event} received`)), 3000);
        const listener = (payload) => {
          if (!match(payload)) return;
          clearTimeout(timer);
          socket.off(event, listener);
          resolve(payload);
        };
        socket.on(event, listener);
      }),
  };
};

const direct = async (a, b) => (await a.api("POST", "/api/chats", { userId: b.id })).body;
const say = (who, chat, content, extra = {}) =>
  who.api("POST", `/api/message/${chat._id}`, { content, ...extra });
const history = async (who, chat) => (await who.api("GET", `/api/message/${chat._id}`)).body.messages;
const fileForm = (bytes, name, mime, fields) => {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  form.append("file", new Blob([bytes], { type: mime }), name);
  return form;
};

before(async () => {
  server = await startServer();
  anon = client(server.url);
  for (const name of ["Ana", "Ben", "Cy", "Dee"]) people[name] = await login(name);
});
after(async () => {
  sockets.forEach((s) => s.disconnect());
  await server?.stop();
});

test("requests and sockets without a valid token are rejected", async () => {
  assert.equal((await anon("GET", "/api/chats")).status, 401);
  const bad = connect(server.url, { auth: { token: "nope" }, reconnection: false });
  const err = await new Promise((resolve) => bad.on("connect_error", resolve));
  assert.equal(err.message, "unauthorized");
});

test("opening the same chat concurrently creates it once", async () => {
  const { Ana, Ben } = people;
  const chats = await Promise.all([direct(Ana, Ben), direct(Ben, Ana), direct(Ana, Ben)]);
  assert.equal(new Set(chats.map((c) => c._id)).size, 1);
});

test("messages arrive live and move through sent, delivered and read", async () => {
  const { Ana, Ben } = people;
  const chat = await direct(Ana, Ben);
  const incoming = Ben.next("message:new");
  const sent = await say(Ana, chat, "hello", { clientId: "c1" });
  assert.equal(sent.status, 201);
  assert.equal(sent.body.status, "sent");
  assert.equal((await incoming).content, "hello");

  const chats = (await Ben.api("GET", "/api/chats")).body;
  assert.equal(chats.find((c) => c._id === chat._id).unreadCount, 1);

  const delivered = Ana.next("receipt");
  await Ben.emit("delivered", {});
  assert.equal((await delivered).kind, "delivered");
  assert.equal((await history(Ana, chat)).at(-1).status, "delivered");

  const read = Ana.next("receipt", (r) => r.kind === "read");
  await Ben.emit("read", { chatId: chat._id });
  await read;
  const last = (await history(Ana, chat)).at(-1);
  assert.equal(last.status, "read");
  assert.ok(last.readAt[Ben.id]);
});

test("retrying with the same clientId never duplicates a message", async () => {
  const { Ana, Ben } = people;
  const chat = await direct(Ana, Ben);
  const results = await Promise.all(
    Array.from({ length: 5 }, () => say(Ana, chat, "once", { clientId: "same" }))
  );
  assert.equal(new Set(results.map((r) => r.body._id)).size, 1);
  assert.equal((await say(Ana, chat, "no id 1")).status, 201);
  assert.equal((await say(Ana, chat, "no id 2")).status, 201);
});

test("outsiders cannot read, write, upload, or signal", async () => {
  const { Ana, Ben, Cy } = people;
  const chat = await direct(Ana, Ben);
  assert.equal((await Cy.api("GET", `/api/message/${chat._id}`)).status, 403);
  assert.equal((await say(Cy, chat, "hi")).status, 403);
  const form = fileForm("x", "x.txt", "text/plain", { type: "document" });
  assert.equal((await Cy.api("POST", `/api/message/${chat._id}/file`, form)).status, 403);
  assert.equal((await Cy.emit("read", { chatId: chat._id })).ok, false);
  assert.equal((await Cy.emit("call:start", { chatId: chat._id, kind: "audio" })).ok, false);
  assert.equal((await Cy.emit("typing", "garbage")).ok, false);
});

test("reply, react, edit, star, search and delete", async () => {
  const { Ana, Ben } = people;
  const chat = await direct(Ana, Ben);
  const first = (await say(Ana, chat, "Where is the (blue) bird?")).body;
  const reply = (await say(Ben, chat, "In the tree", { replyTo: first._id })).body;
  assert.equal(reply.replyTo.content, first.content);
  const at = (m) => `/api/message/${chat._id}/${m._id}`;

  await Ben.api("PUT", `${at(first)}/reaction`, { emoji: "👍" });
  const reacted = await Ben.api("PUT", `${at(first)}/reaction`, { emoji: "🐥" });
  assert.deepEqual(reacted.body.reactions, [{ user: Ben.id, emoji: "🐥" }]);
  assert.equal((await Ben.api("PUT", `${at(first)}/reaction`, { emoji: "abc" })).status, 400);

  assert.equal((await Ben.api("PATCH", at(first), { content: "hacked" })).status, 403);
  const edited = await Ana.api("PATCH", at(first), { content: "Where is the (green) bird?" });
  assert.ok(edited.body.editedAt);

  await Ben.api("PUT", `${at(first)}/star`, { starred: true });
  assert.equal((await Ben.api("GET", "/api/message/starred")).body.length, 1);
  assert.equal((await Ana.api("GET", "/api/message/starred")).body.length, 0);
  const hits = await Ana.api("GET", `/api/message/search?q=${encodeURIComponent("(GREEN)")}`);
  assert.equal(hits.body.length, 1);

  assert.equal((await Ben.api("DELETE", at(first))).status, 403);
  await Ben.api("DELETE", `${at(first)}?scope=me`);
  assert.ok(!(await history(Ben, chat)).some((m) => m._id === first._id));
  assert.ok((await history(Ana, chat)).some((m) => m._id === first._id));
  const gone = Ana.next("message:update", (m) => m._id === reply._id && m.deleted);
  await Ben.api("DELETE", at(reply));
  assert.equal((await gone).content, "");
});

test("files stream back with ranges, need a signature, and are removed on delete", async () => {
  const { Ana, Ben } = people;
  const chat = await direct(Ana, Ben);
  const bytes = Buffer.from(Array.from({ length: 700_000 }, (_, i) => i % 251));
  const sent = await Ana.api(
    "POST",
    `/api/message/${chat._id}/file`,
    fileForm(bytes, "x.webm", "audio/webm;codecs=opus", {
      type: "audio", voice: "true", duration: "3.2", name: "नमस्ते.webm", waveform: "[0.1,0.9]",
    })
  );
  assert.equal(sent.status, 201);
  const { file } = sent.body;
  assert.equal(file.name, "नमस्ते.webm");
  assert.equal(file.size, bytes.length);
  assert.equal(file.voice, true);

  const whole = await fetch(server.url + file.url);
  assert.equal(whole.headers.get("content-type"), "audio/webm");
  assert.deepEqual(Buffer.from(await whole.arrayBuffer()), bytes);
  const part = await fetch(server.url + file.url, { headers: { Range: "bytes=300000-999999999" } });
  assert.equal(part.status, 206);
  assert.deepEqual(Buffer.from(await part.arrayBuffer()), bytes.subarray(300000));
  assert.equal((await fetch(server.url + file.url, { headers: { Range: "bytes=900000-" } })).status, 416);
  assert.equal((await fetch(server.url + file.url.split("?")[0])).status, 403);

  // A forwarded copy keeps the file alive after the original is deleted
  const self = await direct(Ana, Ana);
  await Ana.api("POST", "/api/message/forward", { messageIds: [sent.body._id], chatIds: [self._id] });
  await Ana.api("DELETE", `/api/message/${chat._id}/${sent.body._id}`);
  assert.equal((await fetch(server.url + file.url)).status, 200);
  const copy = (await history(Ana, self)).at(-1);
  assert.equal(copy.forwarded, true);
  await Ana.api("DELETE", `/api/message/${self._id}/${copy._id}`);
  assert.equal((await fetch(server.url + file.url)).status, 404);
});

test("uploaded HTML is never rendered and oversized files are refused", async () => {
  const { Ana, Ben } = people;
  const chat = await direct(Ana, Ben);
  const path = `/api/message/${chat._id}/file`;
  const html = await Ana.api("POST", path, fileForm("<script>1</script>", "a.html", "text/html", { type: "document" }));
  const res = await fetch(server.url + html.body.file.url);
  assert.equal(res.headers.get("content-type"), "application/octet-stream");
  assert.match(res.headers.get("content-disposition"), /^attachment/);
  const big = await Ana.api("POST", path, fileForm(new Uint8Array(6 * 1024 * 1024), "big", "", { type: "document" }));
  assert.equal(big.status, 413);
});

test("broken uploads are refused as such and leave no bytes behind", async () => {
  const { Ana, Ben } = people;
  const chat = await direct(Ana, Ben);
  const path = `/api/message/${chat._id}/file`;
  const stored = () => mongoose.connection.db.collection("uploads.chunks").countDocuments();
  const before = await stored();

  const disguised = await Ana.api("POST", path, fileForm("<b>hi</b>", "a.png", "text/html", { type: "image" }));
  assert.equal(disguised.status, 400);
  const wrongField = new FormData();
  wrongField.append("nope", new Blob(["x"]), "x");
  assert.equal((await Ana.api("POST", path, wrongField)).status, 400);

  const head = '--B\r\nContent-Disposition: form-data; name="file"; filename="x"\r\nContent-Type: application/zip\r\n\r\n';
  const cutOff = await fetch(server.url + path, {
    method: "POST",
    headers: { Authorization: `Bearer ${Ana.token}`, "Content-Type": "multipart/form-data; boundary=B" },
    body: Buffer.concat([Buffer.from(head), Buffer.alloc(600_000)]),
  });
  assert.equal(cutOff.status, 400);
  assert.equal(await stored(), before);
});

test("groups: roles, membership, history and receipts", async () => {
  const { Ana, Ben, Cy, Dee } = people;
  const added = Ben.next("chat:upsert", (c) => c.name === "Flock");
  const group = (await Ana.api("POST", "/api/chats/group", { name: "Flock", members: [Ben.id, Cy.id] })).body;
  await added;
  const secret = (await say(Ana, group, "before Dee")).body;

  await Ben.emit("read", { chatId: group._id });
  assert.equal((await history(Ana, group)).at(-1).status, "sent");
  await Cy.emit("read", { chatId: group._id });
  assert.equal((await history(Ana, group)).at(-1).status, "read");

  const members = `/api/chats/${group._id}/members`;
  assert.equal((await Ben.api("POST", members, { userIds: [Dee.id] })).status, 403);
  assert.equal((await Ana.api("POST", members, { userIds: [Dee.id] })).status, 200);
  const seen = await history(Dee, group);
  assert.ok(!seen.some((m) => m._id === secret._id), "new members must not see older messages");
  assert.equal(seen.at(-1).system.kind, "added");

  await Ana.api("PATCH", `/api/chats/${group._id}`, { onlyAdminsSend: true });
  assert.equal((await say(Ben, group, "psst")).status, 403);
  await Ana.api("PUT", `/api/chats/${group._id}/admins/${Ben.id}`, { admin: true });
  assert.equal((await say(Ben, group, "now I can")).status, 201);

  const removed = Dee.next("chat:removed");
  await Ben.api("DELETE", `${members}/${Dee.id}`);
  await removed;
  assert.equal((await Dee.api("GET", `/api/message/${group._id}`)).status, 403);

  await Ben.api("DELETE", `${members}/${Ben.id}`);
  await Ana.api("DELETE", `${members}/${Ana.id}`);
  const left = (await Cy.api("GET", `/api/chats/${group._id}`)).body;
  assert.deepEqual(left.admins, [Cy.id], "the last member inherits the group");
});

test("clearing, deleting and catching up after being offline", async () => {
  const { Ana, Dee } = people;
  const chat = await direct(Ana, Dee);
  assert.ok(!(await Dee.api("GET", "/api/chats")).body.some((c) => c._id === chat._id), "empty chats stay private");
  await say(Ana, chat, "one");
  const { serverTime } = (await Dee.api("GET", `/api/message/sync?since=${new Date().toISOString()}`)).body;
  await say(Ana, chat, "two");
  const sync = (await Dee.api("GET", `/api/message/sync?since=${serverTime}`)).body;
  assert.deepEqual(sync.messages.map((m) => m.content), ["two"]);

  await Dee.api("DELETE", `/api/chats/${chat._id}`);
  assert.ok(!(await Dee.api("GET", "/api/chats")).body.some((c) => c._id === chat._id));
  await say(Ana, chat, "three");
  const back = (await Dee.api("GET", "/api/chats")).body.find((c) => c._id === chat._id);
  assert.equal(back.unreadCount, 1);
  assert.deepEqual((await history(Dee, chat)).map((m) => m.content), ["three"]);
  assert.equal((await history(Ana, chat)).length, 3);
});

test("history pages without gaps and can jump to an old message", async () => {
  const { Ben, Dee } = people;
  const chat = await direct(Ben, Dee);
  const sent = [];
  for (let i = 0; i < 25; i++) sent.push((await say(Ben, chat, `m${i}`)).body);
  const seen = [];
  let before = "";
  for (;;) {
    const { body } = await Ben.api("GET", `/api/message/${chat._id}?limit=10${before && `&before=${before}`}`);
    seen.unshift(...body.messages);
    if (!body.hasMore) break;
    before = body.messages[0]._id;
  }
  assert.deepEqual(seen.map((m) => m.content), sent.map((m) => m.content));
  const jump = await Ben.api("GET", `/api/message/${chat._id}?limit=5&until=${sent[2]._id}`);
  assert.ok(jump.body.messages.some((m) => m._id === sent[2]._id));
});

test("a name and a room are enough to talk, and room names are forgiving", async () => {
  const Fay = await login("Fay", "#Book Club");
  const joined = Fay.next("message:new", (m) => m.system?.kind === "joined");
  await say(Fay, { _id: Fay.roomId }, "before Gus");
  const Gus = await login("Gus", "book-club", { create: false });
  assert.equal(Gus.roomId, Fay.roomId);
  assert.equal((await joined).sender, Gus.id);
  const room = (await Gus.api("GET", `/api/chats/${Gus.roomId}`)).body;
  assert.equal(room.room, "book-club");
  assert.deepEqual(room.admins, [Fay.id]);
  const heard = Fay.next("message:new", (m) => m.content === "hi Fay");
  await say(Gus, room, "hi Fay");
  await heard;
  assert.ok(!(await history(Gus, room)).some((m) => m.content === "before Gus"));

  const again = (await Gus.api("POST", "/api/chats/join", { room: "Book club" })).body;
  assert.equal(again._id, room._id);
  assert.equal(again.participants.length, 2, "joining twice changes nothing");
  assert.equal((await Fay.api("PATCH", `/api/chats/${room._id}`, { name: "Other" })).status, 400);

  // People who left keep their name on what they wrote
  await Gus.api("DELETE", `/api/chats/${room._id}/members/${Gus.id}`);
  assert.ok((await Fay.api("GET", "/api/users")).body.some((u) => u._id === Gus.id));
  await Fay.api("DELETE", `/api/chats/${room._id}/members/${Fay.id}`);

  // Nobody could read an empty room any more, so it is gone and the name is free
  const { default: Message } = await import("../models/Message.js");
  assert.equal(await Message.countDocuments({ chatId: room._id }), 0);
  assert.equal((await Gus.api("POST", "/api/chats/join", { room: "book club" })).status, 404);
  const fresh = (await Gus.api("POST", "/api/chats/join", { room: "book club", create: true })).body;
  assert.notEqual(fresh._id, room._id);
  assert.deepEqual(fresh.admins, [Gus.id]);
});

test("joining refuses bad input and names in use, and never reuses an identity", async () => {
  const join = (name, room) => anon("POST", "/api/auth/join", { name, room });
  assert.equal((await join("", "lobby")).status, 400);
  assert.equal((await join("Zed", " # ")).status, 400);
  assert.equal((await join("Zed", "a/b")).status, 400);
  assert.equal((await join("Zed", { $ne: 1 })).status, 400);
  assert.equal((await join("ana", "lobby")).status, 409);
  assert.equal((await join("Zed", "nowhere")).status, 404);
  assert.equal((await anon("POST", "/api/auth/join", { name: "Zed", room: "Lobby", create: true })).status, 409);
  const other = await anon("POST", "/api/auth/join", { name: "Ana", room: "elsewhere", create: true });
  assert.equal(other.status, 201);
  assert.notEqual(other.body.user._id, people.Ana.id);
});

test("simultaneous joins of a new room share it, with one admin", async () => {
  const created = await Promise.all(
    [1, 2, 3].map((n) => anon("POST", "/api/auth/join", { name: `C${n}`, room: "rush", create: true }))
  );
  assert.deepEqual(created.map((r) => r.status).sort(), [201, 409, 409], "a name is created once");
  const joins = await Promise.all(["H1", "H2", "H3"].map((n) => login(n, "rush", { create: false })));
  assert.equal(new Set(joins.map((j) => j.roomId)).size, 1);
  const room = (await joins[0].api("GET", `/api/chats/${joins[0].roomId}`)).body;
  assert.equal(room.participants.length, 4);
  assert.equal(room.admins.length, 1);
});

test("private groups cannot be joined by name", async () => {
  const { Ana, Ben, Cy } = people;
  const group = (await Ana.api("POST", "/api/chats/group", { name: "Secret", members: [Ben.id] })).body;
  assert.equal(group.room, null);
  const room = (await Cy.api("POST", "/api/chats/join", { room: "Secret", create: true })).body;
  assert.notEqual(room._id, group._id);
});

test("strangers in other rooms are invisible and cannot be contacted", async () => {
  const { Ana } = people;
  const Ivy = await login("Ivy", "far-away");
  assert.ok(!(await Ana.api("GET", "/api/users")).body.some((u) => u._id === Ivy.id));
  assert.equal((await Ana.api("GET", "/api/users/search?q=Ivy")).body.length, 0);
  assert.equal((await Ana.api("POST", "/api/chats", { userId: Ivy.id })).status, 404);
  const group = await Ana.api("POST", "/api/chats/group", { name: "Trap", members: [Ivy.id] });
  assert.equal(group.status, 404);
});

const ACCESS = "a".repeat(43);
const SEALED = "e2e1.c2VhbGVk";

test("encrypted rooms need the link and refuse readable messages", async () => {
  const Kim = await login("Kim", "vault", { access: ACCESS, listed: true });
  const enter = (access) => anon("POST", "/api/auth/join", { name: "Lee", room: "vault", access });
  assert.equal((await enter()).status, 403);
  assert.equal((await enter("b".repeat(43))).status, 403);
  assert.equal((await enter("short")).status, 400);
  const joined = await enter(ACCESS);
  assert.equal(joined.status, 201);
  assert.equal(joined.body.encrypted, true);
  // An open room behind an encrypted link would mean the link's owner is being fooled
  assert.equal((await anon("POST", "/api/auth/join", { name: "Lee", room: "lobby", access: ACCESS })).status, 403);

  const room = (await Kim.api("GET", `/api/chats/${Kim.roomId}`)).body;
  assert.equal(room.encrypted, true);
  assert.equal(room.listed, false, "a room that needs a link is never listed");
  assert.equal(room.accessHash, undefined);
  assert.equal((await say(Kim, room, "readable")).status, 400);
  const form = fileForm("x", "x.txt", "text/plain", { type: "document" });
  assert.equal((await Kim.api("POST", `/api/message/${room._id}/file`, form)).status, 400);
  const long = `e2e1.${"A".repeat(90_000)}`;
  const sent = (await say(Kim, room, long)).body;
  assert.equal(sent.content, long);
  const reply = (await say(Kim, room, SEALED, { replyTo: sent._id })).body;
  assert.equal(reply.replyTo.content, long, "a quote must stay decryptable");
  const at = `/api/message/${room._id}/${reply._id}`;
  assert.equal((await Kim.api("PATCH", at, { content: "readable" })).status, 400);
  assert.equal((await Kim.api("GET", "/api/message/search?q=c2V")).body.length, 0);
  const forward = { messageIds: [reply._id], chatIds: [(await direct(Kim, Kim))._id] };
  assert.equal((await Kim.api("POST", "/api/message/forward", forward)).status, 400);
});

test("a public key can be set once", async () => {
  const key = "B".repeat(87);
  assert.equal((await anon("POST", "/api/auth/join", { name: "Bad", room: "lobby", publicKey: "x" })).status, 400);
  const Max = await login("Max", "keys", { publicKey: key });
  assert.equal((await Max.api("PUT", "/api/users/key", { publicKey: "C".repeat(87) })).status, 409);
  const { Ana } = people;
  assert.equal((await Ana.api("PUT", "/api/users/key", { publicKey: key })).status, 200);
  assert.equal((await people.Ben.api("GET", "/api/users")).body.find((u) => u._id === Ana.id).publicKey, key);
});

test("only rooms that ask for it are listed", async () => {
  const Nia = await login("Nia", "Town Square", { listed: true, description: "Say hi" });
  await login("Oz", "quiet corner");
  const { body } = await anon("GET", "/api/rooms");
  assert.deepEqual(body, [{ name: "Town Square", description: "Say hi", people: 1, online: 1 }]);
  await Nia.api("PATCH", `/api/chats/${Nia.roomId}`, { listed: false });
  assert.equal((await anon("GET", "/api/rooms")).body.length, 0);
});

test("guests whose session ran out leave their rooms", async () => {
  const Pat = await login("Pat", "ghosts");
  const { body: gone } = await anon("POST", "/api/auth/join", { name: "Quinn", room: "ghosts" });
  const { default: User } = await import("../models/User.js");
  const { removeExpiredGuests } = await import("../services/members.js");
  const long = new Date(Date.now() - 8 * 86400000);
  await User.collection.updateMany({ displayName: { $in: ["Pat", "Quinn"] } }, { $set: { createdAt: long } });
  await removeExpiredGuests();
  const room = (await Pat.api("GET", `/api/chats/${Pat.roomId}`)).body;
  assert.deepEqual(room.participants, [Pat.id], "someone still connected stays");
  assert.ok(!room.participants.includes(gone.user._id));
});

test("someone who just joined appears for the room, without their email", async () => {
  const { Ana } = people;
  const announced = Ana.next("user:update", (u) => u.displayName === "Eve");
  const Eve = await login("Eve");
  assert.equal((await announced)._id, Eve.id);
  const listed = (await Ana.api("GET", "/api/users")).body.find((u) => u._id === Eve.id);
  assert.equal(listed.displayName, "Eve");
  assert.equal(listed.email, undefined);
  assert.ok((await Eve.api("GET", "/api/users")).body.some((u) => u._id === Ana.id));
});

test("blocking hides messages and presence", async () => {
  const { Cy, Dee } = people;
  const chat = await direct(Cy, Dee);
  await say(Cy, chat, "hi");
  await Dee.api("PUT", `/api/users/${Cy.id}/block`, { blocked: true });
  assert.equal((await say(Cy, chat, "are you there?")).body.status, "sent");
  assert.deepEqual((await history(Dee, chat)).map((m) => m.content), ["hi"]);
  assert.equal((await say(Dee, chat, "no")).status, 403);
  const view = (await Cy.api("GET", "/api/users")).body.find((u) => u._id === Dee.id);
  assert.equal(view.isActive, false);
  assert.equal(view.lastSeen, null);
  await Dee.api("PUT", `/api/users/${Cy.id}/block`, { blocked: false });
});

test("read receipts can be turned off", async () => {
  const { Cy, Dee } = people;
  const chat = await direct(Cy, Dee);
  await Dee.api("PUT", "/api/users/privacy", { readReceipts: false });
  await say(Cy, chat, "seen?");
  await Dee.emit("read", { chatId: chat._id });
  assert.equal((await history(Cy, chat)).at(-1).status, "delivered");
  assert.equal((await Dee.api("GET", `/api/chats/${chat._id}`)).body.unreadCount, 0);
  await Dee.api("PUT", "/api/users/privacy", { readReceipts: true });
});

test("statuses reach contacts only, with views and replies", async () => {
  const { Ana, Ben, Cy } = people;
  const arrived = Ben.next("status:new");
  const status = (await Ana.api("POST", "/api/status", { content: "Tweet tweet", background: "#123456" })).body;
  assert.equal((await arrived).viewed, false);
  assert.ok(!(await Cy.api("GET", "/api/status")).body.some((s) => s._id === status._id));
  assert.equal((await Cy.api("PUT", `/api/status/${status._id}/view`)).status, 404);

  const viewed = Ana.next("status:viewed");
  await Ben.api("PUT", `/api/status/${status._id}/view`);
  assert.equal((await viewed).viewer.user, Ben.id);
  await Ben.api("POST", `/api/status/${status._id}/reply`, { content: "nice" });
  const chat = await direct(Ana, Ben);
  assert.equal((await history(Ana, chat)).at(-1).replyTo.statusId, status._id);
  assert.equal((await Ben.api("DELETE", `/api/status/${status._id}`)).status, 404);
  assert.equal((await Ana.api("DELETE", `/api/status/${status._id}`)).status, 200);
});

test("disappearing messages are removed with their expiry", async () => {
  const { Ben, Cy } = people;
  const chat = await direct(Ben, Cy);
  await Ben.api("PATCH", `/api/chats/${chat._id}`, { disappearing: 86400 });
  const sent = (await say(Ben, chat, "poof")).body;
  assert.ok(sent.expiresAt);
  const { default: Message } = await import("../models/Message.js");
  const { sweep } = await import("../services/sweeper.js");
  await Message.updateOne({ _id: sent._id }, { expiresAt: new Date(0) });
  const removed = Cy.next("message:removed");
  await sweep();
  assert.deepEqual((await removed).ids, [sent._id]);
});

test("calls ring, connect, relay signals and are logged", async () => {
  const { Ana, Ben } = people;
  const chat = await direct(Ana, Ben);
  const ringing = Ben.next("call:incoming");
  const { callId } = await Ana.emit("call:start", { chatId: chat._id, kind: "video" });
  assert.equal((await ringing).callId, callId);
  const accepted = Ana.next("call:accepted");
  await Ben.emit("call:accept", { callId });
  await accepted;
  const signal = Ben.next("call:signal");
  await Ana.emit("call:signal", { callId, data: { sdp: "x" } });
  assert.deepEqual((await signal).data, { sdp: "x" });
  const logged = Ben.next("message:new", (m) => m.type === "call");
  await Ben.emit("call:end", { callId });
  assert.equal((await logged).call.outcome, "completed");

  const again = Ben.next("call:incoming");
  const second = await Ana.emit("call:start", { chatId: chat._id, kind: "audio" });
  await again;
  const declined = Ana.next("call:ended");
  await Ben.emit("call:end", { callId: second.callId });
  assert.equal((await declined).outcome, "declined");
});
