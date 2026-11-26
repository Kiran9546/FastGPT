import Chat from "../models/Chat.js";
import { deleteStoredImages } from "../services/images.js";
import { fail, handle, requireObjectId, requireString } from "../utils/http.js";

// Every query below is scoped to req.user._id, which comes from the verified
// token - a chat id alone never grants access to someone else's chat.

// POST /api/chat/create
export const createChat = handle("Create chat", async (req, res) => {
  const chat = await Chat.create({
    userId: req.user._id.toString(),
    messages: [],
    name: "New Chat",
    userName: req.user.name,
  });
  res.status(201).json({ success: true, message: "Chat Created", chat });
});

// GET /api/chat/get
export const getChats = handle("Get chats", async (req, res) => {
  const chats = await Chat.find({ userId: req.user._id.toString() })
    .sort({ updatedAt: -1 })
    .select("-messages.fileId")
    .lean();
  res.json({ success: true, chats });
});

// POST /api/chat/rename
export const renameChat = handle("Rename chat", async (req, res) => {
  const chatId = requireObjectId(req.body?.chatId, "chat id");
  const name = requireString(req.body?.name, "Name", { max: 120 }).replace(/\s+/g, " ");

  const chat = await Chat.findOneAndUpdate(
    { _id: chatId, userId: req.user._id.toString() },
    { $set: { name } },
    // Renaming is not activity: it must not move the chat up the list.
    { returnDocument: "after", projection: { name: 1, updatedAt: 1 }, timestamps: false },
  );
  if (!chat) throw fail(404, "Chat not found");

  res.json({ success: true, chat });
});

// POST /api/chat/pin   { chatId, pinned }
export const pinChat = handle("Pin chat", async (req, res) => {
  const chatId = requireObjectId(req.body?.chatId, "chat id");
  const pinned = req.body?.pinned === true;

  const chat = await Chat.findOneAndUpdate(
    { _id: chatId, userId: req.user._id.toString() },
    pinned ? { $set: { pinned: true, pinnedAt: new Date() } } : { $set: { pinned: false }, $unset: { pinnedAt: "" } },
    { returnDocument: "after", projection: { pinned: 1, pinnedAt: 1 }, timestamps: false },
  );
  if (!chat) throw fail(404, "Chat not found");

  res.json({ success: true, chat });
});

// POST /api/chat/delete
export const deleteChat = handle("Delete chat", async (req, res) => {
  const chatId = requireObjectId(req.body?.chatId, "chat id");

  const chat = await Chat.findOneAndDelete({
    _id: chatId,
    userId: req.user._id.toString(),
  });
  if (!chat) throw fail(404, "Chat not found");

  // Generated images belong to the chat: remove them from storage too.
  deleteStoredImages(chat.messages);

  res.json({ success: true, message: "Chat Deleted" });
});
