import LanternMark from '@/app/components/LanternMark';

/**
 * The lantern on the "lost" pages (404 and load error): hanging from a cord,
 * it swings as if just brushed past and settles still, while its glow keeps
 * breathing behind it (.lost-lantern in index.css; still with reduced motion).
 */
export default function SwingingLantern() {
  return (
    <div
      aria-hidden="true"
      className="lost-lantern relative mx-auto flex w-fit flex-col items-center"
    >
      <span className="h-8 w-px bg-accent/50" />
      <span className="lost-lantern-glow absolute bottom-4 left-1/2 h-14 w-14 -translate-x-1/2 rounded-full bg-accent/40 blur-md" />
      <LanternMark className="relative h-20 w-auto text-accent opacity-90" />
    </div>
  );
}
