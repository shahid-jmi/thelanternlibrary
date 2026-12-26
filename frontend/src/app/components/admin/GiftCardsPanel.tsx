import AutumnLeaf from '@/app/components/AutumnLeaf';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/app/auth/AuthContext';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useDebouncedValue } from '@/app/lib/useDebouncedValue';
import SearchField from '@/app/components/admin/SearchField';
import AdminPager from '@/app/components/admin/AdminPager';
import { Check, Copy, Gift, Mail, Plus } from 'lucide-react';
import type { AdminGiftCard } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import {
  getGiftCards,
  issueGiftCard,
  resendGiftCard,
  setGiftCardActive,
} from '@/app/api/giftCards';
import { formatPrice } from '@/app/lib/format';
import { cn } from '@/app/lib/cn';
import StatusMessage from '@/app/components/StatusMessage';
import { FieldInput, FieldTextArea } from '@/app/components/FormField';
import { Button, Toggle } from '@/app/components/ui';
import { ADMIN_TOASTER_ID, toast } from '@/app/lib/toast';
import EmptyPanel from '@/app/components/admin/EmptyPanel';
import RetryMessage from '@/app/components/RetryMessage';
import { CardListSkeleton } from '@/app/components/Skeletons';

const KEY = ['admin', 'gift-cards'] as const;

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

/**
 * Store gift cards: bought on the site (issued automatically once paid), or
 * sold in person: take the payment, issue the card here, and the recipient
 * gets the code by email.
 */
