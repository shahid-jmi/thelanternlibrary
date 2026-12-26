import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/app/auth/AuthContext';
import DatePicker from '@/app/components/DatePicker';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { getErrorMessage } from '@/app/api/client';
import {
  downloadOrdersCsv,
  downloadStockCsv,
  getSalesReport,
  saveBlob,
  type SalesReport,
} from '@/app/api/adminTools';
import { formatPrice } from '@/app/lib/format';
import { cn } from '@/app/lib/cn';
import StatusMessage from '@/app/components/StatusMessage';
import { Button } from '@/app/components/ui';
import RetryMessage from '@/app/components/RetryMessage';
import { BlockSkeleton } from '@/app/components/Skeletons';

// Dates are the shop's (India), whatever the admin's own time zone.
const shopToday = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const daysBefore = (day: string, days: number) => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
};

const PRESETS = ['7', '30', '90', 'year'] as const;
type Preset = (typeof PRESETS)[number] | 'custom';

const rangeFor = (preset: Preset, today: string) =>
  preset === 'year'
    ? { from: `${today.slice(0, 4)}-01-01`, to: today }
    : { from: daysBefore(today, Number(preset) - 1), to: today };

/** Sales by period, best sellers, and the CSV downloads for accounting. */
export default function ReportsPanel() {
  const { t } = useTranslation();
  const { isSuperAdmin } = useAuth();
  const today = shopToday();
  const [preset, setPreset] = useState<Preset>('30');
  const [range, setRange] = useState(() => rangeFor('30', today));
  const [error, setError] = useState('');
  const spanDays = (Date.parse(range.to) - Date.parse(range.from)) / 86_400_000 + 1;
  const groupBy = spanDays > 62 ? 'month' : 'day';

  const reportQuery = useQuery({
    queryKey: ['admin', 'reports', 'sales', range.from, range.to, groupBy],
    queryFn: () => getSalesReport({ ...range, groupBy }),
    enabled: range.from <= range.to,
    placeholderData: keepPreviousData,
  });
  const ordersCsv = useMutation({
    mutationFn: () => downloadOrdersCsv(range.from, range.to),
    onSuccess: (blob) => saveBlob(blob, `orders-${range.from}-to-${range.to}.csv`),
    onError: (requestError) => setError(getErrorMessage(requestError)),
  });
  const stockCsv = useMutation({
    mutationFn: downloadStockCsv,
    onSuccess: (blob) => saveBlob(blob, `stock-${today}.csv`),
    onError: (requestError) => setError(getErrorMessage(requestError)),
  });

  const choose = (next: Preset) => {
    setPreset(next);
    if (next !== 'custom') setRange(rangeFor(next, today));
  };
  const report = reportQuery.data;

  return (
    <section>
      <p className="mb-4 max-w-2xl text-sm opacity-70">{t('admin.reports.intro')}</p>

      {/* Filters: one row above everything they control. */}
      <div className="mb-6 flex flex-wrap items-end gap-3">
        <div role="tablist" aria-label={t('admin.reports.range')} className="flex flex-wrap gap-2">
          {[...PRESETS, 'custom' as const].map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={preset === value}
              onClick={() => choose(value)}
              className={cn(
                'rounded-full border px-3.5 py-1.5 text-sm transition',
                preset === value
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border hover:border-ember/60'
              )}
            >
              {t(`admin.reports.preset.${value}`)}
            </button>
          ))}
        </div>
        {preset === 'custom' && (
          <div className="flex items-end gap-2 text-sm">
            <div className="flex flex-col gap-1">
              <label htmlFor="report-from" className="text-xs opacity-70">
                {t('admin.reports.from')}
              </label>
              <DatePicker
                id="report-from"
                value={range.from}
                max={range.to}
                clearable={false}
                onChange={(from) => from && setRange({ ...range, from })}
                className="h-9! w-40 rounded-sm border border-border bg-input-background px-2 text-sm"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="report-to" className="text-xs opacity-70">
                {t('admin.reports.to')}
              </label>
              <DatePicker
                id="report-to"
                value={range.to}
                min={range.from}
                max={today}
                clearable={false}
                onChange={(to) => to && setRange({ ...range, to })}
                className="h-9! w-40 rounded-sm border border-border bg-input-background px-2 text-sm"
              />
            </div>
          </div>
        )}
      </div>

      {error && <StatusMessage tone="error">{error}</StatusMessage>}
      {reportQuery.isError && (
        <RetryMessage
          message={getErrorMessage(reportQuery.error)}
          onRetry={() => void reportQuery.refetch()}
          retrying={reportQuery.isFetching}
        />
      )}
      {reportQuery.isPending ? (
        <BlockSkeleton rows={3} />
      ) : report ? (
        <div className={cn('space-y-8', reportQuery.isFetching && 'opacity-70')}>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile
              label={t('admin.reports.revenue')}
              value={formatPrice(report.totals.revenue)}
            />
            <StatTile
              label={t('admin.reports.orders')}
              value={report.totals.orders.toLocaleString('en-IN')}
            />
            <StatTile
              label={t('admin.reports.averageOrder')}
              value={formatPrice(report.totals.averageOrder)}
            />
            <StatTile
              label={t('admin.reports.itemsSold')}
              value={report.totals.itemsSold.toLocaleString('en-IN')}
            />
          </div>

          <RevenueChart report={report} />

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-sm border border-border bg-card p-5">
              <h3 className="mb-3 text-lg tracking-[0.02em]">{t('admin.reports.bestSellers')}</h3>
              {report.bestSellers.length === 0 ? (
                <p className="text-sm italic opacity-70">{t('admin.reports.noSales')}</p>
              ) : (
                <ol className="space-y-2 text-sm">
                  {report.bestSellers.map((seller, index) => (
                    <li key={`${seller.itemType}-${seller.title}-${index}`} className="flex gap-3">
                      <span className="w-5 shrink-0 text-end opacity-65">{index + 1}</span>
                      <span className="min-w-0 flex-1 truncate">{seller.title}</span>
                      <span className="shrink-0 opacity-70">
                        {t('admin.reports.sold', { count: seller.quantity })}
                      </span>
                      <span className="w-20 shrink-0 text-end tabular-nums">
                        {formatPrice(seller.revenue)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
            <div className="rounded-sm border border-border bg-card p-5">
              <h3 className="mb-1 text-lg tracking-[0.02em]">{t('admin.reports.downloads')}</h3>
              <p className="mb-4 text-sm opacity-70">{t('admin.reports.downloadsHint')}</p>
              <div className="flex flex-wrap gap-2">
                {/* Customer names, phones and addresses: super admins only. */}
                {isSuperAdmin && (
                  <Button
                    variant="outline"
                    loading={ordersCsv.isPending}
                    onClick={() => ordersCsv.mutate()}
                  >
                    <Download className="h-4 w-4" />
                    {t('admin.reports.ordersCsv')}
                  </Button>
                )}
                <Button
                  variant="outline"
                  loading={stockCsv.isPending}
                  onClick={() => stockCsv.mutate()}
                >
                  <Download className="h-4 w-4" />
                  {t('admin.reports.stockCsv')}
                </Button>
              </div>
              <p className="mt-3 text-xs opacity-65">
                {t('admin.reports.discountsDelivery', {
                  discounts: formatPrice(report.totals.discounts),
                  delivery: formatPrice(report.totals.delivery),
                })}
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-sm border border-border bg-card p-4">
      <p className="text-sm opacity-70">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{value}</p>
    </div>
  );
}

// ── Revenue chart ─────────────────────────────────────────────────────────

// Validated against both card surfaces (light #fbf5e9, dark #2a2018).
const BAR_COLOR = '#b5522f';
const HEIGHT = 220;
const PAD = { top: 16, right: 8, bottom: 28, left: 52 };

/** Rounds the axis top up to a clean number with 4 ticks. */
const niceTicks = (max: number): number[] => {
  if (max <= 0) return [0, 250, 500, 750, 1000];
  const raw = max / 4;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw)!;
  return [0, 1, 2, 3, 4].map((i) => i * step);
};

const compactRupees = (value: number) =>
  value >= 100_000
    ? `₹${(value / 100_000).toLocaleString('en-IN', { maximumFractionDigits: 1 })}L`
    : value >= 10_000
      ? `₹${(value / 1000).toLocaleString('en-IN', { maximumFractionDigits: 1 })}K`
      : `₹${value.toLocaleString('en-IN')}`;

function RevenueChart({ report }: { report: SalesReport }) {
  const { t, i18n } = useTranslation();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);

  useEffect(() => {
    const element = wrapRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const label = (period: string, long = false) => {
    const date = new Date(`${period.length === 7 ? `${period}-01` : period}T00:00:00Z`);
    const locale = i18n.language === 'ur' ? 'ur-IN' : 'en-IN';
    return new Intl.DateTimeFormat(
      locale,
      report.groupBy === 'month'
        ? { month: 'short', year: long ? 'numeric' : '2-digit', timeZone: 'UTC' }
        : { day: 'numeric', month: 'short', ...(long ? { year: 'numeric' } : {}), timeZone: 'UTC' }
    ).format(date);
  };

  const points = report.series;
  const ticks = niceTicks(Math.max(...points.map((p) => p.revenue), 0));
  const top = ticks.at(-1)!;
  const plotW = Math.max(width - PAD.left - PAD.right, 50);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const slot = plotW / Math.max(points.length, 1);
  const barW = Math.max(Math.min(24, slot - 2), 2);
  const y = (value: number) => PAD.top + plotH - (value / top) * plotH;
  const peak = points.reduce(
    (best, p, i) => (p.revenue > (points[best]?.revenue ?? -1) ? i : best),
    0
  );
  const labelEvery = Math.ceil(points.length / Math.max(Math.floor(plotW / 64), 1));

  // A column with a 4px rounded top and a square base.
  const column = (x: number, value: number) => {
    const h = Math.max((value / top) * plotH, value > 0 ? 2 : 0);
    if (h === 0) return '';
    const r = Math.min(4, barW / 2, h);
    const yTop = PAD.top + plotH - h;
    const base = PAD.top + plotH;
    return `M${x},${base}V${yTop + r}Q${x},${yTop} ${x + r},${yTop}H${x + barW - r}Q${x + barW},${yTop} ${x + barW},${yTop + r}V${base}Z`;
  };

  const activePoint = active !== null ? points[active] : null;

  return (
    <div className="rounded-sm border border-border bg-card p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-lg tracking-[0.02em]">
          {t(
            report.groupBy === 'month'
              ? 'admin.reports.revenueByMonth'
              : 'admin.reports.revenueByDay'
          )}
        </h3>
        <button
          type="button"
          onClick={() => setAsTable((value) => !value)}
          className="tap-target text-sm opacity-75 underline-offset-2 hover:underline"
        >
          {asTable ? t('admin.reports.showChart') : t('admin.reports.showTable')}
        </button>
      </div>

      {asTable ? (
        <div className="max-h-80 overflow-y-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-start text-xs opacity-65">
                <th className="py-1 text-start font-normal">{t('admin.reports.period')}</th>
                <th className="py-1 text-end font-normal">{t('admin.reports.orders')}</th>
                <th className="py-1 text-end font-normal">{t('admin.reports.revenue')}</th>
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.period} className="border-t border-border/60">
                  <td className="py-1.5">{label(point.period, true)}</td>
                  <td className="py-1.5 text-end tabular-nums">{point.orders}</td>
                  <td className="py-1.5 text-end tabular-nums">{formatPrice(point.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={wrapRef} className="relative" dir="ltr">
          <svg
            width={width}
            height={HEIGHT}
            role="img"
            aria-label={t('admin.reports.chartLabel')}
            className="block max-w-full overflow-visible"
          >
            {ticks.map((tick) => (
              <g key={tick}>
                <line
                  x1={PAD.left}
                  x2={PAD.left + plotW}
                  y1={y(tick)}
                  y2={y(tick)}
                  className="stroke-border"
                  strokeWidth={1}
                />
                <text
                  x={PAD.left - 8}
                  y={y(tick)}
                  dy="0.32em"
                  textAnchor="end"
                  className="fill-current text-[12px] opacity-65"
                >
                  {compactRupees(tick)}
                </text>
              </g>
            ))}
            {points.map((point, i) => {
              const x = PAD.left + i * slot + (slot - barW) / 2;
              return (
                <g key={point.period}>
                  <path
                    d={column(x, point.revenue)}
                    fill={BAR_COLOR}
                    opacity={active === null || active === i ? 1 : 0.55}
                  />
                  {i % labelEvery === 0 && (
                    <text
                      x={x + barW / 2}
                      y={PAD.top + plotH + 18}
                      textAnchor="middle"
                      className="fill-current text-[12px] opacity-65"
                    >
                      {label(point.period)}
                    </text>
                  )}
                  {/* Hit area: the whole slot, taller than the bar. */}
                  <rect
                    x={PAD.left + i * slot}
                    y={PAD.top}
                    width={slot}
                    height={plotH}
                    fill="transparent"
                    tabIndex={0}
                    role="button"
                    aria-label={`${label(point.period, true)}: ${formatPrice(point.revenue)}, ${t('admin.reports.ordersCount', { count: point.orders })}`}
                    onPointerEnter={() => setActive(i)}
                    onPointerLeave={() => setActive(null)}
                    onFocus={() => setActive(i)}
                    onBlur={() => setActive(null)}
                    className="cursor-default outline-none"
                  />
                </g>
              );
            })}
            {/* One direct label: the best period. */}
            {points[peak] && points[peak]!.revenue > 0 && active === null && (
              <text
                x={PAD.left + peak * slot + slot / 2}
                y={y(points[peak]!.revenue) - 6}
                textAnchor="middle"
                className="fill-current text-[12px] font-semibold"
              >
                {compactRupees(points[peak]!.revenue)}
              </text>
            )}
          </svg>
          {activePoint && active !== null && (
            <div
              role="status"
              className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-sm border border-border bg-card px-3 py-2 text-sm shadow-md"
              style={{
                left: Math.min(Math.max(PAD.left + active * slot + slot / 2, 70), width - 70),
                top: Math.max(y(activePoint.revenue) - 64, 0),
              }}
            >
              <p className="font-semibold tabular-nums">{formatPrice(activePoint.revenue)}</p>
              <p className="text-xs opacity-70">
                {label(activePoint.period, true)} ·{' '}
                {t('admin.reports.ordersCount', { count: activePoint.orders })}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
