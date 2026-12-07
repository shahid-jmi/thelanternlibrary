import type { OrderStatus } from '@/app/api/types';
import type { BadgeTone } from '@/app/components/ui';

// Colour by what the order needs: gold = waiting on the shop, lake = done,
// red = went wrong, plain = in transit, faded = never went ahead.
// Keyed by string (not OrderStatus) so statuses that only some branches know
// about (online payment's awaiting_payment / expired) can be listed here.
const TONES: Partial<Record<string, BadgeTone>> = {
  awaiting_payment: 'muted',
  expired: 'muted',
  placed: 'gold',
  packed: 'gold',
  shipped: 'neutral',
  delivered: 'success',
  returned: 'danger',
  cancelled: 'danger',
};

export const orderStatusTone = (status: OrderStatus): BadgeTone => TONES[status] ?? 'neutral';
