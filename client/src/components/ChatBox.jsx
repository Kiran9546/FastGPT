import React, { useEffect, useRef, useState } from "react";
import { useAppContext } from "../context/AppContext";
import { assets } from "../assets/assets";
import Message from "./Message";
import toast from "react-hot-toast";

/*
 * Image polling.
 *
 * The old client waited a full 3s BEFORE its first check and then polled every
 * 3s, so a finished image could sit ready for up to 6s before appearing. It
 * now checks straight away and polls more tightly.
 */
const IMAGE_POLL_INTERVAL = 1500;
const IMAGE_POLL_ATTEMPTS = Math.ceil(150000 / IMAGE_POLL_INTERVAL);

const SUGGESTIONS = [
  "Explain closures in JavaScript",
  "Write a REST API in Express",
  "Summarise this in three bullet points",
  "Ideas for a weekend project",
];

const ChatBox = () => {
  const containerRef = useRef(null);

  // Lets an unmount cancel an in-flight image poll instead of leaking it.
  const pollingRef = useRef(true);

  const { selectedChat, theme, user, axios, token, setUser, fetchUserChats } =
    useAppContext();

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);

  const [prompt, setPrompt] = useState("");
  const [mode, setMode] = useState("text");
  const [isPublished, setIsPublished] = useState(false);

  // Text of the reply currently arriving token by token.
  const [streamingText, setStreamingText] = useState("");

  // Seconds spent waiting, so a slow image does not look frozen.
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    pollingRef.current = true;
    return () => {
      pollingRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!loading) {
      setElapsed(0);
      return;
    }
    const started = Date.now();
    const timer = setInterval(
      () => setElapsed(Math.floor((Date.now() - started) / 1000)),
      1000,
    );
    return () => clearInterval(timer);
  }, [loading]);

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /*
   * Reads the Server-Sent Events stream from /api/message/text and appends
   * each delta as it arrives, so the answer appears while it is generated.
   * Uses fetch because axios cannot expose a streaming body in the browser.
   */
  const streamText = async (promptCopy) => {
    const response = await fetch(
      `${axios.defaults.baseURL}/api/message/text`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: token,
        },
        body: JSON.stringify({
          chatId: selectedChat._id,
          prompt: promptCopy,
          stream: true,
        }),
      },
    );

    if (!response.ok || !response.body) {
      throw new Error(`Server responded with ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let finalReply = null;
    let accumulated = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // SSE frames are separated by a blank line.
      const frames = buffer.split("\n\n");
      buffer = frames.pop() || "";

      for (const frame of frames) {
        const line = frame.split("\n").find((l) => l.startsWith("data:"));
        if (!line) continue;

        let event;
        try {
          event = JSON.parse(line.slice(5).trim());
        } catch {
          continue;
        }

        if (event.type === "delta") {
          accumulated += event.content;
          setStreamingText(accumulated);
        } else if (event.type === "done") {
          finalReply = event.reply;
        } else if (event.type === "error") {
          throw new Error(event.message);
        }
      }
    }

    return finalReply;
  };

  /*
   * The image endpoint returns immediately with a job id: generation happens
   * in the background on the server. Without this polling the client pushed
   * an undefined reply into the message list and the UI crashed.
   */
  const waitForImage = async (jobId) => {
    for (let attempt = 0; attempt < IMAGE_POLL_ATTEMPTS; attempt++) {
      // Check immediately on the first pass rather than sleeping first.
      if (attempt > 0) await sleep(IMAGE_POLL_INTERVAL);

      if (!pollingRef.current) return null;

      const { data } = await axios.get(`/api/message/image/status/${jobId}`, {
        headers: { Authorization: token },
      });

      if (data.status === "completed") {
        return (
          data.reply || {
            role: "assistant",
            content: data.imageUrl,
            timestamp: Date.now(),
            isImage: true,
          }
        );
      }

      if (data.status === "failed") {
        throw new Error(data.message || "Image generation failed");
      }
    }

    throw new Error("Image generation timed out. Please try again.");
  };

  const onSubmit = async (e) => {
    e.preventDefault();

    if (loading) return;
    if (!user) return toast("Login to send messages");

    const promptCopy = prompt.trim();

    if (!promptCopy) return;

    if (!selectedChat?._id) {
      return toast.error("Select or create a chat first");
    }

    const creditCost = mode === "image" ? 2 : 1;

    // Master accounts never spend credits, so the balance check is skipped.
    if (!user.isMaster && (user.credits ?? 0) < creditCost) {
      return toast.error(
        `You need ${creditCost} credit${creditCost > 1 ? "s" : ""} for this. Purchase more from the Credits page.`,
      );
    }

    setLoading(true);
    setPrompt("");

    setMessages((prev) => [
      ...prev,
      {
        role: "user",
        content: promptCopy,
        timestamp: Date.now(),
        isImage: false,
      },
    ]);

    try {
      let reply;

      if (mode === "text") {
        reply = await streamText(promptCopy);
      } else {
        const { data } = await axios.post(
          "/api/message/image",
          { chatId: selectedChat._id, prompt: promptCopy, isPublished },
          { headers: { Authorization: token } },
        );

        if (!data.success) {
          toast.error(data.message);
          // Give the prompt back so it is not lost.
          setPrompt(promptCopy);
          setMessages((prev) => prev.slice(0, -1));
          return;
        }

        reply = await waitForImage(data.jobId);
      }

      if (!reply) return;

      setStreamingText("");
      setMessages((prev) => [...prev, reply]);
      if (!user.isMaster) {
        setUser((prev) => ({ ...prev, credits: prev.credits - creditCost }));
      }

      // Refresh the sidebar so the renamed chat and its timestamp show up.
      fetchUserChats();
    } catch (error) {
      const message =
        error.response?.data?.message || error.message || "Something went wrong";
      toast.error(message);
      setPrompt(promptCopy);
      setMessages((prev) => prev.slice(0, -1));
      setStreamingText("");
    } finally {
      setLoading(false);
      setStreamingText("");
    }
  };

  const onKeyDown = (e) => {
    // Enter sends, Shift+Enter inserts a newline.
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSubmit(e);
    }
  };

  useEffect(() => {
    if (selectedChat) {
      setMessages(selectedChat.messages);
    } else {
      setMessages([]);
    }
  }, [selectedChat]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    requestAnimationFrame(() => {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    });
  }, [messages, loading, streamingText]);

  const disabled = loading || !selectedChat;

  return (
    <div className="m-5 flex flex-1 flex-col justify-between max-md:mt-14 md:m-10 xl:mx-30 2xl:pr-40">
      {/* Chat messages */}
      <div ref={containerRef} className="mb-5 flex-1 overflow-y-auto">
        {messages.length === 0 && (
          <div className="text-primary flex h-full flex-col items-center justify-center gap-2">
            <img
              src={theme === "dark" ? assets.logo_full : assets.logo_full_dark}
              alt="FastGPT"
              className="w-full max-w-56 sm:max-w-68"
            />
            <p className="mt-5 text-center text-4xl text-gray-400 sm:text-6xl dark:text-white">
              Ask me anything.
            </p>

            <div className="mt-8 flex max-w-xl flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setPrompt(suggestion)}
                  className="cursor-pointer rounded-full border border-gray-300 px-3.5 py-1.5 text-xs text-gray-600 transition-colors hover:border-purple-400 hover:text-purple-600 dark:border-white/15 dark:text-[#B1A6C0] dark:hover:border-purple-400 dark:hover:text-white"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message, index) => (
          <Message key={`${message.timestamp}-${index}`} message={message} />
        ))}

        {/* Live reply: partial text once it starts arriving, dots before that */}
        {loading &&
          (streamingText ? (
            <Message
              message={{
                role: "assistant",
                content: streamingText,
                timestamp: Date.now(),
                isImage: false,
              }}
              streaming
            />
          ) : (
            <div className="my-4 flex items-center gap-3">
              <img
                src={assets.logo}
                alt=""
                className="w-8 shrink-0 rounded-full"
              />
              <div className="bg-primary/20 flex items-center gap-2 rounded-2xl rounded-tl-sm border border-[#80609F]/30 px-4 py-3 dark:bg-[#57317C]/30">
                <div className="loader flex items-center gap-1.5">
                  <div className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-500 dark:bg-white"></div>
                  <div className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-500 dark:bg-white"></div>
                  <div className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-500 dark:bg-white"></div>
                </div>
                {mode === "image" && (
                  <span className="text-xs text-gray-500 dark:text-[#B1A6C0]">
                    Generating your image
                    {elapsed > 0 && ` - ${elapsed}s`}
                    ... this usually takes about a minute.
                  </span>
                )}
              </div>
            </div>
          ))}
      </div>

      {mode === "image" && (
        <label className="mx-auto mb-3 inline-flex cursor-pointer items-center gap-2 text-sm">
          <p className="text-xs">Publish Generated Image to Community</p>
          <input
            type="checkbox"
            className="cursor-pointer"
            checked={isPublished}
            onChange={(e) => setIsPublished(e.target.checked)}
          />
        </label>
      )}

      {/* Prompt input box */}
      <form
        onSubmit={onSubmit}
        className="bg-primary/20 border-primary mx-auto flex w-full max-w-2xl items-end gap-3 rounded-3xl border p-2.5 pl-4 shadow-sm dark:border-[#80609F]/30 dark:bg-[#583C79]/30"
      >
        <select
          onChange={(e) => setMode(e.target.value)}
          value={mode}
          disabled={loading}
          className="mb-1.5 cursor-pointer bg-transparent pr-2 text-sm outline-none disabled:cursor-not-allowed"
        >
          <option className="dark:bg-purple-900" value="text">
            Text
          </option>
          <option className="dark:bg-purple-900" value="image">
            Image
          </option>
        </select>

        <textarea
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={onKeyDown}
          value={prompt}
          rows={1}
          disabled={disabled}
          placeholder={
            selectedChat
              ? "Type your prompt here..."
              : "Create a chat to get started"
          }
          className="max-h-40 min-h-6 w-full flex-1 resize-none bg-transparent py-1.5 text-sm outline-none disabled:cursor-not-allowed"
        />

        <button
          type="submit"
          disabled={disabled || !prompt.trim()}
          aria-label={loading ? "Generating response" : "Send message"}
          className="mb-0.5 shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
        >
          <img
            src={loading ? assets.stop_icon : assets.send_icon}
            className="w-8"
            alt=""
          />
        </button>
      </form>

      <p className="mt-2 text-center text-[11px] text-gray-400 dark:text-[#B1A6C0]">
        {user?.isMaster
          ? "Master account - unlimited credits, nothing is deducted."
          : `Text replies cost 1 credit, images cost 2. You have ${user?.credits ?? 0} credits left.`}
      </p>
    </div>
  );
};

export default ChatBox;
