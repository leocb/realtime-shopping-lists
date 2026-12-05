import { ImageOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { dailyValuePercent } from './nutrition';
import type { ProductInfo } from './types';

const NUTRI_SCORE_GRADES = ['a', 'b', 'c', 'd', 'e'];
const NUTRI_SCORE_TONES = [
  'bg-[#1f7a33]',
  'bg-[#57c96f]',
  'bg-[#eaa900]',
  'bg-[#f08c1a]',
  'bg-[#d93a42]',
];
const NOVA_TONES = ['bg-[#1f7a33]', 'bg-[#57c96f]', 'bg-[#eaa900]', 'bg-[#d93a42]'];

function GradeBar({
  label,
  value,
  tones,
  activeIndex,
}: {
  label: string;
  value: string;
  tones: string[];
  activeIndex: number;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-muted">{label}</span>
        <span className="text-xs font-extrabold">{value}</span>
      </div>
      <div role="img" aria-label={`${label}: ${value}`} className="mt-1.5 flex gap-1">
        {tones.map((tone, index) => (
          <span
            key={tone + index}
            className={`h-1.5 flex-1 rounded-full transition-colors ${
              index <= activeIndex ? tone : 'bg-ink/10'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

export function ProductCard({ product }: { product: ProductInfo }) {
  const { t } = useTranslation();

  const grade = product.nutriScore?.toLowerCase() ?? '';
  const gradeIndex = NUTRI_SCORE_GRADES.indexOf(grade);
  const novaIndex = product.novaGroup ? Math.min(3, Math.max(0, product.novaGroup - 1)) : -1;

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface-2">
      <div className="grid grid-cols-[7.5rem_1fr] sm:grid-cols-[9.5rem_1fr]">
        <div className="relative min-h-36 border-r border-line bg-surface">
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt=""
              className="absolute inset-0 h-full w-full object-contain p-2"
            />
          ) : (
            <span className="grid h-full place-items-center text-muted" aria-hidden>
              <ImageOff size={28} />
            </span>
          )}
        </div>

        <div className="min-w-0 space-y-3 p-4">
          {product.brand ? <p className="text-sm font-extrabold">{product.brand}</p> : null}
          {product.quantityLabel ? (
            <p className="text-xs font-semibold text-muted">{product.quantityLabel}</p>
          ) : null}
          {product.barcode ? (
            <p className="text-[0.7rem] font-medium tracking-wide text-muted">
              {t('scanner.barcode')} {product.barcode}
            </p>
          ) : null}

          {gradeIndex >= 0 ? (
            <GradeBar
              label={t('scanner.nutriScore')}
              value={grade.toUpperCase()}
              tones={NUTRI_SCORE_TONES}
              activeIndex={gradeIndex}
            />
          ) : null}

          {novaIndex >= 0 ? (
            <GradeBar
              label={t('scanner.nova')}
              value={String(product.novaGroup)}
              tones={NOVA_TONES}
              activeIndex={novaIndex}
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
