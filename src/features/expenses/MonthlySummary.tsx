import { useTranslation } from 'react-i18next';
import { Select } from '../../components/ui/Select';
import { formatCurrency } from '../lists/currency';
import { totalsByIsle } from './matching';
import { monthYearLabel, type MonthlyReportGroup } from './monthly-summary';

const COLORS = ['#136290', '#3EA38B', '#82C4BD', '#E0A458', '#C65D7B', '#7FB069', '#9B7EDE'];

const SIZE = 148;
const STROKE = 22;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

type MonthlySummaryProps = {
  group: MonthlyReportGroup;
  months: MonthlyReportGroup[];
  selectedKey: string;
  onSelect: (key: string) => void;
  isles: { id: string; name: string; emoji: string }[];
  currency: string;
};

export function MonthlySummary({
  group,
  months,
  selectedKey,
  onSelect,
  isles,
  currency,
}: MonthlySummaryProps) {
  const { t, i18n } = useTranslation();
  const segments = totalsByIsle(
    group.reports.flatMap((report) => report.lines),
    isles,
    t('items.unsorted'),
  )
    .filter((segment) => segment.total > 0)
    .sort((left, right) => right.total - left.total);
  const segmentTotal = segments.reduce((sum, segment) => sum + segment.total, 0);
  const maxTotal = Math.max(...segments.map((segment) => segment.total), 0.01);
  const arcLength = (total: number): number =>
    segmentTotal > 0 ? (total / segmentTotal) * CIRCUMFERENCE : 0;
  const arcs = segments.map((segment, index) => {
    const length = arcLength(segment.total);
    const offset = segments
      .slice(0, index)
      .reduce((sum, previous) => sum + arcLength(previous.total), 0);
    return {
      segment,
      index,
      length,
      offset,
      percent: segmentTotal > 0 ? segment.total / segmentTotal : 0,
    };
  });

  return (
    <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="w-56 max-w-full">
          <Select
            value={selectedKey}
            ariaLabel={t('expenses.monthLabel')}
            onChange={onSelect}
            options={months.map((month) => ({
              value: month.key,
              label: month.month
                ? monthYearLabel(month.month, i18n.language)
                : t('expenses.unknownMonth'),
            }))}
          />
          <p className="mt-1 text-xs text-muted">
            {t('expenses.sessionCount', { count: group.reports.length })}
          </p>
        </div>
        <p className="text-xl font-extrabold text-accent-strong">
          {formatCurrency(group.total, currency)}
        </p>
      </div>

      <div className="mt-4 grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center">
        <div className="relative mx-auto size-[132px] shrink-0">
          <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="size-full" aria-hidden>
            <circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              stroke="currentColor"
              strokeWidth={STROKE}
              className="text-surface-2"
            />
            {arcs.map(({ segment, index, length, offset }) => (
              <circle
                key={segment.id}
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={RADIUS}
                fill="none"
                stroke={COLORS[index % COLORS.length]}
                strokeWidth={STROKE}
                strokeDasharray={`${length} ${CIRCUMFERENCE}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
                transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
              />
            ))}
            {arcs.map(({ segment, length, offset, percent }) => {
              if (percent < 0.08) return null;
              const angle = -Math.PI / 2 + ((offset + length / 2) / CIRCUMFERENCE) * 2 * Math.PI;
              const x = SIZE / 2 + Math.cos(angle) * RADIUS;
              const y = SIZE / 2 + Math.sin(angle) * RADIUS;
              return (
                <text
                  key={`label-${segment.id}`}
                  x={x}
                  y={y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="#ffffff"
                  stroke="rgba(0, 0, 0, 0.35)"
                  strokeWidth={2}
                  paintOrder="stroke"
                  fontSize={10}
                  fontWeight={700}
                >
                  {Math.round(percent * 100)}%
                </text>
              );
            })}
          </svg>
          <div
            className="pointer-events-none absolute inset-0 grid place-items-center text-center"
            aria-hidden
          >
            <span className="text-sm font-extrabold">{formatCurrency(group.total, currency)}</span>
          </div>
        </div>

        <div className="space-y-2">
          {segments.map((segment, index) => (
            <div key={segment.id} className="flex items-center gap-2 text-sm">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: COLORS[index % COLORS.length] }}
                aria-hidden
              />
              <span aria-hidden>{segment.emoji}</span>
              <span className="min-w-0 flex-1 truncate">{segment.name}</span>
              <span className="font-semibold">{formatCurrency(segment.total, currency)}</span>
              <span className="h-1.5 w-12 overflow-hidden rounded-full bg-surface-2">
                <span
                  className="block h-full rounded-full"
                  style={{
                    width: `${Math.round((segment.total / maxTotal) * 100)}%`,
                    backgroundColor: COLORS[index % COLORS.length],
                  }}
                />
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
