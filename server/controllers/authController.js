import crypto from "crypto";
import { signToken } from "../middleware/auth.js";
import User from "../models/User.js";
import { addToRoom, findOrCreateRoom, requireFreeName } from "../services/rooms.js";
import { privateUser } from "../services/users.js";
import { HttpError, text } from "../utils/http.js";

const createGuest = (displayName) => {
  const id = crypto.randomUUID();
  const base = displayName.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20);
  return User.create({
    // Databases from the Google sign-in days have unique indexes on these two
    googleId: `guest_${id}`,
    email: `${id}@guest.ping.invalid`,
    userName: `${base || "guest"}_${id.slice(0, 6)}`,
    displayName,
    isProfileComplete: true,
  });
};

// Pick a name, join a room. Every call is a new person: a name proves nothing,
// so it must never give access to what someone else wrote or received.
export const join = async (req, res) => {
  const name = text(req.body?.name, 50, "Name");
  if (!name) throw new HttpError(400, "Pick a name");
  const room = await findOrCreateRoom(req.body?.room);
  await requireFreeName(room, name);
  const user = await createGuest(name);
  await addToRoom(room._id, user.toObject());
  res.status(201).json({
    token: signToken(user._id),
    user: privateUser(user.toObject()),
    roomId: room._id,
  });
};
