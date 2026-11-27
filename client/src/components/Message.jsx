import React, { memo, useLayoutEffect, useRef, useState } from "react";
import moment from "moment";
import { assets } from "../assets/assets";
import SafeMarkdown from "./chat/SafeMarkdown";
import { downloadUrl, isSafeImageUrl } from "../lib/images";
import {
  AlertIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  ExternalIcon,
  GlobeIcon,
  LockIcon,
  PencilIcon,
  RefreshIcon,
  ThumbDownIcon,
  ThumbUpIcon,
} from "./fx/Icons";

const useCopy = (text) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard access can be blocked; failing silently is fine here.
    }
  };
  return [copied, copy];
};

const actionClass =
  "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs text-ws-muted transition-colors hover:bg-ws-accent-soft hover:text-ws-text disabled:cursor-not-allowed disabled:opacity-50";

const Action = ({ onClick, label, tip, children, pressed, disabled }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    aria-pressed={pressed}
    data-tip={tip}
    disabled={disabled}
    className={`${actionClass} ${pressed ? "!text-ws-accent" : ""}`}
  >
    {children}
  </button>
);

const LinkAction = ({ href, label, tip, download, children }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    aria-label={label}
    data-tip={tip}
    className={actionClass}
    {...(download ? { download: "" } : {})}
  >
    {children}
  </a>
);

const GeneratedImage = ({ src }) => {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  if (failed || !isSafeImageUrl(src)) {
    return (
      <p className="border-ws-line-strong text-ws-muted rounded-lg border border-dashed px-3 py-2.5 text-sm">
        This image could not be loaded.
      </p>
    );
  }

  return (
    <a
      href={src}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Open generated image in a new tab"
      className={`border-ws-line relative block w-full max-w-md overflow-hidden rounded-xl border ${
        loaded ? "" : "shimmer aspect-square"
      }`}
    >
      <img
        src={src}
        alt="Generated artwork"
        loading="lazy"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`block w-full ${loaded ? "img-develop" : "opacity-0"}`}
      />
    </a>
  );
};

