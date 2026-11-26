import express from "express";
import { protect } from "../middlewares/auth.js";
import {
  createChat,
  deleteChat,
  getChats,
  pinChat,
  renameChat,
} from "../controllers/chatController.js";

const chatRouter = express.Router();

// Creating a chat changes state, so it is a POST (it used to be a GET).
chatRouter.post("/create", protect, createChat);
chatRouter.get("/get", protect, getChats);
chatRouter.post("/rename", protect, renameChat);
chatRouter.post("/pin", protect, pinChat);
chatRouter.post("/delete", protect, deleteChat);

export default chatRouter;
