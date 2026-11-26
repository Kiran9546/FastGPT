import express from "express";
import {
  deleteImage,
  imageMessageController,
  imageStatusController,
  setFeedback,
  setImagePublished,
  textMessageController,
} from "../controllers/messageController.js";
import { protect } from "../middlewares/auth.js";
import { imageLimiter, pollLimiter, textLimiter } from "../middlewares/rateLimit.js";

const messageRouter = express.Router();

messageRouter.post("/text", protect, textLimiter, textMessageController);
messageRouter.post("/image", protect, imageLimiter, imageMessageController);
messageRouter.get("/image/status/:jobId", protect, pollLimiter, imageStatusController);
messageRouter.post("/image/publish", protect, setImagePublished);
messageRouter.post("/image/delete", protect, deleteImage);
messageRouter.post("/feedback", protect, setFeedback);

export default messageRouter;
