import crypto from "crypto";
import Chat from "../models/Chat.js";
import User from "../models/User.js";
import { isUserOnline } from "../realtime/hub.js";
import { HttpError, text } from "../utils/http.js";
import { isMember, MAX_GROUP_SIZE, pushChat } from "./chats.js";
import { postSystem } from "./messages.js";
import { broadcastUser } from "./users.js";

const DUPLICATE_KEY = 11000;

// "#Book Club" and "book-club" are the same room
const parseRoom = (value) => {
  const name = text(value, 40, "Room name").normalize("NFKC").replace(/^#+\s*/, "");
  const key = name.toLowerCase().replace(/\s+/g, "-");
  if (!key) throw new HttpError(400, "Pick a room");
  if (!/^[\p{L}\p{M}\p{N}_-]+$/u.test(key)) {
    throw new HttpError(400, "Room names can use letters, numbers, spaces, - and _");
  }
  return { name, key };
};

// The access token of an encrypted room is derived from the secret in its
// invite link. It proves that someone has the link without revealing the secret.
const hashAccess = (value) => {
  if (typeof value !== "string" || !/^[\w-]{43}$/.test(value)) {
    throw new HttpError(400, "This invite link is incomplete");
  }
  return crypto.createHash("sha256").update(value).digest("hex");
};

// A room is a group with a `roomKey`. Private groups have none, so they can
// never be reached by name.
export const createRoom = async ({ room, description, listed, access }) => {
  const { name, key } = parseRoom(room);
  const accessHash = access ? hashAccess(access) : undefined;
  try {
    const chat = await Chat.create({
      isGroup: true,
      roomKey: key,
      name,
      description: text(description, 200, "Description"),
      accessHash,
      // Listing a room that needs a link would only frustrate people
      listed: listed === true && !accessHash,
    });
    return chat.toObject();
  } catch (err) {
    if (err.code !== DUPLICATE_KEY) throw err;
    throw new HttpError(409, `A room called ${name} already exists. Join it, or pick another name.`);
  }
};

export const findRoom = async ({ room, access }) => {
  const { name, key } = parseRoom(room);
  const chat = await Chat.findOne({ roomKey: key }).lean();
  if (!chat) {
    throw new HttpError(404, access ? "This room no longer exists" : `There is no room called ${name} yet. Create it?`);
  }
  if (chat.accessHash && !access) {
    throw new HttpError(403, "This room is encrypted. Use its invite link to join.");
  }
  if (Boolean(chat.accessHash) !== Boolean(access) || (access && hashAccess(access) !== chat.accessHash)) {
    throw new HttpError(403, "This invite link does not match the room");
  }
  return chat;
};

export const createOrFindRoom = (body = {}) => (body.create === true ? createRoom(body) : findRoom(body));

// Avoids mix-ups between people who are here now. Names are not verified.
export const requireFreeName = async (room, name) => {
  const online = room.participants.filter(isUserOnline);
  const users = await User.find({ _id: { $in: online } }).select("displayName").lean();
  if (users.some((u) => u.displayName.toLowerCase() === name.toLowerCase())) {
    throw new HttpError(409, `Someone called ${name} is already in this room. Pick another name.`);
  }
};

export const addToRoom = async (roomId, user) => {
  const userId = String(user._id);
  const updated = await Chat.findOneAndUpdate(
    {
      _id: roomId,
      participants: { $ne: userId },
      [`participants.${MAX_GROUP_SIZE - 1}`]: { $exists: false },
    },
    {
      $addToSet: { participants: userId },
      // One ms earlier, so the "joined" notice itself is visible to them
      $set: { [`state.${userId}`]: { joinedAt: new Date(Date.now() - 1) } },
    },
    { returnDocument: "after" }
  ).lean();
  if (!updated) {
    const room = await Chat.findById(roomId).select("participants").lean();
    if (!room) throw new HttpError(404, "This room no longer exists");
    if (isMember(room, userId)) return;
    throw new HttpError(409, "This room is full");
  }
  // The first person in a room looks after it
  await Chat.updateOne(
    { _id: roomId, "admins.0": { $exists: false } },
    { $set: { admins: [userId] } }
  );
  await broadcastUser(user); // so that the others know the name behind the notice
  await postSystem(updated, userId, "joined");
  await pushChat(roomId, updated.participants);
};

// Rooms whose creators chose to show them, busiest first
export const listRooms = async () => {
  const rooms = await Chat.find({ listed: true, "participants.0": { $exists: true } })
    .select("name description participants")
    .sort({ lastMessageAt: -1 })
    .limit(200)
    .lean();
  return rooms
    .map((r) => ({
      name: r.name,
      description: r.description || "",
      people: r.participants.length,
      online: r.participants.filter(isUserOnline).length,
    }))
    .sort((a, b) => b.online - a.online)
    .slice(0, 50);
};
