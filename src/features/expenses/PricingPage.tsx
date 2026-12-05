import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ReceiptText, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { FullPageLoader } from '../../components/FullPageLoader';
import { useToast } from '../../components/toast/toast-context';
import { useAuth } from '../auth/auth-context';
import { groupPurchaseHistory } from '../items/history';
import type { Item } from '../items/types';
import { useListItems } from '../items/use-list-items';
import { fetchListCard } from '../lists/list-service';
import type { ListCard } from '../lists/types';
import { formatCurrency } from '../lists/currency';
import {
  analyzeSessionRemote,
  saveReportRemote,
  uploadReceiptPhoto,
} from '../expenses/expense-service';
import { linesTotal, matchReceiptLines } from '../expenses/matching';
import type { ExpenseLine, ReceiptExtraction } from '../expenses/types';
import { toAppError } from '../../lib/errors';

export function PricingPage() {
  const { t, i18n } = useTranslation();
  const { user, profile } = useAuth();
  const { listId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [card, setCard] = useState<ListCard | null>(null);
  const [cardLoading, setCardLoading] = useState(true);
  const { items, loading: itemsLoading } = useListItems(listId ?? '');
  const [sessionIndex, setSessionIndex] = useState(0);
  const [files, setFiles] = useState<File[]>([]);
  const [keepPhotos, setKeepPhotos] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [extraction, setExtraction] = useState<ReceiptExtraction | null>(null);
  const [reviewLines, setReviewLines] = useState<ExpenseLine[]>([]);

  const sessions = groupPurchaseHistory(items);
  const session = sessions[sessionIndex] ?? null;

  const previews = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
  useEffect(() => {
    return () => {
      previews.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [previews]);

  useEffect(() => {
    if (!user || !listId) return;
    let cancelled = false;
    void fetchListCard(user.uid, listId)
      .then((nextCard) => {
        if (!cancelled) {
          setCard(nextCard);
          setCardLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setCardLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, listId]);

  if (!user) return null;

  if (cardLoading || itemsLoading) return <FullPageLoader />;

  if (!card) {
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
        <p className="text-xl font-bold">{t('lists.notFoundTitle')}</p>
        <Link to="/" className="text-sm font-semibold text-accent-strong">
          {t('lists.backHome')}
        </Link>
      </section>
    );
  }

  const sessionLabel = (start: Date, end: Date): string =>
    t('expenses.sessionRange', {
      date: new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' }).format(start),
      start: new Intl.DateTimeFormat(i18n.language, { timeStyle: 'short' }).format(start),
      end: new Intl.DateTimeFormat(i18n.language, { timeStyle: 'short' }).format(end),
    });

  const analyze = async () => {
    if (!session || !listId) return;
    setBusy(true);
    try {
      const paths: string[] = [];
      for (const file of files) {
        paths.push(await uploadReceiptPhoto(listId, user.uid, file));
      }
      const result = await analyzeSessionRemote(listId, paths, keepPhotos);
      const purchases: Item[] = session.items;
      setExtraction(result);
      setReviewLines(matchReceiptLines(result.lines, purchases));
    } catch (error) {
      toast.show(
        toAppError(error).code === 'missing_key'
          ? t('expenses.missingKey')
          : t('expenses.analyzeFailed'),
      );
    } finally {
      setBusy(false);
    }
  };

  const updateLine = (index: number, patch: Partial<ExpenseLine>) => {
    setReviewLines((current) =>
      current.map((line, position) => (position === index ? { ...line, ...patch } : line)),
    );
  };

  const changeMatch = (index: number, itemId: string) => {
    const item = session?.items.find((candidate) => candidate.id === itemId);
    updateLine(index, {
      itemId: item?.id ?? null,
      isleId: item?.isleId ?? null,
      matched: Boolean(item),
    });
  };

  const save = async () => {
    if (!session || !listId) return;
    setSaving(true);
    try {
      const lineSum = linesTotal(reviewLines);
      const receiptTotal = extraction?.total ?? 0;
      await saveReportRemote({
        listId,
        sessionStart: session.startAt.getTime(),
        sessionEnd: session.endAt.getTime(),
        currency: extraction?.currency || card.list.currency,
        receiptTotal,
        tax: extraction?.tax ?? 0,
        tip: extraction?.tip ?? 0,
        mismatch:
          receiptTotal > 0 && Math.abs(receiptTotal - lineSum) / Math.max(receiptTotal, 1) > 0.02,
        photosDeleted: extraction?.photosDeleted ?? true,
        lines: reviewLines,
      });
      toast.show(t('expenses.saved'));
      navigate(`/lists/${listId}/expenses`);
    } catch {
      toast.show(t('expenses.saveFailed'));
      setSaving(false);
    }
  };

  return (
    <section className="mx-auto w-full max-w-3xl py-8">
      <Link
        to={`/lists/${card.list.id}`}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted hover:text-ink"
      >
        <ArrowLeft size={16} aria-hidden />
        {t('expenses.back')}
      </Link>

      <h1 className="mt-3 flex items-center gap-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
        <ReceiptText size={22} aria-hidden />
        {t('expenses.sessionTitle')}
      </h1>

      {sessions.length === 0 ? (
        <p className="mt-6 text-sm text-muted">{t('expenses.noSessions')}</p>
      ) : (
        <>
          <div className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-sm">
            <label htmlFor="session" className="text-sm font-semibold">
              {t('expenses.sessionLabel')}
            </label>
            <select
              id="session"
              value={sessionIndex}
              onChange={(event) => {
                setSessionIndex(Number(event.target.value));
                setExtraction(null);
                setReviewLines([]);
              }}
              className="mt-1.5 h-12 w-full rounded-2xl border border-line bg-surface-2 px-3 text-sm font-semibold outline-none focus:border-accent"
            >
              {sessions.map((group, index) => (
                <option key={group.key} value={index}>
                  {sessionLabel(group.startAt, group.endAt)} ·{' '}
                  {t('items.count', { count: group.items.length })}
                </option>
              ))}
            </select>

            <h2 className="mt-5 text-base font-bold">{t('expenses.photosTitle')}</h2>
            <p className="mt-1 text-sm text-muted">{t('expenses.photosBody')}</p>

            <div className="mt-3 flex flex-wrap gap-2">
              {previews.map((url, index) => (
                <div key={url} className="relative">
                  <img src={url} alt="" className="size-24 rounded-2xl object-cover" />
                  <button
                    type="button"
                    onClick={() =>
                      setFiles((current) => current.filter((_, position) => position !== index))
                    }
                    aria-label={t('expenses.removePhoto')}
                    className="absolute -right-1 -top-1 grid size-8 place-items-center rounded-full bg-tomato-strong text-on-danger"
                  >
                    <Trash2 size={14} aria-hidden />
                  </button>
                </div>
              ))}
              <label className="grid size-24 cursor-pointer place-items-center rounded-2xl border border-dashed border-line bg-surface-2 text-sm font-semibold text-muted">
                + {t('expenses.addPhotos')}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  capture="environment"
                  className="hidden"
                  onChange={(event) => {
                    const next = Array.from(event.target.files ?? []);
                    setFiles((current) => [...current, ...next].slice(0, 8));
                  }}
                />
              </label>
            </div>

            <label className="mt-4 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={keepPhotos}
                onChange={(event) => setKeepPhotos(event.target.checked)}
                className="size-4"
              />
              {t('expenses.keepPhotos')}
            </label>

            <div className="mt-5 flex justify-end">
              <Button
                type="button"
                loading={busy}
                disabled={files.length === 0}
                onClick={() => void analyze()}
              >
                {busy ? t('expenses.analyzing') : t('expenses.analyze')}
              </Button>
            </div>
            {profile?.hasOpenRouterKey === false ? (
              <p className="mt-2 text-xs text-muted">{t('expenses.missingKey')}</p>
            ) : null}
          </div>

          {extraction ? (
            <div className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-sm">
              <h2 className="text-lg font-extrabold tracking-tight">{t('expenses.reviewTitle')}</h2>
              <p className="mt-1 text-sm text-muted">{t('expenses.reviewBody')}</p>

              <div className="mt-4 flex flex-col gap-2">
                {reviewLines.map((line, index) => (
                  <div
                    key={`${line.name}-${index}`}
                    className="grid gap-2 rounded-2xl border border-line p-2 sm:grid-cols-[1fr_8rem_12rem]"
                  >
                    <input
                      aria-label={t('expenses.name')}
                      value={line.name}
                      onChange={(event) => updateLine(index, { name: event.target.value })}
                      className="h-11 rounded-xl bg-surface-2 px-3 text-sm outline-none"
                    />
                    <input
                      aria-label={t('expenses.price')}
                      type="number"
                      step="0.01"
                      value={line.lineTotal}
                      onChange={(event) => {
                        const lineTotal = Number(event.target.value);
                        updateLine(index, {
                          lineTotal,
                          unitPrice: lineTotal / Math.max(line.quantity, 0.001),
                        });
                      }}
                      className="h-11 rounded-xl bg-surface-2 px-3 text-sm outline-none"
                    />
                    <select
                      aria-label={t('expenses.match')}
                      value={line.itemId ?? ''}
                      onChange={(event) => changeMatch(index, event.target.value)}
                      className="h-11 rounded-xl bg-surface-2 px-2 text-sm font-semibold outline-none"
                    >
                      <option value="">{t('expenses.unmatched')}</option>
                      {session?.items.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              {extraction ? (
                <div className="mt-4 flex flex-wrap gap-4 text-sm">
                  <span>
                    {t('expenses.total')}:{' '}
                    <strong>
                      {formatCurrency(extraction.total, extraction.currency || card.list.currency)}
                    </strong>
                  </span>
                  <span>
                    {t('expenses.lineSum')}:{' '}
                    <strong>
                      {formatCurrency(
                        linesTotal(reviewLines),
                        extraction.currency || card.list.currency,
                      )}
                    </strong>
                  </span>
                  {extraction.total > 0 &&
                  Math.abs(extraction.total - linesTotal(reviewLines)) / extraction.total > 0.02 ? (
                    <span className="font-semibold text-tomato-strong">
                      {t('expenses.mismatch')}
                    </span>
                  ) : null}
                </div>
              ) : null}

              <div className="mt-5 flex justify-end">
                <Button type="button" loading={saving} onClick={() => void save()}>
                  {saving ? t('expenses.saving') : t('expenses.save')}
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
