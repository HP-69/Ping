import mongoose from "mongoose";

const { ObjectId, Mixed } = mongoose.Schema.Types;

const chatSchema = new mongoose.Schema(
  {
    participants: [{ type: ObjectId, ref: "User", required: true }],

    // Sorted participant ids. Makes concurrent "open chat" requests converge on one chat.
    directKey: String,

    // Normalised name of a public room; private groups do not have one
    roomKey: String,
    // Set on end-to-end encrypted rooms: hash of the token that proves someone has the link
    accessHash: String,
    // Shown to everyone in the room list
    listed: { type: Boolean, default: false },

    isGroup: { type: Boolean, default: false },
    name: { type: String, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 2048, default: "" },
    avatar: { type: String, default: "" },
    createdBy: { type: ObjectId, ref: "User" },
    admins: [{ type: ObjectId, ref: "User" }],
    onlyAdminsSend: { type: Boolean, default: false },
    onlyAdminsEdit: { type: Boolean, default: false },

    // Lifetime of new messages in seconds; 0 keeps them forever
    disappearing: { type: Number, default: 0 },

    lastMessage: { type: ObjectId, ref: "Message" },
    lastMessageAt: Date,

    // Per-member settings keyed by user id:
    // { joinedAt, leftAt, clearedAt, hidden, archived, pinnedAt, mutedUntil, markedUnread }
    state: { type: Mixed, default: {} },
  },
  { timestamps: true, minimize: false }
);

chatSchema.index({ participants: 1, updatedAt: -1 });
chatSchema.index(
  { directKey: 1 },
  { unique: true, partialFilterExpression: { directKey: { $type: "string" } } }
);
chatSchema.index(
  { roomKey: 1 },
  { unique: true, partialFilterExpression: { roomKey: { $type: "string" } } }
);

chatSchema.index({ listed: 1, lastMessageAt: -1 }, { partialFilterExpression: { listed: true } });

export default mongoose.model("Chat", chatSchema);
