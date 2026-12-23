// The secrets of this browser. They stay in localStorage, next to the session
// token, and are never sent anywhere.
import { api } from "../lib/api";
import {
  canEncrypt, isRoomSecret, newIdentity, pairKey, roomAccess, roomKey, safetyCode,
} from "../lib/crypto";
import { getState } from "./store";

const STORE = "keys";
const empty = () => ({ identity: null, rooms: {}, pins: {} });

const read = () => {
  try {
    return { ...empty(), ...JSON.parse(localStorage.getItem(STORE)) };
  } catch {
    return empty();
  }
};
let vault = read();
const derived = new Map(); // secret or public key -> Promise of the message key
window.addEventListener("storage", (e) => {
  if (e.key === STORE) vault = read(); // another tab joined a room
});

const update = (change) => {
  vault = read();
  change(vault);
  localStorage.setItem(STORE, JSON.stringify(vault));
};

export const saveIdentity = (identity) => update((v) => (v.identity = identity));
export const saveRoomSecret = (chatId, secret) => update((v) => (v.rooms[chatId] = secret));
export const roomSecret = (chatId) => vault.rooms[chatId];
export const forgetKeys = () => {
  localStorage.removeItem(STORE);
  vault = empty();
  derived.clear();
};

// What the server needs to know to open or enter a room
export const roomRequest = async ({ room, secret, create, description, listed }) => {
  if (secret && !canEncrypt) throw new Error("Encrypted rooms need HTTPS");
  if (secret && !isRoomSecret(secret)) throw new Error("This invite link is incomplete");
  return { room, create, description, listed, access: secret ? await roomAccess(secret) : undefined };
};

// Sessions from before Ping had encryption get their key pair now
export const ensureIdentity = async () => {
  if (!canEncrypt || vault.identity) return;
  const identity = await newIdentity();
  await api("PUT", "/users/key", { publicKey: identity.publicKey });
  saveIdentity(identity);
};

const peerOf = (chat) => {
  const me = getState().me?._id;
  return chat.participants.find((id) => id !== me) || me;
};

// The first key we see for someone is remembered. If the server ever hands out
// a different one, sending stops rather than trusting it.
const peerKey = (chat) => {
  const id = peerOf(chat);
  const current = getState().users[id]?.publicKey;
  const pinned = vault.pins[id];
  if (pinned && current && pinned !== current) {
    throw new Error("This person's security key changed, so Ping won't send to them");
  }
  if (current && !pinned) update((v) => (v.pins[id] = current));
  return pinned || current;
};

export const isEncrypted = (chat) => {
  if (chat.isGroup) return Boolean(chat.encrypted || vault.rooms[chat._id]);
  const id = peerOf(chat);
  return Boolean(vault.identity && (vault.pins[id] || getState().users[id]?.publicKey));
};

const once = (id, make) => {
  if (!derived.has(id)) derived.set(id, make());
  return derived.get(id);
};

// The key for a chat's messages, or null when the chat is not encrypted
export const keyFor = async (chat) => {
  if (!isEncrypted(chat)) return null;
  if (!canEncrypt) throw new Error("Encrypted chats need HTTPS");
  if (chat.isGroup) {
    const secret = vault.rooms[chat._id];
    if (!secret) throw new Error("Open this room's invite link again to unlock it");
    return once(secret, () => roomKey(secret));
  }
  const theirs = peerKey(chat);
  return once(theirs, () => pairKey(vault.identity.privateKey, theirs));
};

export const safetyCodeFor = (chat) => safetyCode(vault.identity.publicKey, peerKey(chat));
