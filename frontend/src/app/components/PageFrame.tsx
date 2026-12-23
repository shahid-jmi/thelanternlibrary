import { createContext, useContext, type ReactNode } from 'react';

/**
 * True inside a layout that already provides the page's frame (the admin
 * layout, with its sidebar). PageFrame then adds no padding or width of its
 * own, so pages don't need to know which layout they are rendered in.
 */
export const InsideLayoutFrame = createContext(false);

export default function PageFrame({
  children,
  compact = false,
  loading = false,
}: {
  children: ReactNode;
  compact?: boolean;
  /** Fills the screen, so the footer isn't in view to jump when the content arrives. */
  loading?: boolean;
}) {
  const insideLayout = useContext(InsideLayoutFrame);
  if (insideLayout) return <div className="min-w-0">{children}</div>;

  return (
    <main
      className={`mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 ${compact ? 'py-16' : 'py-10'} ${loading ? 'min-h-screen' : ''}`}
    >
      {children}
    </main>
  );
}
