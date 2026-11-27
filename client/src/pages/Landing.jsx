import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { assets } from "../assets/assets";
import HeroScene from "../components/landing/HeroScene";
import {
  AskPanel,
  KeepPanel,
  StreamPanel,
} from "../components/landing/StoryPanels";
import NetworkCanvas from "../components/fx/NetworkCanvas";
import Reveal from "../components/fx/Reveal";
import Tilt from "../components/fx/Tilt";
import Words from "../components/fx/Words";
import { GeoCube, GeoRing } from "../components/fx/Geometry";
import {
  ArrowRightIcon,
  BookmarkIcon,
  ChatIcon,
  FlowIcon,
  HistoryIcon,
  ImageIcon,
  SparkIcon,
} from "../components/fx/Icons";

/*
 * Public landing page. Everything it claims maps to something the app does
 * today; see the README feature list and the server controllers.
 */

const CAPABILITIES = [
  {
    icon: ChatIcon,
    title: "AI conversations",
    body: "Ask anything and watch the reply stream in token by token as it is generated, instead of waiting for the full answer.",
  },
  {
    icon: SparkIcon,
    title: "Replies that follow the thread",
    body: "Recent messages travel with every prompt, so answers build on the conversation. Markdown and code are formatted and highlighted.",
  },
  {
    icon: HistoryIcon,
    title: "Persistent history",
    body: "Every chat is saved to your account. Search, reopen or delete conversations from the sidebar on any device.",
  },
  {
    icon: ImageIcon,
    title: "AI image generation",
    body: "Switch the composer to Image, describe what you want, and the picture is generated and added to the chat.",
  },
  {
    icon: BookmarkIcon,
    title: "Saved images",
    body: "Generated images stay with their conversations and in your image library. Publish the ones you like to the community gallery.",
  },
  {
    icon: FlowIcon,
    title: "Creative workflows",
    body: "Draft and refine a prompt in text mode, then generate it as an image in the same chat, with the whole process kept together.",
  },
];

const STEPS = [
  {
    label: "Ask",
    title: "Ask in text, or describe an image",
    body: "Type a question or describe a picture. Text and Image modes sit side by side in the same composer, and suggestions help you start.",
    Panel: AskPanel,
  },
  {
    label: "Watch it arrive",
    title: "Answers appear as they are written",
    body: "Text replies stream in live with formatted Markdown and code. Image requests run as a server job and land in the chat the moment they are ready.",
    Panel: StreamPanel,
  },
  {
    label: "Keep it",
    title: "Nothing gets lost",
    body: "Conversations are saved to your account. Images stay in your library, and anything you publish appears in the community gallery.",
    Panel: KeepPanel,
  },
];

