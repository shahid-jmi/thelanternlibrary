import { useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Download, Upload } from 'lucide-react';
import { useAdminBookOptions } from '@/app/queries/bookOptions';
import { getErrorMessage } from '@/app/api/client';
import { importBooksCsv, saveBlob, type ImportResult } from '@/app/api/adminTools';
import { cn } from '@/app/lib/cn';
import PageFrame from '@/app/components/PageFrame';
import StatusMessage from '@/app/components/StatusMessage';
import { AdminFormHeader } from '@/app/components/FormLayout';
import { Button } from '@/app/components/ui';

const TEMPLATE_HEADER =
  'title_en*,title_ur,author*,description_en*,description_ur,price*,compare_at_price,genre*,language*,stock,featured,available';
const TEMPLATE_EXAMPLE =
  '"The Alchemist",,"Paulo Coelho","A shepherd boy goes looking for treasure.",,400,,fiction,english,3,no,yes';

const STATUS_STYLES = {
  ready: 'text-lake',
  created: 'text-lake',
  duplicate: 'opacity-70',
  error: 'text-destructive',
} as const;

/**
 * Add many books at once from a spreadsheet saved as CSV. The file is checked
 * first (nothing saved), then the good rows are added. Photos are added after,
 * from each book's edit page.
 */
const activeSlugs = (list: { slug: string; isActive: boolean }[] | undefined) =>
  list
    ?.filter((option) => option.isActive)
    .map((option) => option.slug)
    .join(', ') ?? '…';

export default function AdminBookImportPage() {
  const { t } = useTranslation();
  // The CSV's genre and language columns take these web addresses.
  const bookOptions = useAdminBookOptions().data;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [fileName, setFileName] = useState('');
  const [csv, setCsv] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);

  const run = useMutation({
    mutationFn: (dryRun: boolean) => importBooksCsv(csv, dryRun),
    onSuccess: (data) => {
      setResult(data);
      if (!data.dryRun) void queryClient.invalidateQueries({ queryKey: ['books'] });
    },
  });

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setResult(null);
    setCsv(await file.text());
    run.reset();
  };

  const downloadTemplate = () =>
    saveBlob(
      new Blob([`\uFEFF${TEMPLATE_HEADER}\r\n${TEMPLATE_EXAMPLE}\r\n`], { type: 'text/csv' }),
      'books-template.csv'
    );

  const checked = result?.dryRun ? result : null;
  const done = result && !result.dryRun ? result : null;

  return (
    <PageFrame compact>
      <AdminFormHeader title={t('admin.import.title')} intro={t('admin.import.intro')} />

      <div className="space-y-6 rounded-sm border border-border bg-card p-5 sm:p-6">
        <div>
          <h2 className="mb-2 text-lg">{t('admin.import.step1')}</h2>
          <p className="mb-3 text-sm opacity-75">{t('admin.import.step1Hint')}</p>
          <Button variant="outline" onClick={downloadTemplate}>
            <Download className="h-4 w-4" />
            {t('admin.import.template')}
          </Button>
          <ul className="mt-3 space-y-1 text-xs opacity-70">
            <li>{t('admin.import.required')}</li>
            <li>
              genre: {activeSlugs(bookOptions?.genres)} · language:{' '}
              {activeSlugs(bookOptions?.languages)}
            </li>
            <li>{t('admin.import.yesNo')}</li>
          </ul>
        </div>

        <div>
          <h2 className="mb-2 text-lg">{t('admin.import.step2')}</h2>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-border px-4 py-2 text-sm hover:border-ember/60">
            <Upload className="h-4 w-4" />
            {fileName || t('admin.import.choose')}
            <input type="file" accept=".csv,text/csv" onChange={pick} className="sr-only" />
          </label>
          {csv && (
            <div className="mt-3">
              <Button
                loading={run.isPending && run.variables === true}
                onClick={() => run.mutate(true)}
              >
                {t('admin.import.check')}
              </Button>
            </div>
          )}
        </div>

        {run.isError && <StatusMessage tone="error">{getErrorMessage(run.error)}</StatusMessage>}

        {result && (
          <div>
            <h2 className="mb-2 text-lg">
              {done ? t('admin.import.doneTitle') : t('admin.import.step3')}
            </h2>
            <p className="mb-3 text-sm">
              {done
                ? t('admin.import.doneSummary', {
                    created: done.created,
                    duplicates: done.duplicates,
                    errors: done.errors,
                  })
                : t('admin.import.checkSummary', {
                    ready: result.ready,
                    duplicates: result.duplicates,
                    errors: result.errors,
                  })}
            </p>
            <ol className="max-h-96 divide-y divide-border overflow-y-auto rounded-sm border border-border text-sm">
              {result.rows.map((row) => (
                <li key={row.line} className="flex gap-3 px-3 py-2">
                  <span className="w-12 shrink-0 text-xs opacity-65">
                    {t('admin.import.line', { line: row.line })}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{row.title || '—'}</span>
                    {row.errors.length > 0 && (
                      <span className="block text-xs opacity-80">{row.errors.join(' · ')}</span>
                    )}
                  </span>
                  <span className={cn('shrink-0 text-xs', STATUS_STYLES[row.status])}>
                    {t(`admin.import.status.${row.status}`)}
                  </span>
                </li>
              ))}
            </ol>
            <div className="mt-4 flex flex-wrap gap-2">
              {checked && checked.ready > 0 && (
                <Button
                  loading={run.isPending && run.variables === false}
                  onClick={() => run.mutate(false)}
                >
                  {t('admin.import.importN', { count: checked.ready })}
                </Button>
              )}
              {done && (
                <Button onClick={() => navigate('/admin/dashboard?tab=books')}>
                  {t('admin.import.backToBooks')}
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </PageFrame>
  );
}
