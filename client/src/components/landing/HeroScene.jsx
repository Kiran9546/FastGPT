import { useEffect, useMemo, useState } from "react";
import { assets } from "../../assets/assets";
import forestImg from "../../assets/ai_image4.jpg";
import gamingImg from "../../assets/ai_image3.jpg";
import streamImg from "../../assets/ai_image7.jpg";
import waterImg from "../../assets/ai_image11.jpg";
import jungleImg from "../../assets/ai_image2.jpg";
import {
  prefersReducedMotion,
  useInView,
  usePointerParallax,
} from "../../fx/motion";
import { GeoCube, GeoOrb, GeoRing } from "../fx/Geometry";
import { ArrowUpIcon, CheckIcon, SearchIcon } from "../fx/Icons";

/*
 * The hero illustration: a FastGPT chat window, the image gallery and the
 * conversation history stacked at different depths. The whole rig turns
 * toward the pointer; on touch it sways slowly on its own.
 *
 * The chat window plays the two things the product does - a streamed text
 * reply and an image generation - using the sample images that ship with
 * the project. It is an illustration and is hidden from assistive tech.
 */

const SCRIPT = [
  {
    mode: "text",
    prompt: "Write a basic Express server with one route",
    reply:
      "Here's a minimal setup:\n\nconst app = express();\n\napp.get('/', (req, res) =>\n  res.send('Hello from Express'));\n\napp.listen(3000);",
  },
  {
    mode: "image",
    prompt: "Nature with trees, realistic style",
    image: forestImg,
  },
];

const buildTimeline = () => {
  const steps = [];
  SCRIPT.forEach((scene, s) => {
    const p = scene.prompt.length;
    for (let i = 0; i < p; i += 2) {
      steps.push({ s, stage: "typing", p: i, r: 0, wait: 42 });
    }
    steps.push({ s, stage: "typing", p, r: 0, wait: 380 });
    steps.push({ s, stage: "thinking", p, r: 0, wait: 900 });

    if (scene.mode === "text") {
      const r = scene.reply.length;
      for (let i = 0; i < r; i += 3) {
        steps.push({ s, stage: "streaming", p, r: i, wait: 28 });
      }
      steps.push({ s, stage: "done", p, r, wait: 3400 });
    } else {
      steps.push({ s, stage: "generating", p, r: 0, wait: 2600 });
      steps.push({ s, stage: "done", p, r: 0, wait: 3800 });
    }
  });
  return steps;
};

const useDemo = (active) => {
  const timeline = useMemo(() => buildTimeline(), []);
  const [reduced] = useState(prefersReducedMotion);
  const [index, setIndex] = useState(() =>
    // Reduced motion shows the finished text reply and never advances.
    reduced ? timeline.findIndex((step) => step.stage === "done") : 0,
  );

  useEffect(() => {
    if (reduced || !active) return;
    const timer = setTimeout(
      () => setIndex((i) => (i + 1) % timeline.length),
      timeline[index].wait,
    );
    return () => clearTimeout(timer);
  }, [index, active, reduced, timeline]);

  return timeline[index];
};

const ChatWindow = ({ step }) => {
  const scene = SCRIPT[step.s];
  const showExchange = step.stage !== "typing";

  return (
    <div className="bg-ink-850 flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.9),0_0_0_1px_rgba(255,255,255,0.02),inset_0_1px_0_rgba(255,255,255,0.07)]">
      <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
        <div className="flex items-center gap-2">
          <img src={assets.logo} alt="" className="h-5 w-5 rounded-md" />
          <span className="text-[12px] font-medium text-white/80">
            New Chat
          </span>
        </div>
        <div
          className="seg !rounded-lg !p-[2px] text-[10px]"
          style={{
            "--seg-index": scene.mode === "image" ? 1 : 0,
            "--seg-count": 2,
          }}
        >
          <span className="seg-thumb !top-[2px] !bottom-[2px] !left-[2px] !rounded-md" />
          <button
            type="button"
            tabIndex={-1}
            aria-checked={scene.mode === "text"}
            className="!px-2 !py-0.5 !text-[10px]"
          >
            Text
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-checked={scene.mode === "image"}
            className="!px-2 !py-0.5 !text-[10px]"
          >
            Image
          </button>
        </div>
      </div>

      <div className="relative flex-1 space-y-3 overflow-hidden px-4 py-4">
        {showExchange && (
          <div
            key={`u-${step.s}`}
            className="animate-msg-right flex justify-end"
          >
            <p className="max-w-[80%] rounded-2xl rounded-tr-md border border-white/10 bg-white/[0.07] px-3 py-2 text-[11.5px] leading-snug text-white/90">
              {scene.prompt}
            </p>
          </div>
        )}

        {showExchange && (
          <div
            key={`a-${step.s}`}
            className="animate-msg-left flex items-start gap-2"
          >
            <img
              src={assets.logo}
              alt=""
              className="mt-0.5 h-5 w-5 shrink-0 rounded-md"
            />

            {step.stage === "thinking" && (
              <div className="flex items-center gap-1 rounded-2xl rounded-tl-md border border-white/10 bg-white/[0.04] px-3 py-2.5 text-white/70">
                <span className="typing-dot !h-1 !w-1" />
                <span className="typing-dot !h-1 !w-1" />
                <span className="typing-dot !h-1 !w-1" />
              </div>
            )}

            {scene.mode === "text" &&
              (step.stage === "streaming" || step.stage === "done") && (
                <pre className="max-w-[88%] rounded-2xl rounded-tl-md border border-white/10 bg-white/[0.04] px-3 py-2 font-mono text-[10.5px] leading-[1.55] whitespace-pre-wrap text-[#d9ccff]">
                  {scene.reply.slice(0, step.r)}
                  {step.stage === "streaming" && (
                    <span className="stream-caret" />
                  )}
                </pre>
              )}

            {scene.mode === "image" && step.stage === "generating" && (
              <div className="image-pending grid aspect-square w-[46%] place-items-center rounded-xl border border-white/10">
                <span className="relative z-10 rounded-full bg-black/40 px-2 py-0.5 text-[9.5px] text-white/80">
                  Generating image
                </span>
              </div>
            )}

            {scene.mode === "image" && step.stage === "done" && (
              <img
                src={scene.image}
                alt=""
                className="img-develop aspect-square w-[46%] rounded-xl border border-white/10 object-cover"
              />
            )}
          </div>
        )}
      </div>

      <div className="m-3 mt-0 flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.035] py-1.5 pr-1.5 pl-3">
        <span className="flex-1 truncate text-[11px] text-white/80">
          {step.stage === "typing" ? (
            <>
              {scene.prompt.slice(0, step.p)}
              <span className="stream-caret !w-[2px]" />
            </>
          ) : (
            <span className="text-white/35">Type your prompt here...</span>
          )}
        </span>
        <span className="from-brand to-brand-blue grid h-6 w-6 place-items-center rounded-lg bg-gradient-to-br text-white">
          <ArrowUpIcon size={13} strokeWidth={2.2} />
        </span>
      </div>
    </div>
  );
};

