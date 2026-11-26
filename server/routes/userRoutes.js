import express from "express";
import {
  authOptions,
  changePassword,
  forgotPassword,
  getUser,
  loginUser,
  logoutEverywhere,
  registerUser,
  resetPassword,
} from "../controllers/userController.js";
import { getPublishedImages } from "../controllers/messageController.js";
import { protect } from "../middlewares/auth.js";
import {
  accountLimiter,
  forgotEmailLimiter,
  forgotIpLimiter,
  loginIpLimiter,
  loginLimiter,
  registerLimiter,
  resetLimiter,
} from "../middlewares/rateLimit.js";

const userRouter = express.Router();

userRouter.post("/register", registerLimiter, registerUser);
userRouter.post("/login", loginIpLimiter, loginLimiter, loginUser);
userRouter.get("/data", protect, getUser);
userRouter.get("/auth-options", authOptions);
userRouter.post("/forgot-password", forgotIpLimiter, forgotEmailLimiter, forgotPassword);
userRouter.post("/reset-password", resetLimiter, resetPassword);
userRouter.post("/change-password", protect, accountLimiter, changePassword);
userRouter.post("/logout-all", protect, accountLimiter, logoutEverywhere);
userRouter.get("/published-images", getPublishedImages);

export default userRouter;
