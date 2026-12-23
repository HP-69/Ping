import Chat from "../models/Chat.js";
import Message from "../models/Message.js";
import User from "../models/User.js";
import { sessionLifetimeMs } from "../middleware/auth.js";
import { emitToUser, isUserOnline } from "../realtime/hub.js";
import { pushChat } from "./chats.js";
import { releaseFile } from "./media.js";
import { postSystem } from "./messages.js";

const HOUR = 60 * 60 * 1000;

// Newcomers only see messages from after they joined, so nobody could ever
// read what an empty room still holds. The filter makes a late joiner win.
const deleteIfEmpty = async (chatId) => {
  const chat = await Chat.findOneAndDelete({
    _id: chatId,
    roomKey: { $type: "string" },
    participants: { $size: 0 },
  }).lean();
  if (!chat) return;
  const files = await Message.distinct("file.url", { chatId });
  await Message.deleteMany({ chatId });
  for (const url of [...files, chat.avatar]) await releaseFile(url);
};

export const removeFromGroup = async (chat, target) => {
  const updated = await Chat.findByIdAndUpdate(
    chat._id,
    {
      $pull: { participants: target, admins: target },
      // Keeps them known to the group, so their old messages still show a name
      $set: { [`state.${target}.leftAt`]: new Date() },
    },
    { returnDocument: "after" }
  ).lean();
  if (!updated) return;
  await Message.updateMany(
    { chatId: chat._id, $or: [{ unreadBy: target }, { undeliveredTo: target }] },
    { $pull: { unreadBy: target, undeliveredTo: target } }
  );

  // A group must never be left without an admin
  if (updated.participants.length && !updated.admins.length) {
    const heir = updated.participants[0];
    await Chat.updateOne({ _id: chat._id }, { $addToSet: { admins: heir } });
  }
  emitToUser(target, "chat:removed", { chatId: chat._id });
  if (!updated.participants.length) return deleteIfEmpty(chat._id);
  await pushChat(chat._id, updated.participants);
};

// A guest whose session ran out can never come back. Without this they would
// stay in the member lists, and hold back everyone's read receipts, for ever.
export const removeExpiredGuests = async () => {
  const guests = await User.find({
    googleId: /^guest_/,
    expiredAt: null,
    createdAt: { $lt: new Date(Date.now() - sessionLifetimeMs()) },
  })
    .select("_id")
    .limit(100)
    .lean();
  for (const { _id } of guests) {
    const userId = String(_id);
    if (isUserOnline(userId)) continue; // still connected since before it ran out
    for (const chat of await Chat.find({ isGroup: true, participants: userId }).lean()) {
      await postSystem(chat, userId, "left", { targets: [userId] });
      await removeFromGroup(chat, userId);
    }
    await User.updateOne({ _id }, { $set: { expiredAt: new Date() } });
  }
  // Rooms that were created but never entered, because something failed halfway
  const unused = await Chat.find({
    roomKey: { $type: "string" },
    participants: { $size: 0 },
    createdAt: { $lt: new Date(Date.now() - HOUR) },
  })
    .select("_id")
    .limit(100)
    .lean();
  for (const { _id } of unused) await deleteIfEmpty(_id);
};
