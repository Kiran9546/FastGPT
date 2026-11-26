import { useEffect, useRef, useState } from "react";

/*
 * Motion helpers shared by every page.
 *
 * Everything here writes CSS custom properties instead of React state, so
 * pointer movement never re-renders a component. The matching CSS lives in
 * index.css (.tilt, .depth, .reveal).
 *
 * Pointer effects only run for a fine pointer that can hover (a mouse or
 * trackpad). Touch devices get the CSS fallbacks: press states and slow
 * ambient motion instead of pointer-driven tilt. Everything is skipped when
 * the user asks the OS for reduced motion.
 */

const matches = (query) =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia(query).matches;

export const prefersReducedMotion = () =>
  matches("(prefers-reduced-motion: reduce)");

export const hasFinePointer = () =>
  matches("(hover: hover) and (pointer: fine)");

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/*
 * 3D tilt toward the pointer while it is over the element.
 * Writes --rx/--ry (rotation) and --mx/--my (light position).
 */
export function useTilt({ max = 6 } = {}) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !hasFinePointer() || prefersReducedMotion()) return;

    let frame = 0;

    /*
     * Hold the current angle while a button is pressed. If the surface kept
     * turning between mousedown and mouseup, the two could land on different
     * elements and the click would be lost.
     */
    let pressed = false;
    const onDown = () => {
      pressed = true;
      cancelAnimationFrame(frame);
    };
    const onUp = () => {
      pressed = false;
    };

    const onMove = (event) => {
      if (pressed) return;
      const { clientX, clientY } = event;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const x = clamp((clientX - rect.left) / rect.width, 0, 1);
        const y = clamp((clientY - rect.top) / rect.height, 0, 1);
        el.style.setProperty("--ry", `${((x - 0.5) * max * 2).toFixed(2)}deg`);
        el.style.setProperty("--rx", `${((0.5 - y) * max * 2).toFixed(2)}deg`);
        el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
        el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
      });
    };

    const onEnter = () => el.classList.add("is-tilting");

    const onLeave = () => {
      cancelAnimationFrame(frame);
      pressed = false;
      el.classList.remove("is-tilting");
      el.style.setProperty("--rx", "0deg");
      el.style.setProperty("--ry", "0deg");
    };

    el.addEventListener("pointerenter", onEnter);
    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);

    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointerenter", onEnter);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
    };
  }, [max]);

  return ref;
}

/*
 * Page-wide pointer parallax. Writes --px/--py (-1..1, relative to the
 * element's centre) so descendants can move by their own depth (--d).
 */
export function usePointerParallax() {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !hasFinePointer() || prefersReducedMotion()) return;

    let frame = 0;

    const onMove = (event) => {
      const { clientX, clientY } = event;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const x = clamp((clientX - cx) / (window.innerWidth / 2), -1, 1);
        const y = clamp((clientY - cy) / (window.innerHeight / 2), -1, 1);
        el.style.setProperty("--px", x.toFixed(3));
        el.style.setProperty("--py", y.toFixed(3));
      });
    };

    const onLeave = () => {
      cancelAnimationFrame(frame);
      el.style.setProperty("--px", "0");
      el.style.setProperty("--py", "0");
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return ref;
}

/*
 * One IntersectionObserver for every .reveal element on the page. Each
 * element is revealed once and then forgotten.
 */
let revealObserver = null;

const getRevealObserver = () => {
  if (revealObserver) return revealObserver;
  revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        }
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
  );
  return revealObserver;
};

export function useReveal() {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (typeof IntersectionObserver === "undefined" || prefersReducedMotion()) {
      el.classList.add("is-visible");
      return;
    }

    const observer = getRevealObserver();
    observer.observe(el);
    return () => observer.unobserve(el);
  }, []);

  return ref;
}

/* Whether an element is on screen; used to pause off-screen animation. */
export function useInView({ rootMargin = "0px", initial = true } = {}) {
  const ref = useRef(null);
  const [inView, setInView] = useState(initial);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [rootMargin]);

  return [ref, inView];
}

/* Counts up to a number when it changes; instant with reduced motion. */
export function useCountUp(target, duration = 900) {
  const [value, setValue] = useState(0);
  const fromRef = useRef(0);

  useEffect(() => {
    const end = Number(target) || 0;
    const start = fromRef.current;
    let frame = 0;
    const began = performance.now();

    const tick = (now) => {
      const progress = Math.min(1, (now - began) / duration);
      const eased = 1 - Math.pow(1 - progress, 4);
      const current = Math.round(start + (end - start) * eased);
      setValue(current);
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        fromRef.current = end;
      }
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return prefersReducedMotion() ? Number(target) || 0 : value;
}

/* A short horizontal shake for invalid input or a failed request. */
export function shake(el) {
  if (!el || typeof el.animate !== "function" || prefersReducedMotion()) return;
  el.animate(
    [
      { transform: "translateX(0)" },
      { transform: "translateX(-8px)" },
      { transform: "translateX(7px)" },
      { transform: "translateX(-5px)" },
      { transform: "translateX(3px)" },
      { transform: "translateX(0)" },
    ],
    { duration: 440, easing: "cubic-bezier(.36,.07,.19,.97)" },
  );
}

/* Splits a heading into words for the .words rise-in animation. */
export const splitWords = (text) =>
  text.split(" ").map((word, index) => ({ word, index }));