const Nav = () => {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-all duration-500 ${
        scrolled
          ? "bg-ink-950/75 border-b border-white/[0.06] backdrop-blur-xl"
          : "border-b border-transparent"
      }`}
    >
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-[max(1rem,env(safe-area-inset-left))] sm:px-8">
        <Link to="/" aria-label="FastGPT home" className="min-w-0 shrink">
          <img
            src={assets.logo_full}
            alt="FastGPT"
            className="h-7 w-auto max-w-full sm:h-8"
          />
        </Link>

        <div className="hidden items-center gap-1 text-sm text-white/60 md:flex">
          {[
            ["Features", "#features"],
            ["How it works", "#how"],
            ["Credits", "#credits"],
          ].map(([label, href]) => (
            <a
              key={href}
              href={href}
              className="rounded-lg px-3 py-2 transition-colors hover:bg-white/[0.05] hover:text-white"
            >
              {label}
            </a>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Link
            to="/login"
            className="rounded-lg px-2.5 py-2 text-sm whitespace-nowrap text-white/75 transition-colors hover:text-white sm:px-3"
          >
            Sign in
          </Link>
          <Link
            to="/register"
            className="btn btn-primary h-9 px-3.5 text-sm whitespace-nowrap sm:px-4"
          >
            Get started
          </Link>
        </div>
      </nav>
    </header>
  );
};

const useActiveStep = (count) => {
  const refs = useRef([]);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActive(Number(entry.target.dataset.step));
          }
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    refs.current.slice(0, count).forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, [count]);

  return [refs, active];
};

const Landing = () => {
  const [stepRefs, activeStep] = useActiveStep(STEPS.length);

  return (
    <div className="theme-dark bg-ink-950 relative min-h-screen overflow-x-clip text-white">
      <Nav />

      {/* ------------------------------------------------------------ Hero */}
      <section className="relative overflow-hidden pt-24 pb-12 sm:pt-32 sm:pb-16 lg:min-h-svh lg:pb-24">
        <div className="absolute inset-0">
          <NetworkCanvas className="absolute inset-0 opacity-70" />
          <div className="absolute inset-0 bg-[radial-gradient(60%_50%_at_70%_40%,rgba(116,102,247,0.16),transparent_70%)]" />
          <div className="to-ink-950 absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent" />
        </div>

        <div className="relative mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] items-center gap-8 px-5 sm:gap-14 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-10">
          <div className="max-w-xl min-w-0">
            <p className="animate-fade-up inline-flex max-w-full items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-white/70">
              <span className="relative flex h-1.5 w-1.5 shrink-0">
                <span className="bg-brand absolute inset-0 animate-[pulse-ring_2s_ease-out_infinite] rounded-full" />
                <span className="bg-brand relative h-1.5 w-1.5 rounded-full" />
              </span>
              AI chat and image generation in one workspace
            </p>

            <h1 className="mt-6 text-[clamp(2.15rem,10.5vw,2.6rem)] leading-[1.05] font-semibold tracking-tight sm:text-6xl">
              <Words text="Ask, create and" delay={100} />
              <br />
              <Words
                text="keep every idea."
                delay={340}
                whole
                innerClassName="bg-gradient-to-r from-white via-[#d9c6ff] to-[#9fc0ff] bg-clip-text pb-1 text-transparent"
              />
            </h1>

            <p
              className="animate-fade-up mt-5 max-w-lg text-[15px] leading-relaxed text-white/60 sm:mt-6 sm:text-lg"
              style={{ animationDelay: "600ms" }}
            >
              FastGPT streams answers from Google&apos;s Gemini models as they
              are written, remembers the conversation, and turns your prompts
              into images you can keep or share.
            </p>

            <div
              className="animate-fade-up mt-8 grid gap-3 sm:mt-9 sm:flex sm:flex-wrap sm:items-center"
              style={{ animationDelay: "750ms" }}
            >
              <Link to="/register" className="btn btn-primary h-12 px-6">
                Start with 20 free credits
                <ArrowRightIcon size={17} className="btn-arrow" />
              </Link>
              <Link
                to="/login"
                className="btn h-12 border border-white/15 bg-white/[0.04] px-6 text-white/85 hover:border-white/25 hover:bg-white/[0.07]"
              >
                Sign in
              </Link>
            </div>

            <p
              className="animate-fade-up mt-6 text-xs text-white/40"
              style={{ animationDelay: "900ms" }}
            >
              1 credit per text reply, 2 per image. No card needed to start.
            </p>
          </div>

          <div
            className="animate-card-in min-w-0"
            style={{ animationDelay: "250ms" }}
          >
            <HeroScene />
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------- Features */}
      <section
        id="features"
        className="relative scroll-mt-20 py-16 sm:py-24 lg:py-32"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <Reveal className="max-w-2xl">
            <p className="text-sm font-medium text-[#c4a1ff]">What it does</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">
              One place for conversations and the images they inspire.
            </h2>
          </Reveal>

          <div className="mt-10 grid gap-4 sm:mt-14 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {CAPABILITIES.map(({ icon, title, body }, i) => {
              const Icon = icon;
              return (
                <Reveal key={title} delay={(i % 3) * 90}>
                  <Tilt
                    max={7}
                    className="h-full rounded-3xl border border-white/[0.08] bg-gradient-to-b from-white/[0.05] to-white/[0.015] p-6 shadow-[0_30px_60px_-40px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.06)]"
                  >
                    <div className="pop bg-ink-700 grid h-12 w-12 place-items-center rounded-2xl border border-white/10 text-[#c9b0ff] shadow-[0_14px_30px_-12px_rgba(116,102,247,0.6),inset_0_1px_0_rgba(255,255,255,0.1)]">
                      <Icon size={22} />
                    </div>
                    <h3
                      className="pop mt-6 text-lg font-medium"
                      style={{ "--pop": "18px" }}
                    >
                      {title}
                    </h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-white/55">
                      {body}
                    </p>
                  </Tilt>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------- How it works */}
      <section
        id="how"
        className="bg-ink-900/60 relative scroll-mt-20 border-y border-white/[0.06] py-16 sm:py-24 lg:py-32"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <Reveal className="max-w-2xl">
            <p className="text-sm font-medium text-[#c4a1ff]">How it works</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">
              From a prompt to something worth keeping.
            </h2>
          </Reveal>

          <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-12 sm:mt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-20">
            {/* Steps */}
            <ol className="flex min-w-0 flex-col gap-12 lg:gap-0">
              {STEPS.map((step, i) => {
                const { label, title, body } = step;
                const Panel = step.Panel;
                return (
                  <li
                    key={label}
                    ref={(el) => (stepRefs.current[i] = el)}
                    data-step={i}
                    className="lg:flex lg:min-h-[70vh] lg:items-center"
                  >
                    <div
                      className={`transition-all duration-700 ${
                        activeStep === i ? "lg:opacity-100" : "lg:opacity-35"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`grid h-9 w-9 place-items-center rounded-xl border text-sm font-medium transition-all duration-500 ${
                            activeStep === i
                              ? "border-brand/50 bg-brand/20 text-white shadow-[0_10px_24px_-10px_rgba(164,86,247,0.8)]"
                              : "border-white/10 text-white/50"
                          }`}
                        >
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <span className="text-sm text-white/50">{label}</span>
                      </div>
                      <h3 className="mt-5 text-2xl font-medium sm:text-3xl">
                        {title}
                      </h3>
                      <p className="mt-3 max-w-md text-[15px] leading-relaxed text-white/55">
                        {body}
                      </p>

                      {/* Inline illustration on small screens */}
                      <Reveal className="mt-7 h-[clamp(300px,88vw,360px)] lg:hidden">
                        <Panel />
                      </Reveal>
                    </div>
                  </li>
                );
              })}
            </ol>

            {/* Sticky illustration on large screens */}
            <div className="hidden lg:block">
              <div className="sticky top-[15vh] h-[70vh]">
                <div className="story-stack relative h-full">
                  {STEPS.map((step, i) => {
                    const Panel = step.Panel;
                    return (
                      <div
                        key={step.label}
                        className="story-panel"
                        aria-hidden={activeStep !== i}
                        data-pos={
                          i === activeStep
                            ? "current"
                            : i < activeStep
                              ? "past"
                              : "next"
                        }
                      >
                        <Panel />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------- Credits */}
      <section
        id="credits"
        className="relative scroll-mt-20 py-16 sm:py-24 lg:py-32"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-medium text-[#c4a1ff]">Credits</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">
              Simple, pay-as-you-go usage.
            </h2>
            <p className="mt-4 text-white/55">
              Every account starts with free credits. Top up through Stripe
              Checkout whenever you need more.
            </p>
          </Reveal>

          <div className="mx-auto mt-10 grid max-w-5xl gap-4 sm:mt-14 sm:grid-cols-3 sm:gap-5">
            {[
              ["20", "free credits", "Added to every new account."],
              [
                "1",
                "credit per text reply",
                "Charged when the reply is delivered.",
              ],
              [
                "2",
                "credits per image",
                "Refunded automatically if generation fails.",
              ],
            ].map(([value, label, note], i) => (
              <Reveal key={label} delay={i * 100}>
                <Tilt
                  max={8}
                  className="bg-ink-850 h-full rounded-3xl border border-white/[0.08] p-6 text-center shadow-[0_30px_60px_-40px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.06)] md:p-7"
                >
                  <p
                    className="pop bg-gradient-to-b from-white to-white/55 bg-clip-text text-5xl font-semibold text-transparent md:text-6xl"
                    style={{ "--pop": "36px" }}
                  >
                    {value}
                  </p>
                  <p
                    className="pop mt-2 font-medium"
                    style={{ "--pop": "20px" }}
                  >
                    {label}
                  </p>
                  <p className="mt-2 text-sm text-white/45">{note}</p>
                </Tilt>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- CTA */}
      <section className="relative px-5 pb-16 sm:px-8 sm:pb-24 lg:pb-32">
        <Reveal className="mx-auto max-w-5xl">
          <div className="bg-ink-850 relative overflow-hidden rounded-[2rem] border border-white/10 px-5 py-12 text-center shadow-[0_60px_120px_-60px_rgba(116,102,247,0.55),inset_0_1px_0_rgba(255,255,255,0.08)] sm:px-12 sm:py-20">
            <NetworkCanvas
              className="absolute inset-0 opacity-60"
              density={0.7}
            />
            <GeoRing
              size={340}
              spin="b"
              className="-top-40 -left-24 opacity-60"
            />
            <div className="absolute -right-6 -bottom-6 hidden [perspective:600px] sm:block">
              <GeoCube size={90} />
            </div>
            <div className="relative">
              <h2 className="text-3xl font-semibold tracking-tight sm:text-5xl">
                Start a conversation.
              </h2>
              <p className="mx-auto mt-4 max-w-md text-white/55">
                Create an account in a few seconds. Your first 20 credits are on
                us.
              </p>
              <div className="mt-8 grid gap-3 sm:mt-9 sm:flex sm:flex-wrap sm:justify-center">
                <Link to="/register" className="btn btn-primary h-12 px-7">
                  Create your account
                  <ArrowRightIcon size={17} className="btn-arrow" />
                </Link>
                <Link
                  to="/login"
                  className="btn h-12 border border-white/15 bg-white/[0.04] px-6 text-white/85 hover:border-white/25"
                >
                  I already have one
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-white/[0.06] py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-5 text-sm text-white/40 sm:flex-row sm:px-8">
          <img
            src={assets.logo_full}
            alt="FastGPT"
            className="h-7 w-auto opacity-80"
          />
          <p>&copy; {new Date().getFullYear()} FastGPT</p>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
