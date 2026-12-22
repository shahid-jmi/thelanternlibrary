import { useEffect, useRef } from 'react';
import { createLeafRenderer, type LeafPose } from '@/app/lib/leafRenderer';

interface Leaf {
  /** Which empty strip of the hero it falls through, so it never sits behind text. */
  lane: 'start' | 'gap' | 'end';
  /** Where in its fall the leaf starts, 0 to 1. */
  phase: number;
  /** Fall speed, px per second. */
  speed: number;
  size: number;
  /** 0 is rust, 1 is gold. */
  tint: number;
}

const WIDE_LEAVES: Leaf[] = [
  { lane: 'gap', phase: 0.18, speed: 20, size: 36, tint: 0.1 },
  { lane: 'end', phase: 0.52, speed: 24, size: 32, tint: 0.55 },
  { lane: 'start', phase: 0.8, speed: 17, size: 36, tint: 0.25 },
];
const NARROW_LEAVES: Leaf[] = [{ lane: 'end', phase: 0.3, speed: 20, size: 26, tint: 0.3 }];

// The hero's layout in px (1rem is 18px): its two columns start at 1024.
const WIDE_FROM = 1024;
const WIDE_CONTENT = 1224;
const NARROW_CONTENT = 648;
/** How far above and below the section a leaf travels before it loops. */
const OVERSHOOT = 120;

/** The leaf's resting distance from the reading-start edge, and how far it may sway. */
function laneFor(leaf: Leaf, width: number): { centre: number; sway: number } {
  const wide = width >= WIDE_FROM;
  const margin = Math.max(wide ? 36 : 18, (width - (wide ? WIDE_CONTENT : NARROW_CONTENT)) / 2);
  // The gap sits just before the middle, because the photo column is narrower.
  if (leaf.lane === 'gap') return { centre: width / 2 - (width - margin * 2) * 0.0557, sway: 8 };
  // In a slim margin the leaf rests partly off-screen instead of behind the text.
  const inset = Math.min(margin / 2, margin - leaf.size);
  return {
    centre: leaf.lane === 'start' ? inset : width - inset,
    sway: Math.min(46, Math.max(4, margin / 2 - leaf.size)),
  };
}

function pose(leaf: Leaf, seconds: number, width: number, height: number): LeafPose {
  const { phase } = leaf;
  const span = height + OVERSHOOT * 2;
  const { centre, sway } = laneFor(leaf, width);
  const across = document.documentElement.dir === 'rtl' ? width - centre : centre;
  return {
    x: across + Math.sin(seconds * 0.5 + phase * 9) * sway,
    y: ((seconds * leaf.speed + phase * span) % span) - OVERSHOOT,
    size: leaf.size,
    tint: leaf.tint,
    rotation: [
      0.5 + Math.sin(seconds * 0.6 + phase * 5) * 0.7,
      Math.sin(seconds * 0.45 + phase * 7) * 0.9,
      phase * 6 + seconds * 0.16,
    ],
  };
}

/**
 * A few 3D Chinar leaves falling slowly behind the parent's content. Purely
 * decorative: draws nothing without WebGL2, holds still for reduced motion,
 * and stops working while scrolled out of view.
 */
export default function DriftingLeaves({ className = '' }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'block h-full w-full';
    const renderer = createLeafRenderer(canvas);
    if (!renderer) return;
    host.appendChild(canvas);

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let seconds = 0;
    let last = 0;

    const draw = () => {
      const { clientWidth: width, clientHeight: height } = host;
      const leaves = width < WIDE_FROM ? NARROW_LEAVES : WIDE_LEAVES;
      renderer.draw(
        width,
        height,
        leaves.map((leaf) => pose(leaf, seconds, width, height))
      );
    };
    const tick = (now: number) => {
      // Capped so leaves carry on from where they were after a pause.
      seconds += Math.min((now - last) / 1000, 0.1);
      last = now;
      draw();
      frame = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };

    const visibility = new IntersectionObserver((entries) => {
      if (!entries[entries.length - 1].isIntersecting) stop();
      else if (!still && !frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    });
    const resize = new ResizeObserver(draw);
    visibility.observe(host);
    resize.observe(host);

    return () => {
      stop();
      visibility.disconnect();
      resize.disconnect();
      renderer.dispose();
      canvas.remove();
    };
  }, []);

  return <div ref={hostRef} aria-hidden="true" className={`pointer-events-none ${className}`} />;
}
