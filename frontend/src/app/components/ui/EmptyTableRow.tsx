import type { ReactNode } from 'react';
import { SearchX } from 'lucide-react';

/**
 * Full-width empty-state row for admin tables (e.g. a search with no
 * matches). Rendered inside <tbody> so the column headers stay visible.
 * `action` is the next step: clear the search, or add the first one.
 */
export default function EmptyTableRow({
  colSpan,
  message,
  action,
}: {
  colSpan: number;
  message: string;
  action?: ReactNode;
}) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-16 text-center">
        <div className="flex flex-col items-center gap-3 opacity-65">
          <SearchX className="h-8 w-8" strokeWidth={1.5} />
          <p className="text-base">{message}</p>
        </div>
        {action && <div className="mt-4 flex justify-center">{action}</div>}
      </td>
    </tr>
  );
}
