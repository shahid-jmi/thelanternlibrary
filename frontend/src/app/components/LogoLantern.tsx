import logoLantern from '@/assets/logo-lantern.webp';

// The lantern from the shop's logo, cut out on its own (also the tab icon).
// Used as a mask so it takes the text colour of its className (text-accent
// and so on). Size it by height: the width follows from the aspect ratio.
const maskImage = `url(${logoLantern})`;

export default function LogoLantern({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      style={{ maskImage, WebkitMaskImage: maskImage }}
      className={`block aspect-[168/354] shrink-0 bg-current mask-contain mask-center mask-no-repeat ${className}`.trim()}
    />
  );
}
