import OpenAI from "openai";
import { config } from "./env.js";

/*
 * Gemini is used through its OpenAI-compatible endpoint. The key only ever
 * lives here, on the server.
 *
 * maxRetries is lowered from the SDK default of 2: when a model is rate
 * limited the SDK silently retries with backoff, which turns a fast failure
 * into a multi-second one and hides the real cause. One retry still absorbs
 * a transient blip. timeout stops a stalled request from hanging the chat.
 */
const openai = new OpenAI({
  apiKey: config.geminiApiKey,
  baseURL: config.geminiBaseUrl,
  maxRetries: 1,
  timeout: 60000,
});

export default openai;
