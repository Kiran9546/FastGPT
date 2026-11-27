import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAppContext } from "../context/AppContext";
import { assets } from "../assets/assets";
import { authHeader } from "../lib/auth";
import { prefersReducedMotion } from "../fx/motion";
import Message from "./Message";
import Menu from "./ui/Menu";
import Dialog from "./ui/Dialog";
import toast from "react-hot-toast";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChatIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  ExportIcon,
  FileTextIcon,
  FlowIcon,
  GlobeIcon,
  HistoryIcon,
  ImageIcon,
  KeyboardIcon,
  MoreIcon,
  PencilIcon,
  PinIcon,
  SparkIcon,
  StopIcon,
} from "./fx/Icons";

/*
 * Image polling. The first check happens immediately, then every 1.5s.
 */
const IMAGE_POLL_INTERVAL = 1500;
const IMAGE_POLL_ATTEMPTS = Math.ceil(150000 / IMAGE_POLL_INTERVAL);

const TEXT_PROMPT_MAX = 8000;
const IMAGE_PROMPT_MAX = 1000;
// Shown to the user; the server decides the real cost.
const COSTS = { text: 1, image: 2 };

const isMac =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad/.test(navigator.platform);
const MOD = isMac ? "Cmd" : "Ctrl";

/*
 * Starting points for a new conversation. Each one is a real prompt that is
 * placed in the composer for the user to adjust and send.
 */
const TEXT_SUGGESTIONS = [
  {
    icon: SparkIcon,
    title: "Explain a programming concept",
    prompt:
      "Explain how closures work in JavaScript, with a short example and a common pitfall.",
  },
  {
    icon: ChatIcon,
    title: "Help me debug this code",
    prompt:
      "Help me debug this code. Here is what it should do, what happens instead, and the code:\n\n",
  },
  {
    icon: FlowIcon,
    title: "Create a project plan",
    prompt:
      "Create a step-by-step development plan for a to-do app built with React and Node.js, split into milestones.",
  },
  {
    icon: FileTextIcon,
    title: "Write professional content",
    prompt:
      "Write a short, professional email asking my team for project status updates by Friday.",
  },
  {
    icon: HistoryIcon,
    title: "Explain a topic step by step",
    prompt:
      "Explain step by step how HTTPS keeps data private between my browser and a website.",
  },
  {
    icon: ImageIcon,
    title: "Generate an image",
    prompt:
      "A cozy reading nook beside a rainy window, warm lamp light, realistic style",
    mode: "image",
  },
];

const IMAGE_SUGGESTIONS = [
  {
    title: "Nature",
    prompt:
      "A misty pine forest at sunrise, golden light through the trees, realistic style",
  },
  {
    title: "Workspace",
    prompt:
      "A minimal desk setup with a laptop, plants and soft morning light, photorealistic",
  },
  {
    title: "Illustration",
    prompt: "A watercolour illustration of a city street in the rain at dusk",
  },
  {
    title: "Product shot",
    prompt:
      "A studio product photo of a ceramic coffee mug on a pastel background",
  },
];

