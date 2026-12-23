// End-to-end encryption with the browser's own Web Crypto. Nothing in here
// talks to the server or knows about chats; state/keys.js decides which key to use.
//
//   message:  "e2e1." + base64url(12-byte IV + AES-256-GCM(JSON))
//   file:     AES-256-GCM(bytes), under a key of its own that travels inside the message
const PREFIX = "e2e1.";
const ECDH = { name: "ECDH", namedCurve: "P-256" };
const encoder = new TextEncoder();

// Browsers only offer Web Crypto on HTTPS and localhost
export const canEncrypt = Boolean(globalThis.crypto?.subtle);

export const toBase64 = (buffer) => {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
};
export const fromBase64 = (text) =>
  Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));

const random = (length) => crypto.getRandomValues(new Uint8Array(length));

const derive = async (secret, purpose) => {
  const base = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveBits"]);
  const params = { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: encoder.encode(`ping ${purpose}`) };
  return crypto.subtle.deriveBits(params, base, 256);
};
const aesKey = (bytes) => crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);

/* ---------- rooms: one secret, shared through the invite link ---------- */

export const newRoomSecret = () => toBase64(random(32));
export const isRoomSecret = (value) => /^[\w-]{43}$/.test(value || "");
export const roomKey = async (secret) => aesKey(await derive(fromBase64(secret), "room messages"));
// Shows the server that we hold the link, without telling it the secret
export const roomAccess = async (secret) => toBase64(await derive(fromBase64(secret), "room access"));

/* ---------- people: a key pair each ---------- */

export const newIdentity = async () => {
  const pair = await crypto.subtle.generateKey(ECDH, true, ["deriveBits"]);
  return {
    privateKey: await crypto.subtle.exportKey("jwk", pair.privateKey),
    publicKey: toBase64(await crypto.subtle.exportKey("raw", pair.publicKey)),
  };
};

export const pairKey = async (privateKey, theirPublicKey) => {
  const mine = await crypto.subtle.importKey("jwk", privateKey, ECDH, false, ["deriveBits"]);
  const theirs = await crypto.subtle.importKey("raw", fromBase64(theirPublicKey), ECDH, false, []);
  const shared = await crypto.subtle.deriveBits({ name: "ECDH", public: theirs }, mine, 256);
  return aesKey(await derive(shared, "direct messages"));
};

// The same 30 digits on both sides, unless someone swapped a key in between
export const safetyCode = async (a, b) => {
  const hash = new DataView(await crypto.subtle.digest("SHA-256", encoder.encode([a, b].sort().join("."))));
  return Array.from({ length: 6 }, (_, i) => String(hash.getUint32(i * 4) % 100000).padStart(5, "0")).join(" ");
};

/* ---------- content ---------- */

export const isSealed = (content) => typeof content === "string" && content.startsWith(PREFIX);

// `context` ties a message to its chat and sender, so it cannot be replayed elsewhere
export const seal = async (key, context, value) => {
  const iv = random(12);
  const params = { name: "AES-GCM", iv, additionalData: encoder.encode(context) };
  const data = await crypto.subtle.encrypt(params, key, encoder.encode(JSON.stringify(value)));
  const out = new Uint8Array(iv.length + data.byteLength);
  out.set(iv);
  out.set(new Uint8Array(data), iv.length);
  return PREFIX + toBase64(out);
};

export const unseal = async (key, context, content) => {
  const bytes = fromBase64(content.slice(PREFIX.length));
  const params = { name: "AES-GCM", iv: bytes.subarray(0, 12), additionalData: encoder.encode(context) };
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt(params, key, bytes.subarray(12))));
};

export const sealFile = async (blob) => {
  const raw = random(32);
  const iv = random(12);
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(raw), await blob.arrayBuffer());
  return { blob: new Blob([data]), key: toBase64(raw), iv: toBase64(iv) };
};

export const unsealFile = async (buffer, { key, iv }) =>
  crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(iv) }, await aesKey(fromBase64(key)), buffer);
