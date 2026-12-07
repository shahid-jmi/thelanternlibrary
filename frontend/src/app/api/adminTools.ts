import { api } from '@/app/api/client';

// ── Sales reports ──

export type ReportGroupBy = 'day' | 'month';

export interface SalesReport {
  from: string;
  to: string;
  groupBy: ReportGroupBy;
  totals: {
    orders: number;
    revenue: number;
    itemsSold: number;
    averageOrder: number;
    discounts: number;
    delivery: number;
  };
  series: Array<{ period: string; orders: number; revenue: number }>;
  bestSellers: Array<{ itemType: string; title: string; quantity: number; revenue: number }>;
}

export async function getSalesReport(params: {
  from: string;
  to: string;
  groupBy: ReportGroupBy;
}): Promise<SalesReport> {
  const { data } = await api.get<SalesReport>('/admin/reports/sales', { params });
  return data;
}

export async function downloadOrdersCsv(from: string, to: string): Promise<Blob> {
  const { data } = await api.get<Blob>('/admin/reports/orders.csv', {
    params: { from, to },
    responseType: 'blob',
  });
  return data;
}

export async function downloadStockCsv(): Promise<Blob> {
  const { data } = await api.get<Blob>('/admin/reports/stock.csv', { responseType: 'blob' });
  return data;
}

// ── Activity log ──

export interface ActivityEntry {
  _id: string;
  adminEmail: string;
  entityType: string;
  entityId: string | null;
  entityLabel: string;
  action: string;
  detail: string;
  createdAt: string;
}

export interface ActivityPage {
  entries: ActivityEntry[];
  total: number;
  page: number;
  pageSize: number;
  admins: string[];
  entityTypes: string[];
}

export async function getActivity(params: {
  admin?: string;
  entityType?: string;
  page: number;
}): Promise<ActivityPage> {
  const { data } = await api.get<ActivityPage>('/admin/activity', {
    params: {
      page: params.page,
      admin: params.admin || undefined,
      entityType: params.entityType || undefined,
    },
  });
  return data;
}

// ── Book import ──

export interface ImportRowResult {
  line: number;
  title: string;
  status: 'ready' | 'created' | 'duplicate' | 'error';
  errors: string[];
}

export interface ImportResult {
  dryRun: boolean;
  total: number;
  ready: number;
  created: number;
  duplicates: number;
  errors: number;
  rows: ImportRowResult[];
}

export async function importBooksCsv(csv: string, dryRun: boolean): Promise<ImportResult> {
  const { data } = await api.post<ImportResult>('/admin/books/import', csv, {
    params: dryRun ? { dryRun: 'true' } : {},
    headers: { 'Content-Type': 'text/csv' },
  });
  return data;
}

/** Saves a downloaded file (CSV export) with the given name. */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
