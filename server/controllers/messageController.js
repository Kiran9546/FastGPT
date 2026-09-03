import Chat from "../models/Chat.js";
import openai from "../configs/openai.js";
import User from "../models/User.js";
import axios from "axios";
import imagekit from "../configs/imageKit.js";
import crypto from "crypto";

const imageJobs = new Map();

// Finished jobs are dropped after this long so the Map cannot grow forever.
const JOB_TTL_MS = 10 * 60 * 1000;

// How many previous messages are sent to the model as conversation context.
const HISTORY_LIMIT = 20;

/*
 * Overridable so the model can be swapped without a code change.
 *
 * Measured on this project's key, same prompt:
 *   gemini-3.6-flash       17s for a 35-char reply, 50s for a long one,
 *                          and currently returning 429 (quota exhausted)
 *   gemini-3.5-flash       ~11.5s
 *   gemini-3.5-flash-lite  ~1.1s
 *
 * The lite model is an order of magnitude faster and is the right default for
 * an interactive chat. Set GEMINI_MODEL in .env to use a heavier one.
 */
const TEXT_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

// How often the server re-checks ImageKit while an image is generating.
const IMAGE_POLL_MS = Number(process.env.IMAGE_POLL_MS) || 1500;

const scheduleJobCleanup = (jobId) => {
  const timer = setTimeout(() => imageJobs.delete(jobId), JOB_TTL_MS);
  // Do not keep the Node process alive just for a cleanup timer.
  timer.unref?.();
};

/*
 * A new chat is called "New Chat" until the first prompt arrives, at which
 * point it is renamed so the sidebar shows something meaningful.
 */
/*
 * The OpenAI SDK surfaces upstream failures as "429 status code (no body)",
 * which tells the user nothing. Translate the common ones.
 */
const friendlyModelError = (error) => {
  const status = error?.status;
  if (status === 429) {
    return `The model "${TEXT_MODEL}" is rate limited right now. Wait a moment, or set GEMINI_MODEL in the server .env to a different model.`;
  }
  if (status === 404) {
    return `The model "${TEXT_MODEL}" is not available on this API key. Set GEMINI_MODEL in the server .env to a supported model.`;
  }
  if (status === 503) {
    return "The model is temporarily overloaded. Please try again.";
  }
  if (error?.name === "APIConnectionTimeoutError") {
    return "The model took too long to respond. Please try again.";
  }
  return error?.message || "The model request failed.";
};

const titleFromPrompt = (prompt) => {
  const cleaned = prompt.trim().replace(/\s+/g, " ");
  return cleaned.length > 40 ? `${cleaned.slice(0, 40)}...` : cleaned;
};

// ============================================================
// TEXT-BASED AI CHAT MESSAGE CONTROLLER
// ============================================================

