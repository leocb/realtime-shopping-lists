import { useTranslation } from 'react-i18next';
import { formatCurrency } from '../lists/currency';
import { rollingMonthlySpend, type MonthlyReportGroup } from './monthly-summary';

type MonthlySpendChartProps = {
  months: MonthlyReportGroup[];
  selectedKey: string | null;
  currency: string;
};

const WIDTH = 320;
const HEIGHT = 104;
const PAD_X = 8;
const PAD_TOP = 10;
const PAD_BOTTOM = 22;

export function MonthlySpendChart({ months, selectedKey, currency }: MonthlySpendChartProps) {
  const { t } = useTranslation();
  const points = rollingMonthlySpend(months);
  const maxTotal = Math.max(...points.map((point) => point.total), 0.01);
  const stepX = (WIDTH - PAD_X * 2) / (points.length - 1);
  const chartHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const coordinates = points.map((point, index) => ({
    ...point,
    x: PAD_X + index * stepX,
    y: PAD_TOP + chartHeight - (point.total / maxTotal) * chartHeight,
  }));
  const line = coordinates.map((point) => `${point.x},${point.y}`).join(' ');
  const area = `${PAD_X},${PAD_TOP + chartHeight} ${line} ${WIDTH - PAD_X},${PAD_TOP + chartHeight}`;
  const selected = coordinates.find((point) => point.key === selectedKey);

  return (
    <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-sm">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-extrabold tracking-tight">{t('expenses.monthlySpend')}</h2>
        {selected ? (
          <p className="text-xs font-semibold text-muted">
            {formatCurrency(selected.total, currency)}
          </p>
        ) : null}
      </div>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="mt-2 w-full"
        role="img"
        aria-label={t('expenses.monthlySpend')}
      >
        <defs>
          <linearGradient id="spend-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points={area} fill="url(#spend-area)" />
        <polyline
          points={line}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {coordinates.map((point) => {
          const isSelected = point.key === selectedKey;
          return (
            <g key={point.key}>
              <circle
                cx={point.x}
                cy={point.y}
                r={isSelected ? 3.5 : 2}
                fill={isSelected ? 'var(--accent-strong)' : 'var(--accent)'}
              />
              <text
                x={point.x}
                y={HEIGHT - 7}
                textAnchor="middle"
                fontSize="7"
                fill="currentColor"
                className="text-muted"
              >
                {point.month.getMonth() + 1}
              </text>
            </g>
          );
        })}
      </svg>
    </section>
  );
}
