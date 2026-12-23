import { HttpError, text } from "./http.js";

// End-to-end encrypted content, as written by client/src/lib/crypto.js
const PREFIX = "e2e1.";
const MAX_PLAIN = 65536;
const MAX_SEALED = 262144; // the same text after JSON, UTF-8 and base64

export const NOT_SEALED = { $not: /^e2e1\./ };

export const isSealed = (content) => typeof content === "string" && content.startsWith(PREFIX);

export const messageText = (value, label = "Message") =>
  text(value, isSealed(value) ? MAX_SEALED : MAX_PLAIN, label);

// A client that forgot to encrypt must not leak into an encrypted room
export const requireSealed = (chat, content) => {
  if (chat.accessHash && !isSealed(content)) {
    throw new HttpError(400, "Messages in this room must be encrypted. Reload Ping and try again.");
  }
};
