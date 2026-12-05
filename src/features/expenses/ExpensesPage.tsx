import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ChartColumn, ReceiptText } from 'lucide-react';
import { FullPageLoader } from '../../components/FullPageLoader';
import { useAuth } from '../auth/auth-context';
import { formatCurrency } from '../lists/currency';
import { fetchListCard } from '../lists/list-service';
import type { ListCard } from '../lists/types';
import { subscribeReports } from '../expenses/expense-service';
import { totalsByIsle } from '../expenses/matching';
import type { ExpenseReport } from '../expenses/types';

export function ExpensesPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { listId } = useParams();

  const [card, setCard] = useState<ListCard | null>(null);
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState<ExpenseReport[]>([]);

  useEffect(() => {
    if (!user || !listId) return;
    let cancelled = false;
    void fetchListCard(user.uid, listId)
      .then((nextCard) => {
        if (!cancelled) {
          setCard(nextCard);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, listId]);

  useEffect(() => {
    if (!listId) return;
    return subscribeReports(listId, setReports);
  }, [listId]);

  if (!user) return null;
  if (loading) return <FullPageLoader />;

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

  const isles = card.place?.isles ?? [];
  const priceHistory = new Map<string, { name: string; prices: number[] }>();
  for (const report of reports) {
    for (const line of report.lines) {
      if (!line.matched || line.unitPrice <= 0) continue;
      const key = line.itemId ?? line.name.toLowerCase();
      const entry = priceHistory.get(key) ?? { name: line.name, prices: [] };
      entry.prices.push(line.unitPrice);
      priceHistory.set(key, entry);
    }
  }

  const sessionLabel = (start: Date, end: Date): string =>
    t('expenses.sessionRange', {
      date: new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' }).format(start),
      start: new Intl.DateTimeFormat(i18n.language, { timeStyle: 'short' }).format(start),
      end: new Intl.DateTimeFormat(i18n.language, { timeStyle: 'short' }).format(end),
    });

  return (
    <section className="mx-auto w-full max-w-3xl py-8">
      <Link
        to={`/lists/${card.list.id}`}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted hover:text-ink"
      >
        <ArrowLeft size={16} aria-hidden />
        {t('expenses.back')}
      </Link>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
          <ChartColumn size={22} aria-hidden />
          {t('expenses.title')}
        </h1>
        <Link
          to={`/lists/${card.list.id}/pricing`}
          className="inline-flex min-h-11 items-center gap-2 rounded-2xl btn-primary px-4 text-sm font-semibold text-on-accent"
        >
          <ReceiptText size={16} aria-hidden />
          {t('expenses.newReport')}
        </Link>
      </div>

      {reports.length === 0 ? (
        <div className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface p-10 text-center shadow-sm">
          <ReceiptText size={36} className="mx-auto text-accent" aria-hidden />
          <p className="mt-4 text-lg font-bold">{t('expenses.emptyTitle')}</p>
          <p className="mt-2 text-sm text-muted">{t('expenses.emptyBody')}</p>
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-4">
          {reports.map((report) => {
            const start = report.sessionStart?.toDate();
            const end = report.sessionEnd?.toDate();
            const isleTotals = totalsByIsle(report.lines, isles, t('items.unsorted'));
            const maxTotal = Math.max(...isleTotals.map((entry) => entry.total), 0.01);

            return (
              <article
                key={report.id}
                className="rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-extrabold">
                      {start && end ? sessionLabel(start, end) : ''}
                    </h2>
                    <p className="text-xs text-muted">
                      {t('items.boughtBy', { name: report.createdByName })}
                    </p>
                  </div>
                  <p className="text-xl font-extrabold text-accent-strong">
                    {formatCurrency(report.receiptTotal || report.lineSum, report.currency)}
                  </p>
                </div>

                {report.mismatch ? (
                  <p className="mt-2 text-xs font-semibold text-tomato-strong">
                    {t('expenses.mismatch')}
                  </p>
                ) : null}

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <h3 className="text-xs font-bold text-muted">{t('expenses.byIsle')}</h3>
                    <div className="mt-2 space-y-2">
                      {isleTotals.map((entry) => (
                        <div key={entry.id} className="flex items-center gap-2 text-sm">
                          <span aria-hidden>{entry.emoji}</span>
                          <span className="min-w-0 flex-1 truncate">{entry.name}</span>
                          <span className="font-semibold">
                            {formatCurrency(entry.total, report.currency)}
                          </span>
                          <span className="h-1.5 w-12 overflow-hidden rounded-full bg-surface-2">
                            <span
                              className="block h-full rounded-full bg-accent"
                              style={{ width: `${Math.round((entry.total / maxTotal) * 100)}%` }}
                            />
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-bold text-muted">{t('expenses.priceHistory')}</h3>
                    <ul className="mt-2 space-y-1 text-sm">
                      {[...priceHistory.entries()].slice(0, 8).map(([key, entry]) => (
                        <li key={key} className="flex items-center justify-between gap-2">
                          <span className="min-w-0 flex-1 truncate">{entry.name}</span>
                          <span className="font-semibold">
                            {formatCurrency(entry.prices[0] ?? 0, report.currency)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <details className="mt-4 text-sm">
                  <summary className="cursor-pointer font-bold">
                    {t('items.count', { count: report.lines.length })}
                  </summary>
                  <ul className="mt-2 divide-y divide-line">
                    {report.lines.map((line, index) => (
                      <li
                        key={`${line.name}-${index}`}
                        className="flex items-center justify-between gap-2 py-1.5"
                      >
                        <span className="min-w-0 flex-1 truncate">
                          {line.name}
                          <span className="ml-1 text-xs text-muted">
                            {line.quantity} {line.unit}
                          </span>
                        </span>
                        <span className="font-semibold">
                          {formatCurrency(line.lineTotal, report.currency)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
