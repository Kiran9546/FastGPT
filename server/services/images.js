import crypto from "crypto";
import axios from "axios";
import imagekit from "../configs/imageKit.js";
import { config } from "../configs/env.js";
import Chat from "../models/Chat.js";
import ImageJob from "../models/ImageJob.js";
import { refundCredits } from "./credits.js";

/*
 * Image generation pipeline.
 *
 * ImageKit generates an image when its "ik-genimg-prompt-..." URL is
 * requested. The server polls that URL until the final image is ready, then
 * uploads it to the media library so it gets a permanent URL.
 *
 * SSRF: the only URL ever fetched is built from the configured, https-only
 * IMAGEKIT_URL_ENDPOINT. The prompt is percent-encoded into a single path
 * segment, so user input can never change the host, port or path prefix.
 *
 * Privacy: logs carry job ids and status codes only - never prompts, image
 * URLs or provider response bodies.
 */

const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const GENERATION_TIMEOUT_MS = 120000;
const ALLOWED_TYPES = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

const FAILED_MESSAGE =
  "Image generation failed. Your credits have been refunded - please try again.";
const TIMEOUT_MESSAGE =
  "Image generation took too long. Your credits have been refunded - please try again.";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const generationUrl = (prompt) =>
  `${config.imageKit.urlEndpoint}/ik-genimg-prompt-${encodeURIComponent(prompt)}` +
  `/fastgpt/${crypto.randomUUID()}.png?tr=w-800,h-800`;

const failJob = async (job, message) => {
  await ImageJob.updateOne(
    { jobId: job.jobId, status: "generating" },
    { $set: { status: "failed", error: message } },
  );
  try {
    await refundCredits(job.userId, job.charged, `image:${job.jobId}`);
  } catch (error) {
    console.error(`Image job ${job.jobId}: refund failed:`, error.message);
  }
};

const waitForImage = async (url, jobId) => {
  const deadline = Date.now() + GENERATION_TIMEOUT_MS;

  while (Date.now() < deadline) {
    const response = await axios.get(url, {
      responseType: "arraybuffer",
      validateStatus: () => true,
      timeout: 30000,
      maxContentLength: MAX_IMAGE_BYTES,
      maxRedirects: 0,
    });

    if (response.status >= 400) {
      console.error(`Image job ${jobId}: provider returned HTTP ${response.status}`);
      return { error: FAILED_MESSAGE };
    }

    const contentType = String(response.headers["content-type"] || "")
      .split(";")[0]
      .trim()
      .toLowerCase();

    if (response.headers["is-intermediate-response"] === "true") {
      await sleep(config.imagePollMs);
      continue;
    }

    if (ALLOWED_TYPES[contentType]) {
      return { data: Buffer.from(response.data), contentType };
    }

    await sleep(config.imagePollMs);
  }

  return { error: TIMEOUT_MESSAGE };
};

/* Checks the bytes really are the image type the header claims. */
const looksLikeImage = (buffer, contentType) => {
  if (buffer.length < 12) return false;
  if (contentType === "image/png") {
    return buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (contentType === "image/jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (contentType === "image/webp") {
    return (
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
};

const runJob = async (job, prompt) => {
  try {
    const result = await waitForImage(generationUrl(prompt), job.jobId);
    if (result.error) return failJob(job, result.error);

    if (!looksLikeImage(result.data, result.contentType)) {
      console.error(`Image job ${job.jobId}: response was not a valid image`);
      return failJob(job, FAILED_MESSAGE);
    }

    // Server-generated name: nothing user-supplied reaches the storage path.
    const upload = await imagekit.upload({
      file: `data:${result.contentType};base64,${result.data.toString("base64")}`,
      fileName: `${crypto.randomUUID()}.${ALLOWED_TYPES[result.contentType]}`,
      folder: "fastgpt",
    });

    const reply = {
      role: "assistant",
      content: upload.url,
      timestamp: new Date(),
      isImage: true,
      isPublished: job.isPublished,
      fileId: upload.fileId,
    };

    // Ownership is re-checked: the chat must still exist and belong to the user.
    const chat = await Chat.findOneAndUpdate(
      { _id: job.chatId, userId: job.userId },
      { $push: { messages: reply } },
      { returnDocument: "after", projection: { messages: { $slice: -1 } } },
    );

    if (!chat) {
      // The chat was deleted while generating: drop the orphaned file.
      imagekit.deleteFile(upload.fileId).catch(() => {});
      return failJob(job, "The chat was deleted before the image finished.");
    }

    const saved = chat.messages[chat.messages.length - 1];

    await ImageJob.updateOne(
      { jobId: job.jobId },
      {
        $set: {
          status: "completed",
          imageUrl: upload.url,
          messageId: saved?._id?.toString(),
        },
      },
    );
  } catch (error) {
    console.error(`Image job ${job.jobId} failed:`, error?.message);
    await failJob(job, FAILED_MESSAGE);
  }
};

/* Creates the job record and starts generation in the background. */
export const startImageJob = async ({ userId, chatId, prompt, isPublished, charged }) => {
  const job = await ImageJob.create({
    jobId: crypto.randomUUID(),
    userId: userId.toString(),
    chatId: chatId.toString(),
    isPublished,
    charged,
  });

  runJob(job, prompt);
  return job;
};

/*
 * Jobs run in this process, so any job still "generating" when the server
 * starts was cut off by a restart. Fail it and refund it (exactly once).
 */
export const recoverInterruptedJobs = async () => {
  const stale = await ImageJob.find({ status: "generating" });
  for (const job of stale) {
    await failJob(job, "Image generation was interrupted. Your credits have been refunded.");
  }
  if (stale.length) {
    console.log(`Recovered ${stale.length} interrupted image job(s)`);
  }
};

/* Best-effort removal of generated images from ImageKit storage. */
export const deleteStoredImages = (messages) => {
  for (const message of messages || []) {
    if (message?.isImage && message.fileId) {
      imagekit.deleteFile(message.fileId).catch((error) => {
        console.error("ImageKit delete failed:", error?.message);
      });
    }
  }
};