export default function GiftCardsPanel() {
  const { t } = useTranslation();
  const { isSuperAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [actionError, setActionError] = useState('');
  // The card whose code was just copied: its icon shows a tick for a moment.
  const [copiedId, setCopiedId] = useState<string | null>(null);
  useEffect(() => {
    if (!copiedId) return;
    const timer = window.setTimeout(() => setCopiedId(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copiedId]);
  const copyCode = async (card: AdminGiftCard) => {
    try {
      await navigator.clipboard.writeText(card.code);
      setCopiedId(card._id);
      toast.success(t('giftCardShop.codeCopied'), {
        description: card.code,
        toasterId: ADMIN_TOASTER_ID,
      });
    } catch {
      toast.error(t('giftCardShop.copyFailed'), { toasterId: ADMIN_TOASTER_ID });
    }
  };
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search);
  const searchTerm = debouncedSearch.trim() || undefined;
  // The search runs on the server, over every card.
  const cardsQuery = useQuery({
    queryKey: [...KEY, page, searchTerm ?? ''],
    queryFn: ({ signal }) => getGiftCards({ page, search: searchTerm }, signal),
    placeholderData: keepPreviousData,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: KEY });

  const toggle = useMutation({
    meta: { toast: 'toast.giftCardUpdated' },
    mutationFn: (card: AdminGiftCard) => setGiftCardActive(card._id, !card.isActive),
    onSuccess: refresh,
    onError: (error) => setActionError(getErrorMessage(error)),
  });
  const resend = useMutation({
    meta: { toast: 'toast.giftCardSent' },
    mutationFn: (card: AdminGiftCard) => resendGiftCard(card._id),
    onError: (error) => setActionError(getErrorMessage(error)),
  });

  const cards = cardsQuery.data?.items ?? [];
  const total = cardsQuery.data?.total ?? 0;
  const now = Date.now();

  return (
    <section>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-2xl text-sm opacity-70">{t('admin.giftCards.intro')}</p>
        {isSuperAdmin && !showForm && (
          <Button onClick={() => setShowForm(true)}>
            <Plus className="h-4 w-4" />
            {t('admin.giftCards.issue')}
          </Button>
        )}
      </div>

      {!isSuperAdmin && (
        <div className="mb-4">
          <StatusMessage>{t('admin.giftCards.readOnly')}</StatusMessage>
        </div>
      )}

      {isSuperAdmin && showForm && (
        <IssueForm
          onDone={() => {
            setShowForm(false);
            void refresh();
          }}
          onCancel={() => setShowForm(false)}
        />
      )}

      <SearchField
        value={search}
        onChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        placeholder={t('admin.giftCards.search')}
        className="mb-4 w-full max-w-sm"
      />
      {actionError && <StatusMessage tone="error">{actionError}</StatusMessage>}
      {cardsQuery.isError && (
        <RetryMessage
          message={getErrorMessage(cardsQuery.error)}
          onRetry={() => void cardsQuery.refetch()}
          retrying={cardsQuery.isFetching}
        />
      )}
      {cardsQuery.isPending ? (
        <CardListSkeleton
          className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
          cardClassName="h-16"
        />
      ) : cardsQuery.isError ? null : total === 0 && searchTerm ? (
        <p className="text-sm opacity-70">{t('admin.dashboard.noResults')}</p>
      ) : total === 0 ? (
        <EmptyPanel
          icon={Gift}
          action={
            isSuperAdmin &&
            !showForm && (
              <Button onClick={() => setShowForm(true)}>{t('admin.giftCards.issue')}</Button>
            )
          }
        >
          {t('admin.giftCards.empty')}
        </EmptyPanel>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {cards.map((card) => {
            const expired = Date.parse(card.expiresAt) <= now;
            const state = !card.isActive
              ? 'off'
              : expired
                ? 'expired'
                : card.balance === 0
                  ? 'used'
                  : 'active';
            return (
              <li
                key={card._id}
                className="flex flex-col rounded-sm border border-border bg-card p-5"
              >
                <div className="mb-2 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => void copyCode(card)}
                    className={cn(
                      'flex items-center gap-1.5 font-mono tracking-wider press transition hover:text-ember',
                      copiedId === card._id && 'text-ember'
                    )}
                    title={t('admin.giftCards.copy')}
                  >
                    {card.code}
                    {copiedId === card._id ? (
                      <Check aria-hidden="true" className="h-3.5 w-3.5" />
                    ) : (
                      <Copy aria-hidden="true" className="h-3.5 w-3.5 opacity-65" />
                    )}
                  </button>
                  <span
                    className={cn(
                      'shrink-0 rounded-full px-2.5 py-0.5 text-[12px] uppercase tracking-[0.14em]',
                      state === 'active'
                        ? 'bg-ember text-ember-foreground'
                        : 'border border-border opacity-70'
                    )}
                  >
                    {t(`admin.giftCards.state.${state}`)}
                  </span>
                </div>
                <p className="text-lg tabular-nums">
                  {formatPrice(card.balance)}
                  <span className="text-sm opacity-65"> / {formatPrice(card.initialValue)}</span>
                </p>
                <dl className="mt-2 flex-1 space-y-1 text-xs opacity-75">
                  {(card.recipientName || card.recipientEmail) && (
                    <div>
                      {t('admin.giftCards.for')} {card.recipientName}
                      {card.recipientEmail && ` · ${card.recipientEmail}`}
                    </div>
                  )}
                  {card.sale && (
                    <div className="text-lake">
                      {t('admin.giftCards.boughtOnline', {
                        name: card.sale.buyerName,
                        email: card.sale.buyerEmail,
                        reference: card.sale.reference,
                      })}
                    </div>
                  )}
                  <div>{t('admin.giftCards.expires', { date: formatDate(card.expiresAt) })}</div>
                  {card.redemptions.length > 0 && (
                    <div>
                      {t('admin.giftCards.usedOn', {
                        orders: card.redemptions
                          .filter((r) => r.amount > 0)
                          .map((r) => r.orderNumber)
                          .join(', '),
                      })}
                    </div>
                  )}
                </dl>
                {isSuperAdmin && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {card.recipientEmail && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={resend.isPending}
                        onClick={() => resend.mutate(card)}
                      >
                        <Mail className="h-4 w-4" />
                        {t('admin.giftCards.resend')}
                      </Button>
                    )}
                    <Button
                      variant={card.isActive ? 'destructive-outline' : 'outline'}
                      size="sm"
                      disabled={toggle.isPending}
                      onClick={() => toggle.mutate(card)}
                    >
                      {card.isActive
                        ? t('admin.giftCards.switchOff')
                        : t('admin.giftCards.switchOn')}
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <AdminPager
        page={page}
        total={total}
        pageSize={cardsQuery.data?.pageSize ?? 25}
        busy={cardsQuery.isFetching}
        onPage={setPage}
      />
    </section>
  );
}

function IssueForm({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const { t } = useTranslation();
  const [value, setValue] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [senderName, setSenderName] = useState('');
  const [message, setMessage] = useState('');
  const [sendEmail, setSendEmail] = useState(true);
  const issue = useMutation({
    meta: { toast: 'toast.giftCardIssued' },
    mutationFn: issueGiftCard,
    onSuccess: onDone,
  });
  const valueOk = /^\d+$/.test(value) && Number(value) >= 100 && Number(value) <= 50_000;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!valueOk) return;
    issue.mutate({
      value: Number(value),
      recipientName: recipientName.trim(),
      recipientEmail: recipientEmail.trim(),
      senderName: senderName.trim(),
      message: message.trim(),
      sendEmail: sendEmail && Boolean(recipientEmail.trim()),
    });
  };

  return (
    <form onSubmit={submit} className="mb-6 rounded-sm border border-border bg-card p-5">
      <h3 className="mb-1 flex items-center gap-2.5 text-lg">
        <AutumnLeaf className="h-6 w-6 -rotate-[18deg]" />
        {t('admin.giftCards.issueTitle')}
      </h3>
      <p className="mb-4 text-sm opacity-70">{t('admin.giftCards.issueHint')}</p>
      <div className="grid gap-4 md:grid-cols-2">
        <FieldInput
          id="gift-value"
          adornment="₹"
          type="number"
          min="100"
          step="1"
          label={t('admin.giftCards.value')}
          hint={t('admin.giftCards.valueHint')}
          value={value}
          onChange={setValue}
          error={value && !valueOk ? t('admin.giftCards.valueInvalid') : undefined}
        />
        <FieldInput
          id="gift-recipient-email"
          type="email"
          label={t('admin.giftCards.recipientEmail')}
          value={recipientEmail}
          onChange={setRecipientEmail}
        />
        <FieldInput
          id="gift-recipient-name"
          label={t('admin.giftCards.recipientName')}
          value={recipientName}
          onChange={setRecipientName}
        />
        <FieldInput
          id="gift-sender-name"
          label={t('admin.giftCards.senderName')}
          value={senderName}
          onChange={setSenderName}
        />
        <div className="md:col-span-2">
          <FieldTextArea
            id="gift-message"
            label={t('admin.giftCards.message')}
            value={message}
            onChange={(next) => setMessage(next.slice(0, 300))}
          />
        </div>
        {recipientEmail.trim() && (
          <div className="md:col-span-2">
            <Toggle
              id="gift-send-email"
              checked={sendEmail}
              onChange={setSendEmail}
              label={t('admin.giftCards.sendEmail')}
            />
          </div>
        )}
      </div>
      {issue.isError && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {getErrorMessage(issue.error)}
        </p>
      )}
      <div className="mt-4 flex gap-2">
        <Button type="submit" loading={issue.isPending} disabled={!valueOk}>
          {t('admin.giftCards.issueButton')}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t('admin.form.cancel')}
        </Button>
      </div>
    </form>
  );
}