export const textMessageController = async (req, res) => {
  try {
    const userId = req.user._id;
    const isMaster = Boolean(req.user.isMaster);

    // Check credits (master accounts are exempt)
    if (!isMaster && req.user.credits < 1) {
      return res.json({
        success: false,
        message: "Not enough credits",
      });
    }

    const { chatId, prompt, stream: wantsStream } = req.body;

    if (!prompt || !prompt.trim()) {
      return res.json({
        success: false,
        message: "Prompt is required",
      });
    }

    // Find chat
    const chat = await Chat.findOne({
      userId,
      _id: chatId,
    });

    if (!chat) {
      return res.json({
        success: false,
        message: "Chat not found",
      });
    }

    /*
     * Build the conversation history BEFORE appending the new prompt, so the
     * model remembers the conversation instead of answering every message in
     * isolation. Generated images are skipped: their content is a URL, which
     * is noise to a text model.
     */
    const history = chat.messages
      .filter((message) => !message.isImage && message.content)
      .slice(-HISTORY_LIMIT)
      .map((message) => ({
        role: message.role === "assistant" ? "assistant" : "user",
        content: message.content,
      }));

    // Save user's message
    chat.messages.push({
      role: "user",
      content: prompt,
      timestamp: Date.now(),
      isImage: false,
    });

    if (chat.name === "New Chat") {
      chat.name = titleFromPrompt(prompt);
    }

    const modelMessages = [...history, { role: "user", content: prompt }];

    /*
     * STREAMING PATH
     *
     * The model needs several seconds to finish a long answer, but the first
     * token arrives in well under a second. Streaming lets the user start
     * reading immediately instead of watching a spinner for the whole reply.
     *
     * Sent as Server-Sent Events; the chat is saved once the stream ends.
     */
    if (wantsStream) {
      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      // Stops nginx and similar proxies from buffering the stream.
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders?.();

      const sendEvent = (payload) => {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      };

      let streamed = "";

      try {
        const stream = await openai.chat.completions.create({
          model: TEXT_MODEL,
          messages: modelMessages,
          stream: true,
        });

        for await (const chunk of stream) {
          const delta = chunk.choices?.[0]?.delta?.content;
          if (delta) {
            streamed += delta;
            sendEvent({ type: "delta", content: delta });
          }
        }
      } catch (error) {
        console.error("Text stream error:", error);
        sendEvent({ type: "error", message: friendlyModelError(error) });
        return res.end();
      }

      if (!streamed) {
        sendEvent({
          type: "error",
          message: "The model returned an empty response. Please try again.",
        });
        return res.end();
      }

      const streamedReply = {
        role: "assistant",
        content: streamed,
        timestamp: Date.now(),
        isImage: false,
      };

      chat.messages.push(streamedReply);

      await Promise.all([
        chat.save(),
        isMaster
          ? Promise.resolve()
          : User.updateOne({ _id: userId }, { $inc: { credits: -1 } }),
      ]);

      sendEvent({ type: "done", reply: streamedReply, chatName: chat.name });
      return res.end();
    }

    // NON-STREAMING PATH (kept for API clients that do not stream)
    const { choices } = await openai.chat.completions.create({
      model: TEXT_MODEL,
      messages: modelMessages,
    });

    const reply = {
      role: "assistant",
      content: choices?.[0]?.message?.content ?? "",
      timestamp: Date.now(),
      isImage: false,
    };

    if (!reply.content) {
      return res.json({
        success: false,
        message: "The model returned an empty response. Please try again.",
      });
    }

    /*
     * Persist before responding. The previous version replied first and saved
     * afterwards, so a failed save left the browser showing a message that no
     * longer existed after a refresh.
     */
    chat.messages.push(reply);

    /*
     * Two independent writes: run them concurrently so the user waits for one
     * database round trip instead of two.
     */
    await Promise.all([
      chat.save(),
      isMaster
        ? Promise.resolve()
        : User.updateOne({ _id: userId }, { $inc: { credits: -1 } }),
    ]);

    res.json({
      success: true,
      reply,
      chatName: chat.name,
    });
  } catch (error) {
    console.error("Text message error:", error);

    // Headers are already out the door on a streamed response.
    if (res.headersSent) {
      res.write(
        `data: ${JSON.stringify({ type: "error", message: friendlyModelError(error) })}\n\n`,
      );
      return res.end();
    }

    res.json({
      success: false,
      message: friendlyModelError(error),
    });
  }
};

// ============================================================
// IMAGE GENERATION MESSAGE CONTROLLER
// ============================================================

