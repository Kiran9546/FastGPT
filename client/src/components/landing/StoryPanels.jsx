import forestImg from "../../assets/ai_image4.jpg";
import gamingImg from "../../assets/ai_image3.jpg";
import streamImg from "../../assets/ai_image7.jpg";
import waterImg from "../../assets/ai_image11.jpg";
import { assets } from "../../assets/assets";
import { ArrowUpIcon, ChatIcon } from "../fx/Icons";

/*
 * Small product illustrations for the "how it works" steps. They mirror the
 * real workspace UI so the landing page shows what the app actually does.
 */

const Frame = ({ children, className = "" }) => (
  <div
    className={`bg-ink-850/95 h-full w-full rounded-3xl border border-white/10 p-4 shadow-[0_50px_100px_-40px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.07)] sm:p-5 ${className}`}
  >
    {children}
  </div>
);

export const AskPanel = () => (
  <Frame className="flex flex-col justify-end">
    <p className="mb-auto text-center text-2xl font-light text-white/80">
      Ask me anything.
    </p>
    <div className="mb-4 flex flex-wrap justify-center gap-2">
      {["Explain closures in JavaScript", "Ideas for a weekend project"].map(
        (s) => (
          <span
            key={s}
            className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] text-white/60"
          >
            {s}
          </span>
        ),
      )}
    </div>
    <div className="border-brand/40 rounded-2xl border bg-white/[0.04] p-3 shadow-[0_0_0_4px_rgba(164,86,247,0.1)]">
      <p className="text-[13px] text-white/85">
        Summarise this in three bullet points
        <span className="stream-caret !w-[2px]" />
      </p>
      <div className="mt-3 flex items-center justify-between">
        <div className="seg text-[11px]" style={{ "--seg-index": 0 }}>
          <span className="seg-thumb" />
          <button type="button" tabIndex={-1} aria-checked="true">
            Text
          </button>
          <button type="button" tabIndex={-1} aria-checked="false">
            Image
          </button>
        </div>
        <span className="from-brand to-brand-blue grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br text-white">
          <ArrowUpIcon size={15} strokeWidth={2.2} />
        </span>
      </div>
    </div>
  </Frame>
);

export const StreamPanel = () => (
  <Frame className="flex flex-col gap-4">
    <div className="flex justify-end">
      <p className="rounded-2xl rounded-tr-md border border-white/10 bg-white/[0.07] px-3.5 py-2 text-[13px] text-white/90">
        Summarise this in three bullet points
      </p>
    </div>
    <div className="flex items-start gap-2.5">
      <img src={assets.logo} alt="" className="mt-0.5 h-7 w-7 rounded-lg" />
      <div className="rounded-2xl rounded-tl-md border border-white/10 bg-white/[0.04] px-4 py-3 text-[13px] leading-relaxed text-white/85">
        <p className="mb-1.5 font-semibold text-white">Key points</p>
        <ul className="marker:text-brand list-disc space-y-1 pl-4">
          <li>Replies stream in as they are written.</li>
          <li>Markdown and code blocks are formatted.</li>
          <li>
            The thread stays in context
            <span className="stream-caret" />
          </li>
        </ul>
      </div>
    </div>
    {/* On phones the panel is short, so the image fills what is left
        instead of keeping 16:9 and spilling out of the frame. */}
    <div className="mt-auto flex min-h-14 flex-1 items-center gap-2.5 lg:flex-none">
      <img src={assets.logo} alt="" className="h-7 w-7 shrink-0 rounded-lg" />
      <div className="image-pending grid h-full min-h-14 flex-1 place-items-center rounded-xl border border-white/10 lg:aspect-[16/9] lg:h-auto">
        <span className="relative z-10 rounded-full bg-black/40 px-2.5 py-1 text-[11px] text-white/80">
          Generating your image
        </span>
      </div>
    </div>
  </Frame>
);

export const KeepPanel = () => (
  <Frame className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-center gap-3 sm:gap-4">
    <div className="flex flex-col gap-1.5">
      <p className="mb-1 text-[11px] font-medium tracking-wide text-white/45 uppercase">
        Recent chats
      </p>
      {[
        "Summarise this in three bullets",
        "Gaming PC setup, realistic",
        "Write a basic Express server",
        "Nature with trees",
      ].map((t, i) => (
        <div
          key={t}
          className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-[11.5px] ${
            i === 0
              ? "bg-brand/20 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
              : "text-white/55"
          }`}
        >
          <ChatIcon size={13} className="shrink-0" />
          <span className="truncate">{t}</span>
        </div>
      ))}
    </div>
    <div>
      <div
        className="seg mb-3 text-[11px] [&>button]:!px-1.5 sm:[&>button]:!px-3"
        style={{ "--seg-index": 1 }}
      >
        <span className="seg-thumb" />
        <button type="button" tabIndex={-1} aria-checked="false">
          Community
        </button>
        <button type="button" tabIndex={-1} aria-checked="true">
          Your images
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {[forestImg, gamingImg, streamImg, waterImg].map((src) => (
          <img
            key={src}
            src={src}
            alt=""
            loading="lazy"
            className="aspect-square w-full rounded-xl object-cover"
          />
        ))}
      </div>
    </div>
  </Frame>
);
