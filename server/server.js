import express from "express";
import "dotenv/config";
import cors from "cors";
import connectDB from "./configs/db.js";
import userRouter from "./routes/userRoutes.js";
import chatRouter from "./routes/chatRoutes.js";
import messageRouter from "./routes/messageRoutes.js";
import creditRouter from "./routes/creditRoutes.js";
import { stripeWebhook } from "./controllers/creditController.js";

const app = express();

await connectDB();

//middleware
app.use(cors());

/*
 * The Stripe webhook must be registered BEFORE express.json() because the
 * signature is verified against the raw request body.
 */
app.post(
  "/api/credit/webhook",
  express.raw({ type: "application/json" }),
  stripeWebhook,
);

app.use(express.json());

//Routes
app.get("/", (req, res) => res.send("server is live"));
app.use("/api/user", userRouter);
app.use("/api/chat", chatRouter);
app.use("/api/message", messageRouter);
app.use("/api/credit", creditRouter);

//Unknown route handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

//Global error handler
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ success: false, message: "Internal server error" });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
