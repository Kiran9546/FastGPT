import { useEffect, useRef } from "react";
import { hasFinePointer, prefersReducedMotion } from "../../fx/motion";

/*
 * A drifting node graph: points connect when they come close, the pointer
 * gently pulls nearby nodes and links to them, and small pulses travel along
 * links. It is a visual for "connected ideas", not data.
 *
 * Cost control:
 *  - node count scales with the canvas area and drops on touch devices
 *  - links are batched into a few alpha buckets (4 strokes instead of ~400)
 *  - the loop stops while the canvas is off screen or the tab is hidden
 *  - device pixel ratio is capped at 2
 *  - reduced motion draws one still frame
 *
 * On touch, a tap acts as a short-lived pointer, so the effect still
 * responds without needing hover.
 */

const COLORS = [
  [164, 86, 247],
  [61, 129, 246],
  [200, 180, 255],
];

const BUCKETS = 4;

const NetworkCanvas = ({ className = "", density = 1, interactive = true }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduced = prefersReducedMotion();
    const fine = hasFinePointer();

    let width = 0;
    let height = 0;
    let linkDistance = 120;
    let nodes = [];
    let pulses = [];
    let frame = 0;
    let running = false;
    let onScreen = true;
    let lastPulse = 0;

    const pointer = { x: -9999, y: -9999, expires: Infinity };

    const seed = () => {
      const base = Math.min(80, Math.max(16, (width * height) / 15000));
      const count = Math.round(base * density * (fine ? 1 : 0.55));
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.24,
        vy: (Math.random() - 0.5) * 0.24,
        r: Math.random() * 1.3 + 0.8,
        c: COLORS[(Math.random() * COLORS.length) | 0],
        ox: 0,
        oy: 0,
      }));
      pulses = [];
    };

    const step = (now) => {
      if (pointer.expires < now) {
        pointer.x = -9999;
        pointer.y = -9999;
      }

      for (const node of nodes) {
        node.x += node.vx;
        node.y += node.vy;

        if (node.x < -20) node.x = width + 20;
        else if (node.x > width + 20) node.x = -20;
        if (node.y < -20) node.y = height + 20;
        else if (node.y > height + 20) node.y = -20;

        const dx = pointer.x - node.x;
        const dy = pointer.y - node.y;
        const distance = Math.hypot(dx, dy);
        const reach = 170;

        if (distance < reach) {
          const pull = (1 - distance / reach) * 0.12;
          node.ox += (dx * pull - node.ox) * 0.08;
          node.oy += (dy * pull - node.oy) * 0.08;
        } else {
          node.ox *= 0.92;
          node.oy *= 0.92;
        }
      }

      // Spawn a pulse along a random short link now and then.
      if (now - lastPulse > 900 && pulses.length < 4 && nodes.length > 1) {
        lastPulse = now;
        const a = nodes[(Math.random() * nodes.length) | 0];
        let best = null;
        let bestDistance = linkDistance;
        for (const b of nodes) {
          if (b === a) continue;
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < bestDistance) {
            bestDistance = d;
            best = b;
          }
        }
        if (best) pulses.push({ a, b: best, t: 0 });
      }

      pulses = pulses.filter((pulse) => (pulse.t += 0.014) < 1);
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      const paths = Array.from({ length: BUCKETS }, () => new Path2D());
      const maxSq = linkDistance * linkDistance;

      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        const ax = a.x + a.ox;
        const ay = a.y + a.oy;
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const bx = b.x + b.ox;
          const by = b.y + b.oy;
          const dSq = (ax - bx) ** 2 + (ay - by) ** 2;
          if (dSq > maxSq) continue;
          const strength = 1 - Math.sqrt(dSq) / linkDistance;
          const bucket = Math.min(BUCKETS - 1, Math.floor(strength * BUCKETS));
          paths[bucket].moveTo(ax, ay);
          paths[bucket].lineTo(bx, by);
        }
      }

      ctx.lineWidth = 1;
      paths.forEach((path, bucket) => {
        ctx.strokeStyle = `rgba(190, 170, 255, ${((bucket + 1) / BUCKETS) * 0.22})`;
        ctx.stroke(path);
      });

      // Links from the pointer to nodes it is close to.
      if (pointer.x > -9000) {
        const pointerPath = new Path2D();
        for (const node of nodes) {
          const nx = node.x + node.ox;
          const ny = node.y + node.oy;
          if (Math.hypot(pointer.x - nx, pointer.y - ny) < 150) {
            pointerPath.moveTo(pointer.x, pointer.y);
            pointerPath.lineTo(nx, ny);
          }
        }
        ctx.strokeStyle = "rgba(164, 86, 247, 0.28)";
        ctx.stroke(pointerPath);
      }

      for (const node of nodes) {
        const [r, g, b] = node.c;
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.85)`;
        ctx.beginPath();
        ctx.arc(node.x + node.ox, node.y + node.oy, node.r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const pulse of pulses) {
        const x =
          pulse.a.x +
          pulse.a.ox +
          (pulse.b.x + pulse.b.ox - pulse.a.x - pulse.a.ox) * pulse.t;
        const y =
          pulse.a.y +
          pulse.a.oy +
          (pulse.b.y + pulse.b.oy - pulse.a.y - pulse.a.oy) * pulse.t;
        const fade = Math.sin(pulse.t * Math.PI);
        ctx.fillStyle = `rgba(164, 86, 247, ${0.18 * fade})`;
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(235, 225, 255, ${0.9 * fade})`;
        ctx.beginPath();
        ctx.arc(x, y, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const loop = (now) => {
      step(now);
      draw();
      frame = requestAnimationFrame(loop);
    };

    const start = () => {
      if (running || reduced || !onScreen || document.hidden) return;
      running = true;
      frame = requestAnimationFrame(loop);
    };

    const stop = () => {
      running = false;
      cancelAnimationFrame(frame);
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      width = rect.width;
      height = rect.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      linkDistance = Math.min(150, Math.max(90, Math.sqrt(width * height) / 7));
      seed();
      if (!running) draw();
    };

    const toLocal = (event) => {
      const rect = canvas.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };

    const onPointerMove = (event) => {
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      const { x, y } = toLocal(event);
      pointer.x = x;
      pointer.y = y;
      pointer.expires = Infinity;
    };

    const onPointerDown = (event) => {
      if (event.pointerType !== "touch") return;
      const { x, y } = toLocal(event);
      pointer.x = x;
      pointer.y = y;
      pointer.expires = performance.now() + 1400;
    };

    const onPointerLeave = () => {
      pointer.x = -9999;
      pointer.y = -9999;
    };

    const onVisibility = () => (document.hidden ? stop() : start());

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);

    const intersection = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen) start();
      else stop();
    });
    intersection.observe(canvas);

    document.addEventListener("visibilitychange", onVisibility);

    if (interactive && !reduced) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("pointerdown", onPointerDown, { passive: true });
      document.documentElement.addEventListener("pointerleave", onPointerLeave);
    }

    resize();
    start();

    return () => {
      stop();
      resizeObserver.disconnect();
      intersection.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      document.documentElement.removeEventListener(
        "pointerleave",
        onPointerLeave,
      );
    };
  }, [density, interactive]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none block h-full w-full ${className}`}
    />
  );
};

export default NetworkCanvas;