/* Inline editor for the latest prompt. Sending replaces the prompt and its reply. */
const PromptEditor = ({ initial, isImage, onCancel, onSubmit }) => {
  const [value, setValue] = useState(initial);
  const ref = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 260)}px`;
  }, [value]);

  useLayoutEffect(() => {
    const el = ref.current;
    el?.focus();
    el?.setSelectionRange(el.value.length, el.value.length);
  }, []);

  const submit = () => {
    const text = value.trim();
    if (text) onSubmit(text);
  };

  return (
    <div className="animate-fade-in border-brand/40 bg-ws-raised w-full max-w-[85%] rounded-2xl border p-2 shadow-[0_0_0_4px_rgba(164,86,247,0.1)] sm:max-w-[75%]">
      <textarea
        ref={ref}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            onCancel();
          } else if (
            e.key === "Enter" &&
            !e.shiftKey &&
            !e.nativeEvent.isComposing
          ) {
            e.preventDefault();
            submit();
          }
        }}
        aria-label="Edit your message"
        maxLength={isImage ? 1000 : 8000}
        rows={1}
        className="text-ws-text block w-full resize-none bg-transparent px-2 py-1.5 text-[0.95rem] leading-relaxed outline-none"
      />
      <div className="mt-1 flex items-center justify-between gap-2 px-1">
        <span className="text-ws-muted text-[11px]">
          Replaces this prompt and its reply -{" "}
          {isImage ? "2 credits" : "1 credit"}
        </span>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={onCancel}
            className="hover:bg-ws-accent-soft h-8 cursor-pointer rounded-lg px-3 text-xs"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!value.trim()}
            className="h-8 cursor-pointer rounded-lg bg-[#7466f7] px-3 text-xs font-medium text-white hover:bg-[#6657ee] disabled:opacity-50"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
};

const Message = ({
  message,
  streaming = false,
  animate = false,
  busy = false,
  canRegenerate = false,
  canEdit = false,
  editIsImage = false,
  onRegenerate,
  onEdit,
  onRetry,
  onFeedback,
  onTogglePublish,
}) => {
  const [copied, copy] = useCopy(message.content);
  const [editing, setEditing] = useState(false);
  const time = moment(message.timestamp);
  const timeLabel = time.fromNow();
  const fullTime = time.format("LLL");

  if (message.role === "user") {
    if (editing) {
      return (
        <div className="flex justify-end py-3">
          <PromptEditor
            initial={message.content}
            isImage={editIsImage}
            onCancel={() => setEditing(false)}
            onSubmit={(text) => {
              setEditing(false);
              onEdit(text);
            }}
          />
        </div>
      );
    }

    const failed = message._failed;

    return (
      <div
        className={`group flex justify-end py-3 ${animate ? "animate-msg-right" : ""}`}
      >
        <div className="flex max-w-[85%] flex-col items-end gap-1 sm:max-w-[75%]">
          <div
            className={`text-ws-text rounded-2xl rounded-br-md px-4 py-2.5 text-[0.95rem] leading-relaxed break-words whitespace-pre-wrap ${
              failed
                ? "border border-red-400/40 bg-red-500/[0.06]"
                : "bg-ws-accent-soft"
            }`}
          >
            {message.content}
          </div>

          {failed && (
            <div
              role="alert"
              className="flex max-w-full flex-wrap items-center justify-end gap-x-2 gap-y-1 text-xs text-red-600 dark:text-red-300"
            >
              <span className="flex items-center gap-1.5">
                <AlertIcon size={13} className="shrink-0" />
                {failed.message}
              </span>
              <button
                type="button"
                onClick={onRetry}
                disabled={busy}
                className="text-ws-text inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-red-400/40 px-2 font-medium hover:bg-red-500/10 disabled:opacity-50"
              >
                <RefreshIcon size={13} />
                Retry
              </button>
            </div>
          )}

          <div
            className={`flex items-center gap-0.5 transition-opacity [@media(hover:none)]:opacity-100 ${
              failed
                ? "opacity-100"
                : "opacity-0 group-hover:opacity-100 focus-within:opacity-100"
            }`}
          >
            <span className="text-ws-muted px-1 text-[11px]" title={fullTime}>
              {timeLabel}
            </span>
            <Action
              onClick={copy}
              label={copied ? "Copied" : "Copy prompt"}
              tip={copied ? "Copied" : "Copy"}
            >
              {copied ? (
                <CheckIcon size={13} strokeWidth={2.4} />
              ) : (
                <CopyIcon size={13} />
              )}
            </Action>
            {canEdit && (
              <Action
                onClick={() => setEditing(true)}
                label="Edit and resend"
                tip="Edit and resend"
                disabled={busy}
              >
                <PencilIcon size={13} />
              </Action>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`group flex gap-3 py-3 sm:gap-4 ${animate && !streaming ? "animate-msg-left" : ""}`}
    >
      <img
        src={assets.logo}
        alt="FastGPT"
        className="mt-0.5 h-7 w-7 shrink-0 rounded-lg"
      />

      <div className="min-w-0 flex-1 pt-0.5">
        {message.isImage ? (
          <GeneratedImage src={message.content} />
        ) : (
          // The live caret is drawn by CSS at the end of the last line.
          <div className={`chat-prose ${streaming ? "is-streaming" : ""}`}>
            <SafeMarkdown>{message.content}</SafeMarkdown>
          </div>
        )}

        {message.stopped && !streaming && (
          <p className="text-ws-muted mt-2 flex items-center gap-1.5 text-xs">
            <AlertIcon size={13} />
            This reply was cut short.
            {canRegenerate && " Regenerate to get the full answer."}
          </p>
        )}

        {/*
         * Actions appear once the reply is complete (always visible on
         * touch). The row keeps its space while the reply streams, so the
         * layout does not jump when the stream finishes.
         */}
        <div
          aria-hidden={streaming || undefined}
          inert={streaming || undefined}
          className={`mt-1.5 -ml-2 flex min-h-7 flex-wrap items-center gap-0.5 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 [@media(hover:none)]:opacity-100 ${
            streaming ? "invisible" : ""
          }`}
        >
          {message.isImage ? (
            isSafeImageUrl(message.content) && (
              <>
                <LinkAction
                  href={downloadUrl(message.content)}
                  label="Download image"
                  download
                >
                  <DownloadIcon size={14} />
                  Download
                </LinkAction>
                <LinkAction href={message.content} label="Open original image">
                  <ExternalIcon size={14} />
                  Open
                </LinkAction>
                {message._id && onTogglePublish && (
                  <Action
                    onClick={() => onTogglePublish(message)}
                    disabled={busy}
                    label={
                      message.isPublished
                        ? "Remove from Community"
                        : "Publish to Community"
                    }
                  >
                    {message.isPublished ? (
                      <LockIcon size={14} />
                    ) : (
                      <GlobeIcon size={14} />
                    )}
                    {message.isPublished ? "Unpublish" : "Publish"}
                  </Action>
                )}
              </>
            )
          ) : (
            <Action onClick={copy} label={copied ? "Copied" : "Copy reply"}>
              {copied ? (
                <CheckIcon size={14} strokeWidth={2.4} className="check-draw" />
              ) : (
                <CopyIcon size={14} />
              )}
              {copied ? "Copied" : "Copy"}
            </Action>
          )}

          {canRegenerate && (
            <Action
              onClick={onRegenerate}
              label="Regenerate reply"
              tip="Regenerate (1 credit)"
              disabled={busy}
            >
              <RefreshIcon size={14} />
              Regenerate
            </Action>
          )}

          {!message.isImage && message._id && onFeedback && (
            <>
              <Action
                onClick={() =>
                  onFeedback(message, message.feedback === "up" ? null : "up")
                }
                label="Helpful"
                tip="Helpful"
                pressed={message.feedback === "up"}
              >
                <ThumbUpIcon size={14} />
              </Action>
              <Action
                onClick={() =>
                  onFeedback(
                    message,
                    message.feedback === "down" ? null : "down",
                  )
                }
                label="Not helpful"
                tip="Not helpful"
                pressed={message.feedback === "down"}
              >
                <ThumbDownIcon size={14} />
              </Action>
            </>
          )}

          <span className="text-ws-muted ml-1 text-[11px]" title={fullTime}>
            {timeLabel}
          </span>
        </div>
      </div>
    </div>
  );
};

/*
 * Memoised: while a reply streams, only the live message re-renders. The
 * parent passes stable callbacks, and saved messages keep their identity.
 */
export default memo(Message);
