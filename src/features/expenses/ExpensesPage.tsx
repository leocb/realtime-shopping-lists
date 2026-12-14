import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ChartColumn, ReceiptText } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { FullPageLoader } from '../../components/FullPageLoader';
import { useAuth } from '../auth/auth-context';
import { fetchListCard } from '../lists/list-service';
import type { ListCard } from '../lists/types';
import { subscribeReports } from '../expenses/expense-service';
import { MonthlySpendChart } from '../expenses/MonthlySpendChart';
import { MonthlySummary } from '../expenses/MonthlySummary';
import { groupReportsByMonth } from '../expenses/monthly-summary';
import { buildPriceHistory } from '../expenses/price-history';
import { formatSessionTitle } from '../expenses/session-range';
import { SessionReport } from '../expenses/SessionReport';
import type { ExpenseReport } from '../expenses/types';

export function ExpensesPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { listId } = useParams();

  const [card, setCard] = useState<ListCard | null>(null);
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState<ExpenseReport[]>([]);
  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null);
  const [sessionLimits, setSessionLimits] = useState<Record<string, number>>({});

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

  const isles = card.list.isles;
  const priceHistory = buildPriceHistory(reports);
  const months = groupReportsByMonth(reports);
  const selectedMonth = months.find((month) => month.key === selectedMonthKey) ?? months[0] ?? null;
  const currency = selectedMonth?.reports[0]?.currency ?? card.list.currency;
  const sessionLimit = selectedMonth ? (sessionLimits[selectedMonth.key] ?? 10) : 10;
  const visibleReports = selectedMonth ? selectedMonth.reports.slice(0, sessionLimit) : [];
  const hasMoreSessions = selectedMonth
    ? selectedMonth.reports.length > visibleReports.length
    : false;

  const sessionLabel = (start: Date, end: Date): string => {
    const sameDaySessions = reports.filter((report) => {
      const reportDate = report.sessionStart?.toDate();
      return (
        reportDate !== undefined &&
        reportDate.getFullYear() === start.getFullYear() &&
        reportDate.getMonth() === start.getMonth() &&
        reportDate.getDate() === start.getDate()
      );
    }).length;
    return formatSessionTitle(start, end, sameDaySessions, i18n.language);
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

      {!selectedMonth ? (
        <div className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface p-10 text-center shadow-sm">
          <ReceiptText size={36} className="mx-auto text-accent" aria-hidden />
          <p className="mt-4 text-lg font-bold">{t('expenses.emptyTitle')}</p>
          <p className="mt-2 text-sm text-muted">{t('expenses.emptyBody')}</p>
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-6">
          <MonthlySpendChart months={months} selectedKey={selectedMonth.key} currency={currency} />

          <MonthlySummary
            group={selectedMonth}
            months={months}
            selectedKey={selectedMonth.key}
            onSelect={(value) => setSelectedMonthKey(value)}
            isles={isles}
            currency={currency}
          />

          {visibleReports.map((report, index) => (
            <SessionReport
              key={report.id}
              listId={card.list.id}
              report={report}
              isles={isles}
              priceHistory={priceHistory}
              sessionLabel={sessionLabel}
              defaultOpen={index === 0}
            />
          ))}

          {hasMoreSessions ? (
            <div className="flex justify-center">
              <Button
                type="button"
                variant="secondary"
                onClick={() =>
                  setSessionLimits((current) => ({
                    ...current,
                    [selectedMonth.key]: sessionLimit + 10,
                  }))
                }
              >
                {t('expenses.viewMoreSessions')}
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
