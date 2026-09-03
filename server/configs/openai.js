import OpenAI from "openai";
import dotenv from "dotenv";

dotenv.config();

/*
 * Gemini is used through its OpenAI-compatible endpoint.
 *
 * maxRetries is lowered from the SDK default of 2: when a model is rate
 * limited the SDK silently retries with backoff, which turns a fast failure
 * into a multi-second one (measured: 376ms -> 2102ms) and hides the real
 * cause from the user. One retry still absorbs a transient blip.
 *
 * timeout stops a stalled request from hanging the chat indefinitely.
 */
const openai = new OpenAI({
  apiKey: process.env.GEMINI_API_KEY,
  baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
  maxRetries: 1,
  timeout: 60000,
});

export default openai;