const SHORTCUTS = [
  ["Enter", "Send message"],
  ["Shift + Enter", "New line"],
  ["Esc", "Stop generating"],
  ["/", "Focus the message box"],
  [`${MOD} + Shift + O`, "New chat"],
  [`${MOD} + B`, "Show or hide the sidebar"],
  ["F2 / Delete", "Rename or delete the focused chat"],
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// How close to the end (px) still counts as "reading the latest message".
const FOLLOW_THRESHOLD = 80;

const chatTitle = (chat) => {
  if (!chat) return "New Chat";
  if (chat.name === "New Chat" && chat.messages?.length) {
    return chat.messages[0].content.slice(0, 60);
  }
  return chat.name;
};

/* ------------------------------------------------------------ export */

const saved = (messages) => messages.filter((m) => !m._failed);

const asMarkdown = (title, messages) => {
  const lines = [`# ${title}`, ""];
  for (const m of saved(messages)) {
    const who = m.role === "user" ? "You" : "FastGPT";
    lines.push(`### ${who} - ${new Date(m.timestamp).toLocaleString()}`, "");
    lines.push(m.isImage ? `![Generated image](${m.content})` : m.content, "");
  }
  return lines.join("\n");
};

const asText = (title, messages) => {
  const lines = [title, "=".repeat(Math.min(title.length, 60)), ""];
  for (const m of saved(messages)) {
    const who = m.role === "user" ? "You" : "FastGPT";
    lines.push(`${who} (${new Date(m.timestamp).toLocaleString()}):`);
    lines.push(m.isImage ? `[Generated image] ${m.content}` : m.content, "");
  }
  return lines.join("\n");
};

const download = (title, content, extension, type) => {
  const blob = new Blob([content], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);
  a.href = url;
  a.download = `${slug || "conversation"}.${extension}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/* ------------------------------------------------------------ pieces */

/* While an image job runs on the server. Shows real elapsed time only. */
const ImagePending = ({ elapsed }) => (
  <div className="animate-msg-left flex gap-3 py-3 sm:gap-4">
    <img
      src={assets.logo}
      alt=""
      className="mt-0.5 h-7 w-7 shrink-0 rounded-lg"
    />
    <div className="w-full max-w-md">
      <div className="image-pending border-ws-line grid aspect-square w-full place-items-center rounded-xl border">
        <div className="bg-ws-raised/90 relative z-10 flex items-center gap-3 rounded-xl px-4 py-3 shadow-[var(--e2)]">
          <span className="spinner text-brand-blue" aria-hidden="true" />
          <div>
            <p className="text-sm font-medium">Generating your image</p>
            <p className="text-ws-muted text-xs">
              {elapsed > 0 ? `${elapsed}s elapsed` : "Starting"} - usually about
              a minute
            </p>
          </div>
        </div>
      </div>
    </div>
  </div>
);

const ThinkingIndicator = () => (
  <div className="animate-msg-left flex gap-3 py-3 sm:gap-4">
    <img src={assets.logo} alt="" className="h-7 w-7 shrink-0 rounded-lg" />
    <div className="text-ws-muted flex h-7 items-center gap-1.5">
      <span className="typing-dot" />
      <span className="typing-dot" />
      <span className="typing-dot" />
    </div>
  </div>
);

const Welcome = ({ mode, onPick }) => (
  <div
    data-welcome
    className="my-auto flex flex-col items-center py-8 text-center"
  >
    <img
      src={assets.logo}
      alt=""
      className="h-12 w-12 rounded-2xl shadow-[0_12px_28px_-12px_rgba(116,102,247,0.7)]"
    />
    <h1 className="mt-5 text-2xl font-semibold tracking-tight sm:text-3xl">
      {mode === "image"
        ? "What should we create?"
        : "How can I help you today?"}
    </h1>
    <p
      key={`intro-${mode}`}
      className="animate-fade-up text-ws-muted mt-2 max-w-lg text-sm leading-relaxed"
    >
      {mode === "image"
        ? "Describe a scene, a style and the lighting. FastGPT generates the image and saves it to your library."
        : "Ask questions, work through code, draft writing or plan a project. Switch to Image mode below to create pictures."}
    </p>

    <ul
      className="text-ws-muted mt-5 flex flex-wrap justify-center gap-x-5 gap-y-1.5 text-xs"
      aria-label="What FastGPT can do"
    >
      <li className="flex items-center gap-1.5">
        <ChatIcon size={13} /> Text replies - 1 credit
      </li>
      <li className="flex items-center gap-1.5">
        <ImageIcon size={13} /> Images - 2 credits
      </li>
      <li className="flex items-center gap-1.5">
        <HistoryIcon size={13} /> Every chat is saved
      </li>
    </ul>

    {mode === "image" ? (
      <div
        key="image"
        className="mt-8 grid w-full max-w-2xl gap-2.5 sm:grid-cols-2"
      >
        {IMAGE_SUGGESTIONS.map((item, i) => (
          <button
            key={item.title}
            type="button"
            onClick={() => onPick(item.prompt, "image")}
            className="animate-fade-up border-ws-line bg-ws-raised hover:border-brand-blue/40 hover:bg-ws-accent-soft flex cursor-pointer flex-col gap-1 rounded-xl border px-4 py-3 text-left transition-colors active:scale-[0.99]"
            style={{ animationDelay: `${60 + i * 45}ms` }}
          >
            <span className="flex items-center gap-2 text-sm font-medium">
              <ImageIcon size={14} className="text-brand-blue" />
              {item.title}
            </span>
            <span className="text-ws-muted line-clamp-2 text-xs leading-relaxed">
              {item.prompt}
            </span>
          </button>
        ))}
      </div>
    ) : (
      <div
        key="text"
        className="mt-8 grid w-full max-w-2xl gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
      >
        {TEXT_SUGGESTIONS.map(({ icon, title, prompt, mode: itemMode }, i) => {
          const Icon = icon;
          return (
            <button
              key={title}
              type="button"
              onClick={() => onPick(prompt, itemMode || "text")}
              className="animate-fade-up border-ws-line bg-ws-raised hover:border-ws-line-strong hover:bg-ws-accent-soft flex cursor-pointer flex-col gap-1.5 rounded-xl border px-3.5 py-3 text-left transition-colors active:scale-[0.99]"
              style={{ animationDelay: `${60 + i * 45}ms` }}
            >
              <span className="flex items-center gap-2 text-sm font-medium">
                <Icon
                  size={14}
                  className={
                    itemMode === "image" ? "text-brand-blue" : "text-ws-accent"
                  }
                />
                {title}
              </span>
              <span className="text-ws-muted line-clamp-2 text-xs leading-relaxed">
                {prompt.trim()}
              </span>
            </button>
          );
        })}
      </div>
    )}
  </div>
);

const ChatHeader = ({
  chat,
  title,
  busy,
  onRename,
  menuItems,
  credits,
  sidebarCollapsed,
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);

  const start = () => {
    setDraft(title);
    setEditing(true);
  };

  const save = async () => {
    const name = draft.trim().replace(/\s+/g, " ");
    if (!name || name === title) return setEditing(false);
    setSaving(true);
    const ok = await onRename(name);
    setSaving(false);
    if (ok) setEditing(false);
  };

  return (
    <header
      className={`border-ws-line flex h-14 shrink-0 items-center gap-2 border-b pr-3 pl-16 sm:pr-4 ${
        sidebarCollapsed ? "md:pl-16" : "md:pl-6"
      }`}
    >
      <div className="min-w-0 flex-1">
        {editing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
            className="flex items-center gap-1"
          >
            <input
              autoFocus
              value={draft}
              maxLength={120}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
              aria-label="Conversation name"
              className="border-ws-line-strong bg-ws-raised focus:border-brand/60 h-8 w-full max-w-md rounded-lg border px-2.5 text-sm outline-none"
            />
            <button
              type="submit"
              disabled={saving}
              aria-label="Save name"
              className="icon-btn h-8 w-8"
            >
              {saving ? <span className="spinner" /> : <CheckIcon size={16} />}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              aria-label="Cancel"
              className="icon-btn h-8 w-8"
            >
              <CloseIcon size={16} />
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={start}
            disabled={!chat || busy}
            aria-label={`Rename conversation: ${title}`}
            className="group hover:bg-ws-accent-soft -ml-2 flex max-w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-left transition-colors disabled:cursor-default disabled:hover:bg-transparent"
          >
            {chat?.pinned && (
              <PinIcon size={13} className="text-ws-accent shrink-0" />
            )}
            <span className="truncate text-sm font-medium">{title}</span>
            {chat && !busy && (
              <PencilIcon
                size={14}
                className="text-ws-muted shrink-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
              />
            )}
          </button>
        )}
      </div>

      {credits}

      <Menu
        label="Conversation options"
        tip="Options"
        items={menuItems}
        buttonClassName="icon-btn h-9 w-9"
      >
        <MoreIcon size={18} />
      </Menu>
    </header>
  );
};

/* ------------------------------------------------------------ chat */

const ChatBox = ({ sidebarCollapsed = false }) => {
  const containerRef = useRef(null);
  const contentRef = useRef(null);
  const textareaRef = useRef(null);
  const abortRef = useRef(null);
  // Everything received so far for the live reply...
  const partialRef = useRef("");
  // ...and how much of it is on screen (see pumpStream).
  const shownRef = useRef(0);
  const streamFrameRef = useRef(0);
  // Whether the view follows new content (the reader is at the bottom).
  const followRef = useRef(true);
  const lastScrollTopRef = useRef(0);
  // Blocks a second submit before React has re-rendered (double Enter).
  const sendingRef = useRef(false);
  // Lets an unmount cancel an in-flight image poll instead of leaking it.
  const pollingRef = useRef(true);

  const {
    selectedChat,
    setSelectedChat,
    setChats,
    user,
    axios,
    token,
    fetchUserChats,
    syncCredits,
  } = useAppContext();

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState(null); // "text" | "image" while waiting
  const [canStop, setCanStop] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [mode, setMode] = useState("text");
  const [isPublished, setIsPublished] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [atBottom, setAtBottom] = useState(true);
  const [busyMessageId, setBusyMessageId] = useState(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const chatId = selectedChat?._id;
  const serverMessages = selectedChat?.messages;

  /*
   * Streamed text arrives in uneven bursts (a few characters, then a whole
   * sentence). Instead of rendering each burst as it lands, the visible text
   * catches up with what has arrived once per animation frame, a fraction of
   * the backlog at a time. The reply flows at an even pace, and Markdown is
   * parsed at most once per frame however fast tokens come in.
   */
  const stopStreamPump = useCallback(() => {
    cancelAnimationFrame(streamFrameRef.current);
    streamFrameRef.current = 0;
  }, []);

  const pumpStream = useCallback(() => {
    if (streamFrameRef.current) return;
    const instant = prefersReducedMotion();
    const tick = () => {
      const full = partialRef.current;
      const backlog = full.length - shownRef.current;
      if (backlog <= 0) {
        streamFrameRef.current = 0;
        return;
      }
      shownRef.current = instant
        ? full.length
        : shownRef.current + Math.max(3, Math.ceil(backlog / 6));
      setStreamingText(full.slice(0, shownRef.current));
      streamFrameRef.current = requestAnimationFrame(tick);
    };
    streamFrameRef.current = requestAnimationFrame(tick);
  }, []);

  useEffect(() => {
    pollingRef.current = true;
    return () => {
      pollingRef.current = false;
      abortRef.current?.abort();
      stopStreamPump();
    };
  }, [stopStreamPump]);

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

  // Grow the composer with its content.
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [prompt]);

  /*
   * Show the server's copy of the conversation whenever it changes. Renaming
   * or pinning keeps the same messages array, so local state (a failed
   * prompt waiting for Retry, for example) is not thrown away.
   */
  useEffect(() => {
    setMessages(serverMessages || []);
  }, [chatId, serverMessages]);

  /* ---------------------------------------------------------- network */

  /*
   * Reads the Server-Sent Events stream from /api/message/text. Uses fetch
   * because axios cannot expose a streaming body in the browser.
   */
  const streamText = async (body) => {
    const controller = new AbortController();
    abortRef.current = controller;
    partialRef.current = "";
    shownRef.current = 0;
    setCanStop(true);

    const response = await fetch(`${axios.defaults.baseURL}/api/message/text`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: authHeader(token),
      },
      body: JSON.stringify({ chatId: selectedChat._id, stream: true, ...body }),
      signal: controller.signal,
    });

    if (!response.ok || !response.body) {
      let message = `Request failed (${response.status})`;
      try {
        message = (await response.json()).message || message;
      } catch {
        /* not JSON */
      }
      throw new Error(message);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let final = null;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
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
          partialRef.current += event.content;
          pumpStream();
        } else if (event.type === "done") {
          final = event;
        } else if (event.type === "error") {
          throw new Error(event.message);
        }
      }
    }

    if (!final)
      throw new Error("The connection closed before the reply finished.");
    return final;
  };

  const waitForImage = async (jobId) => {
    for (let attempt = 0; attempt < IMAGE_POLL_ATTEMPTS; attempt++) {
      if (attempt > 0) await sleep(IMAGE_POLL_INTERVAL);
      if (!pollingRef.current) return null;

      const { data } = await axios.get(`/api/message/image/status/${jobId}`);
      if (data.status === "completed") {
        syncCredits(data.credits);
        return data.reply;
      }
      if (data.status === "failed") {
        syncCredits(data.credits);
        const error = new Error(data.message || "Image generation failed");
        error.persisted = true;
        throw error;
      }
    }
    const error = new Error("Image generation timed out. Please try again.");
    error.persisted = true;
    throw error;
  };

  /* ---------------------------------------------------------- helpers */

  const hasCredits = (cost) => user?.isMaster || (user?.credits ?? 0) >= cost;
  const focusComposer = () =>
    requestAnimationFrame(() => textareaRef.current?.focus());

  const stoppedReply = (content) => ({
    role: "assistant",
    content,
    timestamp: Date.now(),
    isImage: false,
    stopped: true,
  });

  // Last user prompt and everything after it (what "edit" replaces).
  const lastPromptIndex = (list) => {
    for (let i = list.length - 1; i >= 0; i--)
      if (list[i].role === "user") return i;
    return -1;
  };

  // Updates one saved message here and in the cached chat list.
  const patchMessage = (messageId, change) => {
    const apply = (list) =>
      list.map((m) => (m._id === messageId ? { ...m, ...change } : m));
    setMessages(apply);
    setChats((prev) =>
      prev.map((c) =>
        c._id === chatId ? { ...c, messages: apply(c.messages) } : c,
      ),
    );
  };

  /* ---------------------------------------------------------- sending */

  /*
   * Sends a prompt in text or image mode.
   *   editLast  - replace the latest prompt (and its reply) on the server
   *   fromComposer - give the text back to the composer if the user stops
   */
  const send = async (
    text,
    sendMode,
    { editLast = false, fromComposer = false } = {},
  ) => {
    if (sendingRef.current || loading) return;
    if (!user) return toast("Sign in to send messages");
    if (!selectedChat?._id) return toast.error("Select or create a chat first");

    const promptText = text.trim();
    if (!promptText) return;

    const max = sendMode === "image" ? IMAGE_PROMPT_MAX : TEXT_PROMPT_MAX;
    if (promptText.length > max) {
      return toast.error(
        `Prompts can be up to ${max.toLocaleString()} characters in ${sendMode} mode.`,
      );
    }
    // A hint only - the server makes the real decision atomically.
    if (!hasCredits(COSTS[sendMode])) {
      return toast.error(
        `You need ${COSTS[sendMode]} credit${COSTS[sendMode] > 1 ? "s" : ""} for this. You can buy more on the Credits page.`,
      );
    }

    sendingRef.current = true;
    setLoading(true);
    setPending(sendMode);
    followRef.current = true;
    setAtBottom(true);
    if (fromComposer) setPrompt("");

    // Editing replaces the latest exchange; keep it to restore on failure.
    let replaced = [];
    setMessages((prev) => {
      const base = editLast
        ? prev.slice(0, Math.max(0, lastPromptIndex(prev)))
        : prev;
      replaced = editLast ? prev.slice(base.length) : [];
      return [
        ...base,
        {
          role: "user",
          content: promptText,
          timestamp: Date.now(),
          isImage: false,
          _local: true,
        },
      ];
    });

    const markFailed = (message, retryEditLast) =>
      setMessages((prev) => {
        const next = prev.slice();
        const index = lastPromptIndex(next);
        if (index >= 0) {
          next[index] = {
            ...next[index],
            _failed: { message, mode: sendMode, retryEditLast },
          };
        }
        return next;
      });

    try {
      let reply;

      if (sendMode === "text") {
        const result = await streamText({ prompt: promptText, editLast });
        reply = result.reply;
        syncCredits(result.credits);
      } else {
        const { data } = await axios.post("/api/message/image", {
          chatId: selectedChat._id,
          prompt: promptText,
          isPublished,
          editLast,
        });
        syncCredits(data.credits);
        reply = await waitForImage(data.jobId);
      }

      if (!reply) return;
      // A streamed reply is already on screen in this slot; only an image
      // (which replaces a placeholder) plays the entrance animation.
      setMessages((prev) => [
        ...prev,
        { ...reply, _local: sendMode !== "text" },
      ]);
      fetchUserChats();
    } catch (error) {
      const partial = partialRef.current;

      if (error.name === "AbortError") {
        // Stopped by the user. Keep what arrived; otherwise undo the send.
        if (partial) {
          setMessages((prev) => [...prev, stoppedReply(partial)]);
        } else {
          setMessages((prev) => [...prev.slice(0, -1), ...replaced]);
          if (fromComposer) setPrompt(promptText);
        }
        // The server saves a partial reply as the connection closes.
        setTimeout(fetchUserChats, 1200);
        return;
      }

      const message =
        error.response?.data?.message ||
        error.message ||
        "Something went wrong";

      if (sendMode === "text" && partial) {
        // The server keeps what had arrived; show it and offer Regenerate.
        setMessages((prev) => [...prev, stoppedReply(partial)]);
        toast.error(message);
        setTimeout(fetchUserChats, 1200);
        return;
      }

      /*
       * Keep the prompt on screen with the error and a Retry button. A failed
       * image job has already saved the prompt on the server, so its retry
       * replaces that prompt rather than adding another.
       */
      markFailed(message, Boolean(error.persisted) || editLast);
    } finally {
      abortRef.current = null;
      sendingRef.current = false;
      setCanStop(false);
      setLoading(false);
      setPending(null);
      stopStreamPump();
      setStreamingText("");
      focusComposer();
    }
  };

  const regenerate = async () => {
    if (sendingRef.current || loading || !selectedChat?._id) return;
    if (!hasCredits(COSTS.text)) {
      return toast.error(
        "You need 1 credit to regenerate. You can buy more on the Credits page.",
      );
    }

    const removed = messages[messages.length - 1];
    sendingRef.current = true;
    setLoading(true);
    setPending("text");
    followRef.current = true;
    setAtBottom(true);
    setMessages((prev) => prev.slice(0, -1));

    try {
      const result = await streamText({ regenerate: true });
      syncCredits(result.credits);
      setMessages((prev) => [...prev, result.reply]);
      fetchUserChats();
    } catch (error) {
      const partial = partialRef.current;
      setMessages((prev) => [
        ...prev,
        partial ? stoppedReply(partial) : removed,
      ]);
      if (error.name !== "AbortError")
        toast.error(error.message || "Couldn't regenerate the reply");
      if (partial) setTimeout(fetchUserChats, 1200);
    } finally {
      abortRef.current = null;
      sendingRef.current = false;
      setCanStop(false);
      setLoading(false);
      setPending(null);
      stopStreamPump();
      setStreamingText("");
    }
  };

  /*
   * A saved prompt with no reply after it can only be an image request that
   * failed or was interrupted: text prompts are saved together with their
   * reply. After a reload it gets the same Retry / Edit treatment as a
   * failure seen live.
   */
  const failureAt = (index) => {
    const message = messages[index];
    if (!message || message.role !== "user") return null;
    if (message._failed) return message._failed;
    if (!loading && message._id && index === messages.length - 1) {
      return {
        message: "This image wasn't generated. Any credits used were refunded.",
        mode: "image",
        retryEditLast: true,
      };
    }
    return null;
  };

  const retry = () => {
    const index = lastPromptIndex(messages);
    const failed = failureAt(index);
    if (!failed) return;
    /*
     * A prompt the server never saved is dropped here and sent fresh. One it
     * did save (a failed image job) stays: send() with editLast replaces it,
     * locally and on the server.
     */
    if (!failed.retryEditLast) setMessages((prev) => prev.slice(0, index));
    send(messages[index].content, failed.mode, {
      editLast: failed.retryEditLast,
    });
  };

  const editAndResend = (text) => {
    const index = lastPromptIndex(messages);
    const original = messages[index];
    if (!original) return;
    const failed = failureAt(index);
    const sendMode =
      failed?.mode || (messages[index + 1]?.isImage ? "image" : "text");
    // A prompt that never reached the server is simply replaced locally.
    const editLast = failed ? failed.retryEditLast : true;
    if (failed && !failed.retryEditLast)
      setMessages((prev) => prev.slice(0, index));
    send(text, sendMode, { editLast });
  };

  const stop = () => abortRef.current?.abort();

  const sendFeedback = async (message, value) => {
    const previous = message.feedback ?? null;
    patchMessage(message._id, { feedback: value ?? undefined });
    try {
      await axios.post("/api/message/feedback", {
        chatId,
        messageId: message._id,
        value,
      });
      if (value) toast.success("Thanks for the feedback", { id: "feedback" });
    } catch (error) {
      patchMessage(message._id, { feedback: previous ?? undefined });
      toast.error(
        error.response?.data?.message || "Couldn't save your feedback",
      );
    }
  };

  const togglePublish = async (message) => {
    setBusyMessageId(message._id);
    try {
      const { data } = await axios.post("/api/message/image/publish", {
        chatId,
        messageId: message._id,
        isPublished: !message.isPublished,
      });
      patchMessage(message._id, { isPublished: data.isPublished });
      toast.success(
        data.isPublished ? "Published to Community" : "Removed from Community",
      );
    } catch (error) {
      toast.error(error.response?.data?.message || "Couldn't update the image");
    } finally {
      setBusyMessageId(null);
    }
  };

  const renameChat = async (name) => {
    try {
      const { data } = await axios.post("/api/chat/rename", { chatId, name });
      setChats((prev) =>
        prev.map((c) =>
          c._id === chatId ? { ...c, name: data.chat.name } : c,
        ),
      );
      setSelectedChat((prev) =>
        prev ? { ...prev, name: data.chat.name } : prev,
      );
      return true;
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Couldn't rename the conversation",
      );
      return false;
    }
  };

  const togglePin = async () => {
    try {
      const { data } = await axios.post("/api/chat/pin", {
        chatId,
        pinned: !selectedChat.pinned,
      });
      const change = { pinned: data.chat.pinned, pinnedAt: data.chat.pinnedAt };
      setChats((prev) =>
        prev.map((c) => (c._id === chatId ? { ...c, ...change } : c)),
      );
      setSelectedChat((prev) => (prev ? { ...prev, ...change } : prev));
      toast.success(change.pinned ? "Pinned to the top" : "Unpinned");
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Couldn't update the conversation",
      );
    }
  };

  const copyConversation = async () => {
    try {
      await navigator.clipboard.writeText(
        asMarkdown(chatTitle(selectedChat), messages),
      );
      toast.success("Conversation copied");
    } catch {
      toast.error("Your browser blocked clipboard access");
    }
  };

  /* ---------------------------------------------------------- input */

  const onKeyDown = (e) => {
    // Enter sends, Shift+Enter inserts a newline. IME composition is left alone.
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send(prompt, mode, { fromComposer: true });
    }
  };

  const pickSuggestion = (text, suggestionMode) => {
    setMode(suggestionMode);
    setPrompt(text);
    focusComposer();
  };

  // Escape stops a streaming reply; "/" jumps to the composer.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && abortRef.current) {
        e.preventDefault();
        abortRef.current.abort();
        return;
      }
      const target = e.target;
      const typing =
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
      if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        textareaRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /*
   * Follow the conversation only while the reader is at the bottom.
   *
   * A ResizeObserver on the message list pins the view to the end whenever
   * the content grows (streamed text, a code block, an image loading). It
   * runs after layout and before paint, so the view moves with the text in
   * the same frame instead of chasing it with a new smooth scroll per token.
   * Scrolling up releases it; coming back to the bottom re-engages it.
   */
  useLayoutEffect(() => {
    const el = containerRef.current;
    const content = contentRef.current;
    followRef.current = true;
    if (!el || !content) return;
    // The welcome screen of an empty chat reads from the top.
    const pin = () => {
      if (followRef.current && !content.querySelector("[data-welcome]"))
        el.scrollTop = el.scrollHeight;
    };
    pin();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(pin);
    observer.observe(content);
    // The viewport itself shrinks when a mobile keyboard opens.
    observer.observe(el);
    return () => observer.disconnect();
  }, [chatId]);

  const onScroll = () => {
    const el = containerRef.current;
    if (!el) return;
    const nearBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight < FOLLOW_THRESHOLD;
    if (nearBottom) followRef.current = true;
    else if (el.scrollTop < lastScrollTopRef.current - 1)
      followRef.current = false; // the reader moved up
    lastScrollTopRef.current = el.scrollTop;
    setAtBottom(nearBottom);
  };

  const scrollToBottom = () => {
    const el = containerRef.current;
    if (!el) return;
    followRef.current = true;
    setAtBottom(true);
    el.scrollTo({
      top: el.scrollHeight,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  };

  /*
   * Stable callbacks for <Message>, which is memoised: while a reply streams
   * only the live message re-renders, not every earlier one.
   */
  const actionsRef = useRef(null);
  useLayoutEffect(() => {
    actionsRef.current = {
      regenerate,
      editAndResend,
      retry,
      sendFeedback,
      togglePublish,
    };
  });
  const messageActions = useMemo(
    () => ({
      onRegenerate: () => actionsRef.current.regenerate(),
      onEdit: (text) => actionsRef.current.editAndResend(text),
      onRetry: () => actionsRef.current.retry(),
      onFeedback: (message, value) =>
        actionsRef.current.sendFeedback(message, value),
      onTogglePublish: (message) => actionsRef.current.togglePublish(message),
    }),
    [],
  );

  /* ---------------------------------------------------------- render */

  const title = chatTitle(selectedChat);
  const disabled = loading || !selectedChat;
  const hasSaved = saved(messages).length > 0;

  /*
   * The live reply sits in the same list, under the same key, as the
   * finished message that replaces it, so it updates in place instead of
   * remounting when the stream completes.
   */
  const rendered =
    loading && streamingText
      ? [
          ...messages,
          {
            role: "assistant",
            content: streamingText,
            timestamp: Date.now(),
            isImage: false,
            _streaming: true,
          },
        ]
      : messages;

  const lastIndex = messages.length - 1;
  const last = messages[lastIndex];
  const promptIndex = lastPromptIndex(messages);
  const canRegenerate =
    !loading &&
    last?.role === "assistant" &&
    !last.isImage &&
    messages[lastIndex - 1]?.role === "user";

  const menuItems = [
    {
      label: "Copy conversation",
      icon: CopyIcon,
      onSelect: copyConversation,
      hidden: !hasSaved,
    },
    {
      label: "Export as Markdown",
      icon: ExportIcon,
      onSelect: () =>
        download(title, asMarkdown(title, messages), "md", "text/markdown"),
      hidden: !hasSaved,
    },
    {
      label: "Export as text",
      icon: FileTextIcon,
      onSelect: () =>
        download(title, asText(title, messages), "txt", "text/plain"),
      hidden: !hasSaved,
    },
    {
      label: selectedChat?.pinned ? "Unpin conversation" : "Pin conversation",
      icon: PinIcon,
      onSelect: togglePin,
      hidden: !selectedChat,
    },
    {
      label: "Keyboard shortcuts",
      icon: KeyboardIcon,
      onSelect: () => setShortcutsOpen(true),
    },
  ];

  const creditPill = !user?.isMaster && (
    <span
      className={`hidden rounded-full border px-2.5 py-1 text-xs tabular-nums sm:inline-flex ${
        (user?.credits ?? 0) < 2
          ? "border-amber-400/40 text-amber-600 dark:text-amber-300"
          : "border-ws-line text-ws-muted"
      }`}
      data-tip="Text replies cost 1 credit, images cost 2"
      data-tip-pos="bottom"
    >
      {user?.credits ?? 0} credits
    </span>
  );

  const status =
    pending === "image"
      ? "Generating your image"
      : canStop
        ? "FastGPT is responding"
        : "";

  return (
    <div className="relative flex h-full min-w-0 flex-1 flex-col">
      <ChatHeader
        chat={selectedChat}
        title={title}
        busy={loading}
        onRename={renameChat}
        menuItems={menuItems}
        credits={creditPill}
        sidebarCollapsed={sidebarCollapsed}
      />

      {/* Screen readers hear when generation starts and stops. */}
      <p className="sr-only" role="status" aria-live="polite">
        {status}
      </p>

      {/* Conversation */}
      <div className="relative min-h-0 flex-1">
        <div
          ref={containerRef}
          onScroll={onScroll}
          className="h-full overflow-x-hidden overflow-y-auto overscroll-y-contain"
        >
          <div
            ref={contentRef}
            key={chatId || "none"}
            className="animate-fade-in mx-auto flex min-h-full w-full max-w-3xl min-w-0 flex-col px-4 py-5 sm:px-6 sm:py-6"
          >
            {messages.length === 0 && !loading && (
              <Welcome mode={mode} onPick={pickSuggestion} />
            )}

            {rendered.map((message, index) => (
              <Message
                key={`${chatId}-${index}`}
                message={
                  failureAt(index) && !message._failed
                    ? { ...message, _failed: failureAt(index) }
                    : message
                }
                streaming={Boolean(message._streaming)}
                animate={Boolean(message._local)}
                busy={loading || busyMessageId === message._id}
                canRegenerate={canRegenerate && index === lastIndex}
                canEdit={
                  !loading && index === promptIndex && message.role === "user"
                }
                editIsImage={
                  failureAt(index)
                    ? failureAt(index).mode === "image"
                    : Boolean(messages[index + 1]?.isImage)
                }
                {...messageActions}
              />
            ))}

            {loading &&
              !streamingText &&
              (pending === "image" ? (
                <ImagePending elapsed={elapsed} />
              ) : (
                <ThinkingIndicator />
              ))}
          </div>
        </div>

        {/* Anchored to the bottom of the conversation, so it never covers
            the composer however tall the composer grows. */}
        {!atBottom && messages.length > 0 && (
          <button
            type="button"
            onClick={scrollToBottom}
            aria-label="Scroll to latest message"
            className="surface animate-fade-in text-ws-muted hover:text-ws-text absolute bottom-3 left-1/2 z-10 grid h-9 w-9 -translate-x-1/2 cursor-pointer place-items-center rounded-full transition-colors"
          >
            <ArrowDownIcon size={16} />
          </button>
        )}
      </div>

      {/* Composer */}
      <div className="shrink-0 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-[max(1rem,env(safe-area-inset-bottom))]">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(prompt, mode, { fromComposer: true });
          }}
          data-mode={mode}
          className="composer border-ws-line-strong bg-ws-raised mx-auto w-full max-w-3xl rounded-2xl border shadow-[var(--hl),var(--e2)]"
        >
          <div className="fold" data-open={mode === "image"}>
            <div>
              <div className="border-ws-line flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b px-4 py-2">
                <span className="text-brand-blue flex items-center gap-2 text-xs font-medium">
                  <ImageIcon size={14} />
                  Image mode - 2 credits per image
                </span>
                <label className="text-ws-muted flex cursor-pointer items-center gap-2 text-xs">
                  <GlobeIcon size={13} />
                  Publish to Community
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isPublished}
                    aria-label="Publish generated image to Community"
                    onClick={() => setIsPublished((v) => !v)}
                    tabIndex={mode === "image" ? 0 : -1}
                    className="switch"
                  />
                </label>
              </div>
            </div>
          </div>

          <textarea
            ref={textareaRef}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={onKeyDown}
            value={prompt}
            rows={1}
            disabled={disabled}
            maxLength={mode === "image" ? IMAGE_PROMPT_MAX : TEXT_PROMPT_MAX}
            aria-label="Message"
            placeholder={
              !selectedChat
                ? "Create a chat to get started"
                : mode === "image"
                  ? "Describe the image you want..."
                  : "Message FastGPT..."
            }
            className="text-ws-text placeholder:text-ws-muted block max-h-[min(220px,32dvh)] min-h-12 w-full resize-none bg-transparent px-4 pt-3.5 pb-1 text-[0.95rem] outline-none disabled:cursor-not-allowed"
          />

          <div className="flex items-center justify-between gap-3 px-2.5 pb-2.5">
            <div
              className="seg"
              role="radiogroup"
              aria-label="Mode"
              style={{ "--seg-index": mode === "image" ? 1 : 0 }}
            >
              <span className="seg-thumb" />
              <button
                type="button"
                role="radio"
                aria-checked={mode === "text"}
                disabled={loading}
                onClick={() => setMode("text")}
                className="flex items-center gap-1.5"
              >
                <ChatIcon size={13} />
                Text
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={mode === "image"}
                disabled={loading}
                onClick={() => setMode("image")}
                className="flex items-center gap-1.5"
              >
                <ImageIcon size={13} />
                Image
              </button>
            </div>

            <div className="flex min-w-0 items-center gap-3">
              <span
                className="text-ws-muted hidden truncate text-[11px] md:inline"
                aria-hidden={!status}
              >
                {status ? (
                  <span className="text-ws-text flex items-center gap-1.5">
                    <span className="bg-brand h-1.5 w-1.5 animate-pulse rounded-full" />
                    {status}
                    {canStop && " - Esc to stop"}
                  </span>
                ) : (
                  <>
                    {COSTS[mode]} credit{COSTS[mode] > 1 ? "s" : ""} - Enter to
                    send, Shift+Enter for a new line
                  </>
                )}
              </span>

              {canStop ? (
                <button
                  type="button"
                  onClick={stop}
                  aria-label="Stop generating"
                  data-tip="Stop (Esc)"
                  className="bg-ws-text text-ws-bg grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-xl transition-transform active:scale-95"
                >
                  <StopIcon size={16} />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={disabled || !prompt.trim()}
                  aria-label={loading ? "Generating" : "Send message"}
                  data-tip={loading ? undefined : "Send (Enter)"}
                  className={`grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-xl text-white transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${
                    mode === "image"
                      ? "bg-brand-blue hover:bg-[#2f72e6]"
                      : "bg-[#7466f7] hover:bg-[#6657ee]"
                  }`}
                >
                  {loading ? (
                    <span className="spinner" aria-hidden="true" />
                  ) : (
                    <ArrowUpIcon size={17} strokeWidth={2.2} />
                  )}
                </button>
              )}
            </div>
          </div>
        </form>

        <p className="text-ws-muted mt-2 text-center text-[11px]">
          {user?.isMaster
            ? "Master account - unlimited credits."
            : "FastGPT can make mistakes. Check important information."}
        </p>
      </div>

      <Dialog
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
        title="Keyboard shortcuts"
        id="shortcuts"
        footer={
          <button
            type="button"
            onClick={() => setShortcutsOpen(false)}
            className="border-ws-line-strong text-ws-text hover:bg-ws-accent-soft h-9 cursor-pointer rounded-lg border px-4 text-sm"
          >
            Done
          </button>
        }
      >
        <dl className="mt-2 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2.5">
          {SHORTCUTS.map(([keys, action]) => (
            <React.Fragment key={keys}>
              <dt className="flex gap-1">
                {keys.split(" + ").map((key) => (
                  <kbd key={key} className="key">
                    {key}
                  </kbd>
                ))}
              </dt>
              <dd className="text-ws-text">{action}</dd>
            </React.Fragment>
          ))}
        </dl>
      </Dialog>
    </div>
  );
};

export default ChatBox;
