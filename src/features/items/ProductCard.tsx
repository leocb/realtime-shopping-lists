import { ImageOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { dailyValuePercent } from './nutrition';
import type { ProductInfo } from './types';

const NUTRI_SCORE_TONES: Record<string, string> = {
  a: 'bg-secondary',
  b: 'bg-[#7fc4b2]',
  c: 'bg-[#e0a72e]',
  d: 'bg-[#f27c38]',
  e: 'bg-tomato',
};
const NOVA_TONES = ['bg-secondary', 'bg-[#7fc4b2]', 'bg-[#e0a72e]', 'bg-tomato'];

function QualityBadge({
  label,
  grade,
  description,
  tone,
}: {
  label: string;
  grade: string;
  description: string;
  tone: string;
}) {
  return (
    <div
      role="group"
      aria-label={`${label}: ${grade}, ${description}`}
      className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-2 py-1.5"
    >
      <span
        className={`grid size-7 shrink-0 place-items-center rounded-lg text-sm font-extrabold text-[#101719] ${tone}`}
        aria-hidden
      >
        {grade}
      </span>
      <span className="min-w-0">
        <span className="block text-[0.6rem] font-bold uppercase tracking-wider text-muted">
          {label}
        </span>
        <span className="block truncate text-xs font-bold">{description}</span>
      </span>
    </div>
  );
}

export function ProductCard({ product }: { product: ProductInfo }) {
  const { t } = useTranslation();

  const grade = product.nutriScore?.toLowerCase() ?? '';
  const novaGroup = product.novaGroup;

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="grid grid-cols-[9rem_1fr] sm:grid-cols-[11rem_1fr]">
        <div className="relative min-h-44 border-r border-line bg-surface">
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt=""
              className="absolute inset-0 h-full w-full object-contain"
            />
          ) : (
            <span className="grid h-full place-items-center text-muted" aria-hidden>
              <ImageOff size={28} />
            </span>
          )}
        </div>

        <div className="min-w-0 space-y-3 p-4">
          {product.brand ? (
            <div>
              <span className="block text-[0.6rem] font-bold uppercase tracking-wider text-muted">
                {t('scanner.brand')}
              </span>
              <p className="text-sm font-extrabold">{product.brand}</p>
            </div>
          ) : null}
          {product.quantityLabel ? (
            <div>
              <span className="block text-[0.6rem] font-bold uppercase tracking-wider text-muted">
                {t('scanner.size')}
              </span>
              <p className="text-xs font-semibold">{product.quantityLabel}</p>
            </div>
          ) : null}

          {grade in NUTRI_SCORE_TONES ? (
            <QualityBadge
              label={t('scanner.nutriScore')}
              grade={grade.toUpperCase()}
              description={t(`scanner.nutriScoreGrades.${grade}`)}
              tone={NUTRI_SCORE_TONES[grade]}
            />
          ) : null}

          {novaGroup && novaGroup >= 1 && novaGroup <= 4 ? (
            <QualityBadge
              label={t('scanner.nova')}
              grade={String(novaGroup)}
              description={t(`scanner.novaGroups.${novaGroup}`)}
              tone={NOVA_TONES[novaGroup - 1]}
            />
          ) : null}
        </div>
      </div>

      {product.allergens.length > 0 ? (
        <div className="border-t border-line px-4 py-3">
          <p className="text-xs font-bold">{t('scanner.allergens')}</p>
          <p className="mt-2 text-xs text-muted">{product.allergens.join(', ')}</p>
        </div>
      ) : null}

      {product.ingredients ? (
        <details className="border-t border-line px-4 py-3 text-xs">
          <summary className="cursor-pointer font-bold">{t('scanner.ingredients')}</summary>
          <p className="mt-2 text-muted">{product.ingredients}</p>
        </details>
      ) : null}

      {product.nutrition ? (
        <details className="border-t border-line px-4 py-3 text-xs">
          <summary className="cursor-pointer font-bold">{t('scanner.nutrition')}</summary>
          <div className="mt-2 overflow-hidden rounded-xl border border-line bg-surface">
            <table className="w-full border-collapse">
              <thead className="text-muted">
                <tr className="border-b border-line">
                  <th scope="col" className="px-3 py-2 text-left font-semibold">
                    {t('scanner.nutrient')}
                  </th>
                  <th scope="col" className="px-2 py-2 text-right font-semibold">
                    {t('scanner.amount')}
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-semibold">
                    {t('scanner.dailyValue')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(product.nutrition).map(([key, value]) => {
                  const percent = dailyValuePercent(key, value);
                  return (
                    <tr key={key} className="border-t border-line/70">
                      <th scope="row" className="px-3 py-2 text-left font-semibold">
                        {t(`scanner.nutrients.${key}`)}
                      </th>
                      <td className="px-2 py-2 text-right tabular-nums">{value}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-muted">
                        {percent === null ? '-' : `${percent}%`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}
    </div>
  );
}