export const imageMessageController = async (req, res) => {
  try {
    const userId = req.user._id;
    const isMaster = Boolean(req.user.isMaster);

    // --------------------------------------------------------
    // Check credits (master accounts are exempt)
    // --------------------------------------------------------

    if (!isMaster && req.user.credits < 2) {
      return res.json({
        success: false,
        message: "Not enough credits",
      });
    }

    const { prompt, chatId, isPublished } = req.body;

    // --------------------------------------------------------
    // Validate prompt
    // --------------------------------------------------------

    if (!prompt || !prompt.trim()) {
      return res.json({
        success: false,
        message: "Prompt is required",
      });
    }

    // --------------------------------------------------------
    // Find chat
    // --------------------------------------------------------

    const chat = await Chat.findOne({
      userId,
      _id: chatId,
    });

    if (!chat) {
      return res.json({
        success: false,
        message: "Chat not found",
      });
    }

    // --------------------------------------------------------
    // Save user's image prompt
    // --------------------------------------------------------

    chat.messages.push({
      role: "user",
      content: prompt,
      timestamp: Date.now(),
      isImage: false,
    });

    if (chat.name === "New Chat") {
      chat.name = titleFromPrompt(prompt);
    }

    await chat.save();

    // --------------------------------------------------------
    // Create unique job ID
    // --------------------------------------------------------

    const jobId = crypto.randomUUID();

    // --------------------------------------------------------
    // Create ImageKit AI generation URL
    // --------------------------------------------------------

    const encodedPrompt = encodeURIComponent(prompt.trim());

    // Remove trailing slash if IMAGEKIT_URL_ENDPOINT
    // already contains one.
    const imageKitEndpoint = process.env.IMAGEKIT_URL_ENDPOINT?.replace(
      /\/$/,
      "",
    );

    if (!imageKitEndpoint) {
      throw new Error("IMAGEKIT_URL_ENDPOINT is not configured");
    }

    const generatedImageUrl =
      `${imageKitEndpoint}/ik-genimg-prompt-${encodedPrompt}` +
      `/fastgpt/${Date.now()}.png?tr=w-800,h-800`;

    console.log("----------------------------------------");
    console.log("IMAGE GENERATION STARTED");
    console.log("Job ID:", jobId);
    console.log("Prompt:", prompt);
    console.log("Generated Image URL:", generatedImageUrl);
    console.log("----------------------------------------");

    // --------------------------------------------------------
    // Store job
    // --------------------------------------------------------

    imageJobs.set(jobId, {
      userId: userId.toString(),
      chatId: chatId.toString(),
      generatedImageUrl,
      isPublished: Boolean(isPublished),
      isMaster,
      status: "generating",
    });

    // --------------------------------------------------------
    // Deduct credits immediately
    // --------------------------------------------------------

    if (!isMaster) {
      await User.updateOne({ _id: userId }, { $inc: { credits: -2 } });
    }

    // --------------------------------------------------------
    // Start image generation in background
    // --------------------------------------------------------

    processImageGeneration(jobId);

    // --------------------------------------------------------
    // Immediately respond to frontend
    // --------------------------------------------------------

    return res.json({
      success: true,
      status: "generating",
      jobId,
      chatName: chat.name,
    });
  } catch (error) {
    console.error("----------------------------------------");
    console.error("IMAGE GENERATION ERROR");
    console.error(error);
    console.error("----------------------------------------");

    return res.json({
      success: false,
      message: error.message,
    });
  }
};

// ============================================================
// IMAGE GENERATION PROCESS
// ============================================================

