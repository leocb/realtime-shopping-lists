import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ImageOff, X } from 'lucide-react';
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
  const [open, setOpen] = useState(false);

  const grade = product.nutriScore?.toLowerCase() ?? '';
  const novaGroup = product.novaGroup;
  const hasGrade = grade in NUTRI_SCORE_TONES;
  const hasNova = Boolean(novaGroup && novaGroup >= 1 && novaGroup <= 4);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="grid grid-cols-[9rem_1fr] sm:grid-cols-[11rem_1fr]">
        {product.imageUrl ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={t('scanner.viewImage')}
            className="relative min-h-44 w-full overflow-hidden border-r border-line bg-surface"
          >
            <img
              src={product.imageUrl}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
          </button>
        ) : (
          <div className="relative grid min-h-44 w-full place-items-center border-r border-line bg-surface text-muted">
            <ImageOff size={28} aria-hidden />
          </div>
        )}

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

          {hasGrade || hasNova ? (
            <div className="flex flex-wrap gap-4 pt-1">
              {hasGrade ? (
                <QualityBadge
                  label={t('scanner.nutriScore')}
                  grade={grade.toUpperCase()}
                  description={t(`scanner.nutriScoreGrades.${grade}`)}
                  tone={NUTRI_SCORE_TONES[grade]}
                />
              ) : null}

              {hasNova && novaGroup ? (
                <QualityBadge
                  label={t('scanner.nova')}
                  grade={String(novaGroup)}
                  description={t(`scanner.novaGroups.${novaGroup}`)}
                  tone={NOVA_TONES[novaGroup - 1]}
                />
              ) : null}
            </div>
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

      {open && product.imageUrl
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={product.name}
              className="fixed inset-0 z-[80] grid place-items-center bg-black/90 p-4 backdrop-blur-md"
              onClick={() => setOpen(false)}
            >
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t('actions.close')}
                className="absolute top-4 right-4 grid size-11 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
              >
                <X size={20} aria-hidden />
              </button>
              <img
                src={product.imageUrl}
                alt={product.name}
                className="max-h-full max-w-full object-contain"
              />
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
