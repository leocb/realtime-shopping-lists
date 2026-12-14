import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ChevronDown, Pencil } from 'lucide-react';
import { formatCurrency } from '../lists/currency';
import { groupReceiptLines } from './group-lines';
import { groupLinesByIsle } from './matching';
import { orderSession } from './session-range';
import { PriceLine } from './PriceLine';
import { priceHistoryKey, type ItemPriceHistory } from './price-history';
import type { ExpenseReport } from './types';

type SessionReportProps = {
  listId: string;
  report: ExpenseReport;
  isles: { id: string; name: string; emoji: string }[];
  priceHistory: Map<string, ItemPriceHistory>;
  sessionLabel: (start: Date, end: Date) => string;
  defaultOpen?: boolean;
};

export function SessionReport({
  listId,
  report,
  isles,
  priceHistory,
  sessionLabel,
  defaultOpen = false,
}: SessionReportProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(defaultOpen);
  const start = report.sessionStart?.toDate();
  const end = report.sessionEnd?.toDate();
  const range = start && end ? orderSession(start.getTime(), end.getTime()) : null;
  const lines = groupReceiptLines(report.lines);
  const groups = groupLinesByIsle(lines, isles, t('items.unsorted'));
  const maxGroup = Math.max(...groups.map((group) => group.total), 0.01);
  const flatLines = groups.flatMap((group) =>
    group.lines.map((line) => ({ line, emoji: group.emoji })),
  );
  const creditLines = lines.filter((line) => line.lineTotal < 0);

  return (
    <article className="rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setOpen((current) => !current)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-extrabold">
              {range ? sessionLabel(new Date(range.start), new Date(range.end)) : ''}
            </h2>
            {report.placeName ? (
              <p className="text-xs font-semibold text-muted">
                {t('expenses.boughtAt', { place: report.placeName })}
              </p>
            ) : null}
          </div>
          <p className="shrink-0 text-xl font-extrabold text-accent-strong">
            {formatCurrency(report.receiptTotal || report.lineSum, report.currency)}
          </p>
          <ChevronDown
            size={16}
            aria-hidden
            className={`shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>
        <Link
          to={`/lists/${listId}/pricing?report=${report.id}`}
          aria-label={t('expenses.editReport')}
          title={t('expenses.editReport')}
          className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-muted transition-all active:scale-90 hover:bg-surface-2 hover:text-ink"
        >
          <Pencil size={16} aria-hidden />
        </Link>
      </div>

      {open ? (
        <>
          {report.mismatch ? (
            <p className="mt-2 text-xs font-semibold text-tomato-strong">
              {t('expenses.mismatch')}
            </p>
          ) : null}

          <div className="mt-4">
            <h3 className="text-xs font-bold text-muted">{t('expenses.byIsle')}</h3>
            <div className="mt-2 space-y-1">
              {groups.map((group) => {
                const maxItem = Math.max(...group.lines.map((line) => line.lineTotal), 0.01);
                return (
                  <details key={group.id} className="group rounded-xl">
                    <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 rounded-xl px-1 py-0.5 text-xs transition-colors hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
                      <span aria-hidden>{group.emoji}</span>
                      <span className="min-w-0 flex-1 truncate">{group.name}</span>
                      <span className="font-semibold">
                        {formatCurrency(group.total, report.currency)}
                      </span>
                      <span className="h-1.5 w-12 overflow-hidden rounded-full bg-surface-2">
                        <span
                          className="block h-full rounded-full bg-accent"
                          style={{
                            width: `${Math.max(0, Math.round((group.total / maxGroup) * 100))}%`,
                          }}
                        />
                      </span>
                      <ChevronDown
                        size={14}
                        aria-hidden
                        className="shrink-0 text-muted transition-transform group-open:rotate-180"
                      />
                    </summary>
                    <ul className="mt-1 space-y-1 pb-1 pl-7">
                      {group.lines.map((line) => (
                        <li
                          key={`${line.name}-${line.quantity}-${line.lineTotal}`}
                          className="flex items-center gap-2 text-xs"
                        >
                          <span className="shrink-0 text-[0.7rem]" aria-hidden>
                            {group.emoji}
                          </span>
                          <span className="min-w-0 flex-1 truncate">
                            {line.name}{' '}
                            <span className="text-muted">
                              {line.quantity} {line.unit}
                            </span>
                          </span>
                          <span className="font-semibold">
                            {formatCurrency(line.lineTotal, report.currency)}
                          </span>
                          <span className="h-1 w-10 overflow-hidden rounded-full bg-surface-2">
                            <span
                              className="block h-full rounded-full bg-accent"
                              style={{
                                width: `${Math.max(
                                  0,
                                  Math.round((line.lineTotal / maxItem) * 100),
                                )}%`,
                              }}
                            />
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                );
              })}
            </div>
          </div>

          <details className="mt-4 text-sm">
            <summary className="cursor-pointer font-bold">
              {t('expenses.viewAllItems', { count: lines.length })}
            </summary>
            <ul className="mt-2 divide-y divide-line">
              {flatLines.map(({ line, emoji }) => {
                const lineIndex = lines.indexOf(line);
                const key = priceHistoryKey(line.itemId, line.name);
                const entry = priceHistory.get(key);
                const point = entry?.points.find(
                  (candidate) =>
                    candidate.reportId === report.id && candidate.lineIndex === lineIndex,
                );
                if (!point) {
                  return (
                    <li
                      key={`${report.id}-${lineIndex}`}
                      className="flex items-center gap-2 py-1.5"
                    >
                      <span className="shrink-0 text-sm" aria-hidden>
                        {emoji}
                      </span>
                      <span className="min-w-0 flex-1 truncate">
                        {line.name}{' '}
                        <span className="text-xs text-muted">
                          {line.quantity} {line.unit}
                        </span>
                      </span>
                      <span
                        className={`font-semibold ${
                          line.lineTotal < 0 ? 'text-tomato-strong' : ''
                        }`}
                      >
                        {formatCurrency(line.lineTotal, report.currency)}
                      </span>
                    </li>
                  );
                }
                return (
                  <PriceLine
                    key={`${report.id}-${lineIndex}`}
                    line={line}
                    point={point}
                    history={entry}
                    currency={report.currency}
                    emoji={emoji}
                  />
                );
              })}
              {creditLines.map((line) => (
                <li
                  key={`${report.id}-credit-${line.name}`}
                  className="flex items-center justify-between gap-2 py-1.5"
                >
                  <span className="min-w-0 flex-1 truncate">{line.sourceName ?? line.name}</span>
                  <span className="font-semibold text-tomato-strong">
                    {formatCurrency(line.lineTotal, report.currency)}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        </>
      ) : null}
    </article>
  );
}
