"use client";

import { useEffect, useRef } from "react";

/**
 * Ambient "computer science" background: a slow constellation of connected
 * nodes (networks / graph algorithms) with drifting binary digits. Sits behind
 * the page content at very low opacity so text stays readable.
 *
 * Pauses when the tab is hidden, caps the frame rate, respects
 * prefers-reduced-motion, and scales the particle count to the viewport.
 */
export default function LiveBackground() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    type Node = { x: number; y: number; vx: number; vy: number; r: number };
    type Bit = { x: number; y: number; speed: number; char: string; alpha: number };

    let width = 0;
    let height = 0;
    let nodes: Node[] = [];
    let bits: Bit[] = [];
    let raf = 0;
    let last = 0;
    let frame = 0;

    // Mostly binary, with a few code glyphs so it reads as a CS background.
    const GLYPHS = ["0", "1", "0", "1", "{", "}", ";", "=", "<", ">"];
    const randomGlyph = () =>
      GLYPHS[Math.floor(Math.random() * GLYPHS.length)];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const nodeCount = Math.round(
        Math.min(80, Math.max(28, (width * height) / 30000))
      );
      nodes = Array.from({ length: nodeCount }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.16,
        vy: (Math.random() - 0.5) * 0.16,
        r: Math.random() * 1.2 + 0.6,
      }));

      const bitCount = Math.round(
        Math.min(46, Math.max(14, width / 32))
      );
      bits = Array.from({ length: bitCount }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        speed: 0.12 + Math.random() * 0.35,
        char: randomGlyph(),
        alpha: 0.06 + Math.random() * 0.18,
      }));
    };

    const draw = () => {
      frame += 1;
      ctx.clearRect(0, 0, width, height);

      // Connections first, so the dots sit on top of their lines.
      for (let i = 0; i < nodes.length; i += 1) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j += 1) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 150) {
            const strength = 1 - dist / 150;
            ctx.strokeStyle = `rgba(99, 102, 241, ${0.12 * strength})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      nodes.forEach((node, index) => {
        node.x += node.vx;
        node.y += node.vy;
        if (node.x < -20) node.x = width + 20;
        if (node.x > width + 20) node.x = -20;
        if (node.y < -20) node.y = height + 20;
        if (node.y > height + 20) node.y = -20;

        const pulse = 0.3 + 0.14 * Math.sin(frame * 0.022 + index * 0.7);

        ctx.beginPath();
        ctx.arc(node.x, node.y, node.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(129, 140, 248, ${pulse})`;
        ctx.fill();
      });

      ctx.font =
        "11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      for (const bit of bits) {
        ctx.fillStyle = `rgba(99, 102, 241, ${bit.alpha})`;
        ctx.fillText(bit.char, bit.x, bit.y);
        bit.y -= bit.speed;
        if (bit.y < -8) {
          bit.y = height + 8;
          bit.x = Math.random() * width;
          bit.char = randomGlyph();
        }
      }
    };

    const loop = (time: number) => {
      raf = requestAnimationFrame(loop);
      // ~30fps is plenty for a background and keeps the CPU quiet.
      if (time - last < 33) return;
      last = time;
      draw();
    };

    resize();
    draw();

    if (!reduceMotion) {
      raf = requestAnimationFrame(loop);
    }

    const onResize = () => {
      resize();
      if (reduceMotion) draw();
    };

    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && !reduceMotion) {
        last = 0;
        raf = requestAnimationFrame(loop);
      }
    };

    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[1] opacity-80"
    />
  );
}