const processImageGeneration = async (jobId) => {
  const job = imageJobs.get(jobId);

  if (!job) {
    console.error(`Image job ${jobId} not found`);

    return;
  }

  try {
    let aiImageResponse = null;
    let imageReady = false;

    // --------------------------------------------------------
    // Poll ImageKit
    //
    // 30 attempts x 3 seconds = approximately 90 seconds
    // --------------------------------------------------------

    const maxAttempts = Math.ceil(120000 / IMAGE_POLL_MS);

    for (let i = 0; i < maxAttempts; i++) {
      console.log(`Image job ${jobId} - Attempt ${i + 1}/${maxAttempts}`);

      /*
       * IMPORTANT:
       *
       * validateStatus: () => true
       *
       * prevents Axios from immediately throwing when ImageKit returns
       * 403/404/etc. This allows us to inspect the actual response.
       */
      aiImageResponse = await axios.get(job.generatedImageUrl, {
        responseType: "arraybuffer",
        validateStatus: () => true,
        timeout: 30000,
      });

      const statusCode = aiImageResponse.status;

      const contentType = aiImageResponse.headers["content-type"];

      const intermediate = aiImageResponse.headers["is-intermediate-response"];

      console.log(`Image job ${jobId} - HTTP Status:`, statusCode);

      console.log(`Image job ${jobId} - Content-Type:`, contentType);

      console.log(`Image job ${jobId} - Intermediate:`, intermediate);

      // ----------------------------------------------------
      // Handle HTTP errors
      // ----------------------------------------------------

      if (statusCode >= 400) {
        let errorData;

        try {
          errorData = Buffer.from(aiImageResponse.data).toString("utf8");
        } catch {
          errorData = "Unable to read ImageKit error response";
        }

        console.error("----------------------------------------");
        console.error("IMAGEKIT ERROR");
        console.error("HTTP Status:", statusCode);
        console.error("Response Headers:");
        console.error(aiImageResponse.headers);
        console.error("Response Body:");
        console.error(errorData);
        console.error("Generated URL:");
        console.error(job.generatedImageUrl);
        console.error("----------------------------------------");

        throw new Error(`ImageKit returned HTTP ${statusCode}: ${errorData}`);
      }

      // ----------------------------------------------------
      // Check if ImageKit is still generating
      // ----------------------------------------------------

      if (intermediate === "true") {
        console.log(`Image job ${jobId} is still generating...`);

        // Check again shortly.
        await new Promise((resolve) => setTimeout(resolve, IMAGE_POLL_MS));

        continue;
      }

      // ----------------------------------------------------
      // Check if final image is available
      // ----------------------------------------------------

      if (contentType && contentType.startsWith("image/")) {
        console.log(`Image job ${jobId} - FINAL IMAGE READY`);

        imageReady = true;

        break;
      }

      // ----------------------------------------------------
      // Unexpected response
      // ----------------------------------------------------

      console.log(`Image job ${jobId} returned an unexpected response`);

      await new Promise((resolve) => setTimeout(resolve, IMAGE_POLL_MS));
    }

    // --------------------------------------------------------
    // Image generation timed out
    // --------------------------------------------------------

    if (!aiImageResponse || !imageReady) {
      console.error(`Image job ${jobId} timed out`);

      imageJobs.set(jobId, {
        ...job,
        status: "failed",
        message: "Image generation timed out after 2 minutes",
      });

      scheduleJobCleanup(jobId);

      // Refund credits (nothing was charged to a master account)
      if (!job.isMaster) {
        await User.updateOne({ _id: job.userId }, { $inc: { credits: 2 } });
      }

      return;
    }

    // --------------------------------------------------------
    // Convert final image to Base64
    // --------------------------------------------------------

    const contentType = aiImageResponse.headers["content-type"];

    const extension =
      contentType === "image/jpeg"
        ? "jpg"
        : contentType === "image/webp"
          ? "webp"
          : "png";

    const base64Image =
      `data:${contentType};base64,` +
      Buffer.from(aiImageResponse.data).toString("base64");

    // --------------------------------------------------------
    // Upload FINAL image to ImageKit Media Library
    // --------------------------------------------------------

    console.log(`Image job ${jobId} - Uploading final image to ImageKit...`);

    const uploadResponse = await imagekit.upload({
      file: base64Image,
      fileName: `${Date.now()}.${extension}`,
      folder: "fastgpt",
    });

    console.log(`Image job ${jobId} - ImageKit upload successful`);

    console.log("Uploaded image URL:", uploadResponse.url);

    // --------------------------------------------------------
    // Find chat again
    // --------------------------------------------------------

    const chat = await Chat.findOne({
      _id: job.chatId,
      userId: job.userId,
    });

    if (!chat) {
      throw new Error("Chat not found while saving generated image");
    }

    // --------------------------------------------------------
    // Create assistant reply
    // --------------------------------------------------------

    const reply = {
      role: "assistant",
      content: uploadResponse.url,
      timestamp: Date.now(),
      isImage: true,
      isPublished: job.isPublished,
    };

    // --------------------------------------------------------
    // Save generated image message
    // --------------------------------------------------------

    chat.messages.push(reply);

    await chat.save();

    // --------------------------------------------------------
    // Mark job as completed
    // --------------------------------------------------------

    imageJobs.set(jobId, {
      ...job,
      status: "completed",
      imageUrl: uploadResponse.url,
      reply,
    });

    scheduleJobCleanup(jobId);

    console.log("----------------------------------------");
    console.log(`IMAGE JOB ${jobId} COMPLETED SUCCESSFULLY`);
    console.log("----------------------------------------");
  } catch (error) {
    // ========================================================
    // IMAGE GENERATION FAILED
    // ========================================================

    console.error("----------------------------------------");
    console.error(`IMAGE JOB ${jobId} FAILED`);
    console.error("----------------------------------------");

    console.error("Error message:");
    console.error(error.message);

    // --------------------------------------------------------
    // Print Axios-specific information
    // --------------------------------------------------------

    if (error.response) {
      console.error("HTTP status:", error.response.status);

      console.error("Response headers:", error.response.headers);

      try {
        console.error(
          "Response body:",
          Buffer.from(error.response.data).toString("utf8"),
        );
      } catch {
        console.error("Response body:", error.response.data);
      }
    }

    // --------------------------------------------------------
    // Print the generated ImageKit URL
    // --------------------------------------------------------

    console.error("Generated ImageKit URL:", job.generatedImageUrl);

    console.error("----------------------------------------");

    // --------------------------------------------------------
    // Mark job as failed
    // --------------------------------------------------------

    imageJobs.set(jobId, {
      ...job,
      status: "failed",
      message: error.message,
    });

    scheduleJobCleanup(jobId);

    // --------------------------------------------------------
    // Refund credits
    // --------------------------------------------------------

    try {
      if (!job.isMaster) {
        await User.updateOne({ _id: job.userId }, { $inc: { credits: 2 } });
        console.log(`Refunded 2 credits for failed job ${jobId}`);
      }
    } catch (refundError) {
      console.error("Credit refund failed:", refundError.message);
    }
  }
};

