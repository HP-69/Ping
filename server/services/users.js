import Chat from "../models/Chat.js";
import User from "../models/User.js";
import { emitToUsers, isUserOnline } from "../realtime/hub.js";
import { HttpError } from "../utils/http.js";
import { signUrl } from "./media.js";

// An uncompressed P-256 point, base64url. Optional: browsers only offer
// encryption on HTTPS and localhost.
export const cleanPublicKey = (value) => {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string" || !/^[\w-]{87}$/.test(value)) throw new HttpError(400, "Invalid key");
  return value;
};

const has = (list, id) => (list || []).some((x) => String(x) === String(id));

// Yourself, everyone who is or was in your chats, and whoever you blocked
export const knownIds = async (userId) => {
  const [chats, me] = await Promise.all([
    Chat.find({ participants: userId }).select("participants state").lean(),
    User.findById(userId).select("blocked").lean(),
  ]);
  return new Set([
    String(userId),
    ...chats.flatMap((c) => [...c.participants.map(String), ...Object.keys(c.state || {})]),
    ...(me?.blocked || []).map(String),
  ]);
};

// What `viewerId` is allowed to know about `user`
export const publicUser = (user, viewerId) => {
  const self = String(user._id) === String(viewerId);
  const hidden =
    !self && (user.privacy?.lastSeen === "nobody" || has(user.blocked, viewerId));
  return {
    _id: user._id,
    userName: user.userName,
    displayName: user.displayName,
    avatar: signUrl(user.avatar),
    bio: user.bio || "",
    publicKey: user.publicKey || null,
    isActive: !hidden && isUserOnline(user._id),
    lastSeen: hidden ? null : user.lastSeen,
  };
};

export const privateUser = (user) => ({
  ...publicUser(user, user._id),
  email: user.email,
  blocked: user.blocked || [],
  privacy: {
    lastSeen: user.privacy?.lastSeen || "everyone",
    readReceipts: user.privacy?.readReceipts !== false,
  },
});

// Presence is part of the payload, so each audience is addressed separately
export const broadcastUser = async (user) => {
  const audience = await Chat.distinct("participants", { participants: user._id });
  const allowed = [];
  const restricted = [];
  for (const id of audience.map(String)) {
    if (id === String(user._id) || !isUserOnline(id)) continue;
    (has(user.blocked, id) ? restricted : allowed).push(id);
  }
  emitToUsers(allowed, "user:update", publicUser(user, allowed[0]));
  emitToUsers(restricted, "user:update", publicUser(user, restricted[0]));
  emitToUsers([user._id], "me:update", privateUser(user));
};

export const updatePresence = async (userId) => {
  const user = await User.findByIdAndUpdate(
    userId,
    { isActive: isUserOnline(userId), lastSeen: new Date() },
    { returnDocument: "after" }
  ).lean();
  if (user) await broadcastUser(user);
};