const HeroScene = () => {
  const parallaxRef = usePointerParallax();
  const [viewRef, inView] = useInView();
  const step = useDemo(inView);

  return (
    <div ref={viewRef} aria-hidden="true" className="relative w-full">
      <div
        ref={parallaxRef}
        className="hero-stage relative mx-auto h-[clamp(320px,98vw,420px)] w-full max-w-[560px] select-none sm:h-[500px]"
      >
        <div className="hero-rig">
          {/* Background geometry */}
          <div
            className="hero-layer"
            style={{ "--z": "-180px", left: "-6%", top: "6%" }}
          >
            <GeoRing size={260} spin="a" className="!relative" />
          </div>
          <div
            className="hero-layer"
            style={{ "--z": "-60px", right: "2%", bottom: "-2%" }}
          >
            <GeoCube size={58} />
          </div>
          <div
            className="hero-layer"
            style={{ "--z": "140px", left: "62%", top: "-2%" }}
          >
            <GeoOrb size={34} className="animate-float !relative" />
          </div>

          {/* Gallery card, furthest back */}
          <div
            className="hero-layer w-[46%]"
            style={{ "--z": "-100px", right: "-4%", top: "0%" }}
          >
            <div className="animate-float-slow bg-ink-800/90 rounded-2xl border border-white/10 p-2.5 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.9)]">
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-[10.5px] font-medium text-white/75">
                  Community images
                </span>
                <span className="bg-brand h-1.5 w-1.5 rounded-full" />
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {[gamingImg, streamImg, waterImg, jungleImg].map((src) => (
                  <img
                    key={src}
                    src={src}
                    alt=""
                    className="aspect-square w-full rounded-lg object-cover"
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Main chat window */}
          <div
            className="hero-layer h-[70%] w-[78%]"
            style={{ "--z": "0px", left: "4%", top: "14%" }}
          >
            <ChatWindow step={step} />
          </div>

          {/* History card, in front */}
          <div
            className="hero-layer w-[48%]"
            style={{ "--z": "80px", left: "-8%", bottom: "-2%" }}
          >
            <div className="animate-float bg-ink-700/95 rounded-2xl border border-white/10 p-3 shadow-[0_30px_60px_-24px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.08)] [animation-delay:-2s]">
              <div className="mb-2 flex items-center gap-1.5 rounded-lg border border-white/10 px-2 py-1 text-white/40">
                <SearchIcon size={11} />
                <span className="text-[9.5px]">Search conversations</span>
              </div>
              {[
                "Write a basic Express server",
                "Nature with trees, realistic",
                "Ideas for a weekend project",
              ].map((title, i) => (
                <div
                  key={title}
                  className={`relative mt-1 truncate rounded-lg px-2 py-1.5 text-[10px] ${
                    i === step.s ? "bg-brand/20 text-white" : "text-white/55"
                  } transition-colors duration-500`}
                >
                  {title}
                </div>
              ))}
            </div>
          </div>

          {/* Saved chip, front-most */}
          <div
            className="hero-layer"
            style={{ "--z": "130px", right: "-2%", bottom: "20%" }}
          >
            <div className="animate-float bg-ink-600/95 flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-[10.5px] text-white/85 shadow-[0_20px_40px_-16px_rgba(0,0,0,0.9)] [animation-delay:-4s]">
              <span className="grid h-4 w-4 place-items-center rounded-full bg-emerald-400/20 text-emerald-300">
                <CheckIcon size={10} strokeWidth={2.5} />
              </span>
              Saved to your history
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HeroScene;
