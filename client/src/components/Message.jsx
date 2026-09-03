import React, { useEffect, useRef, useState } from "react";
import { assets } from "../assets/assets";
import moment from "moment";
import Markdown from "react-markdown";
import Prism from "prismjs";

const Message = ({ message, streaming = false }) => {
  const contentRef = useRef(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    /*
     * Highlight only this message's code blocks. Prism.highlightAll() walks
     * the entire document, so it re-ran for every message on every render.
     *
     * Skipped while a reply is still streaming: re-highlighting on every token
     * is wasted work on code that is still half-written.
     */
    if (contentRef.current && !streaming) {
      Prism.highlightAllUnder(contentRef.current);
    }
  }, [message.content, streaming]);

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard access can be blocked; failing silently is fine here.
    }
  };

  const timeLabel = moment(message.timestamp).fromNow();

  if (message.role === "user") {
    return (
      <div className="my-4 flex items-start justify-end gap-3">
        <div className="flex max-w-2xl flex-col gap-1 rounded-2xl rounded-tr-sm border border-[#80609F]/30 bg-slate-100 px-4 py-2.5 shadow-sm dark:bg-[#57317C]/40">
          <p className="dark:text-primary text-sm leading-relaxed whitespace-pre-wrap text-gray-800">
            {message.content}
          </p>
          <span className="self-end text-[11px] text-gray-400 dark:text-[#B1A6C0]">
            {timeLabel}
          </span>
        </div>
        <img
          src={assets.user_icon}
          alt="You"
          className="mt-1 w-8 shrink-0 rounded-full"
        />
      </div>
    );
  }

  return (
    <div className="group my-4 flex items-start gap-3">
      <img
        src={assets.logo}
        alt="FastGPT"
        className="mt-1 w-8 shrink-0 rounded-full"
      />

      <div className="bg-primary/20 flex max-w-2xl flex-col gap-1 rounded-2xl rounded-tl-sm border border-[#80609F]/30 px-4 py-2.5 shadow-sm dark:bg-[#57317C]/30">
        {message.isImage ? (
          <a href={message.content} target="_blank" rel="noopener noreferrer">
            <img
              src={message.content}
              alt="Generated artwork"
              loading="lazy"
              className="mt-1 w-full max-w-md rounded-lg"
            />
          </a>
        ) : (
          <div
            ref={contentRef}
            className="dark:text-primary reset-tw overflow-x-auto text-sm leading-relaxed text-gray-800"
          >
            <Markdown>{message.content}</Markdown>
            {streaming && (
              <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-purple-500 align-middle" />
            )}
          </div>
        )}

        {/* Timestamp and copy only make sense once the reply is complete. */}
        {!streaming && (
          <div className="mt-1 flex items-center justify-between gap-4">
            <span className="text-[11px] text-gray-400 dark:text-[#B1A6C0]">
              {timeLabel}
            </span>

            {!message.isImage && (
              <button
                type="button"
                onClick={copyToClipboard}
                className="cursor-pointer text-[11px] text-gray-400 opacity-0 transition-opacity group-hover:opacity-100 hover:text-purple-500 dark:text-[#B1A6C0]"
              >
                {copied ? "Copied" : "Copy"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Message;