// ============================================================
// IMAGE STATUS CONTROLLER
// ============================================================

export const imageStatusController = async (req, res) => {
  try {
    const userId = req.user._id;
    const { jobId } = req.params;

    // --------------------------------------------------------
    // Find job
    // --------------------------------------------------------

    const job = imageJobs.get(jobId);

    if (!job) {
      return res.json({
        success: false,
        message: "Image job not found",
      });
    }

    // --------------------------------------------------------
    // Verify job ownership
    // --------------------------------------------------------

    if (job.userId !== userId.toString()) {
      return res.json({
        success: false,
        message: "Unauthorized",
      });
    }

    // --------------------------------------------------------
    // Generation still in progress
    // --------------------------------------------------------

    if (job.status === "generating") {
      return res.json({
        success: true,
        status: "generating",
      });
    }

    // --------------------------------------------------------
    // Generation failed
    // --------------------------------------------------------

    if (job.status === "failed") {
      return res.json({
        success: false,
        status: "failed",
        message: job.message,
      });
    }

    // --------------------------------------------------------
    // Generation completed
    // --------------------------------------------------------

    if (job.status === "completed") {
      return res.json({
        success: true,
        status: "completed",
        imageUrl: job.imageUrl,
        reply: job.reply,
      });
    }

    // --------------------------------------------------------
    // Unknown status
    // --------------------------------------------------------

    return res.json({
      success: false,
      status: "unknown",
      message: "Unknown image job status",
    });
  } catch (error) {
    console.error("Image status error:", error);

    return res.json({
      success: false,
      message: error.message,
    });
  }
};

//API to get published images
export const getPublishedImages = async (req, res) => {
  try {
    const publishedImageMessages = await Chat.aggregate([
      { $unwind: "$messages" },
      {
        $match: {
          "messages.isImage": true,
          "messages.isPublished": true,
        },
      },
      { $sort: { "messages.timestamp": -1 } },
      {
        $project: {
          _id: 0,
          imageUrl: "$messages.content",
          userName: "$userName",
        },
      },
    ]);

    res.json({ success: true, images: publishedImageMessages });
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
};
