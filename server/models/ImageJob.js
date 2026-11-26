import mongoose from "mongoose";

/*
 * Image generation runs in the background. Jobs used to live only in an
 * in-memory Map, so a server restart lost the job AND the refund for its
 * credits. Persisting them lets status polling survive a restart and lets
 * startup recovery refund anything that was cut off.
 *
 * The prompt is deliberately not stored here: it is already in the chat.
 */
const imageJobSchema = new mongoose.Schema(
  {
    jobId: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    chatId: { type: String, required: true },
    status: {
      type: String,
      enum: ["generating", "completed", "failed"],
      default: "generating",
    },
    isPublished: { type: Boolean, default: false },
    charged: { type: Number, default: 0 },
    imageUrl: { type: String },
    messageId: { type: String },
    // A message that is safe to show the user - never a raw provider error.
    error: { type: String },
    // Removed automatically a day after creation.
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 },
  },
  { timestamps: { createdAt: false, updatedAt: true } },
);

const ImageJob = mongoose.model("ImageJob", imageJobSchema);

export default ImageJob;
