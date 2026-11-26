import express from "express";
import {
  getCreditHistory,
  getPlans,
  purchasePlan,
} from "../controllers/creditController.js";
import { protect } from "../middlewares/auth.js";
import { accountLimiter } from "../middlewares/rateLimit.js";

const creditRouter = express.Router();

creditRouter.get("/plan", getPlans);
creditRouter.get("/history", protect, getCreditHistory);
creditRouter.post("/purchase", protect, accountLimiter, purchasePlan);

export default creditRouter;
