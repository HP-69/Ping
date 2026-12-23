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

// A room is a group with a `roomKey`: whoever knows its name can walk in.
// Private groups have no key, so they can never be reached this way.
export const findOrCreateRoom = async (value) => {
  const { name, key } = parseRoom(value);
  const find = () => Chat.findOne({ roomKey: key }).lean();
  const existing = await find();
  if (existing) return existing;
  try {
    return (await Chat.create({ isGroup: true, roomKey: key, name })).toObject();
  } catch (err) {
    if (err.code !== DUPLICATE_KEY) throw err;
    return find();
  }
};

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
    if (room && isMember(room, userId)) return;
    throw new HttpError(409, "This room is full");
  }
  // The first person in a new or abandoned room looks after it
  await Chat.updateOne(
    { _id: roomId, "admins.0": { $exists: false } },
    { $set: { admins: [userId] } }
  );
  await broadcastUser(user); // so that the others know the name behind the notice
  await postSystem(updated, userId, "joined");
  await pushChat(roomId, updated.participants);
};
