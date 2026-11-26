import mongoose from "mongoose";

const messageSchema = new mongoose.Schema({
  isImage: { type: Boolean, required: true },
  isPublished: { type: Boolean, default: false },
  role: { type: String, required: true, enum: ["user", "assistant"] },
  content: { type: String, required: true },
  timestamp: { type: Date, required: true },
  // ImageKit file id, kept so a deleted image can be removed from storage.
  fileId: { type: String },
  // Set when the user stopped a reply before it finished.
  stopped: { type: Boolean },
  // The owner's rating of an assistant reply.
  feedback: { type: String, enum: ["up", "down"] },
});

const chatSchema = new mongoose.Schema(
  {
    userId: { type: String, ref: "User", required: true },
    userName: { type: String, required: true },
    name: { type: String, required: true, maxlength: 120 },
    messages: [messageSchema],
    // Pinned chats are listed first in the sidebar.
    pinned: { type: Boolean, default: false },
    pinnedAt: { type: Date },
  },
  { timestamps: true },
);

// Sidebar listing: one user's chats, newest first.
chatSchema.index({ userId: 1, updatedAt: -1 });
// Community gallery.
chatSchema.index({ "messages.isImage": 1, "messages.isPublished": 1 });

const Chat = mongoose.model("Chat", chatSchema);

export default Chat;
