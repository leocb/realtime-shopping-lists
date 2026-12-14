import { ChevronRight, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import type { ListCard } from './types';

type ListCardItemProps = {
  card: ListCard;
  onRestore?: () => void;
  restoring?: boolean;
};

export function ListCardItem({ card, onRestore, restoring = false }: ListCardItemProps) {
  const { t } = useTranslation();
  const { list, membership, places } = card;
  const active = places.filter((place) => place.archivedAt === null);
  const names = active
    .slice(0, 2)
    .map((place) => place.name)
    .join(' · ');
  const extra = active.length > 2 ? ` +${active.length - 2}` : '';

  return (
    <div className="flex items-stretch gap-2 rounded-[var(--radius-card)] border border-line bg-surface p-2 shadow-sm transition-transform duration-200 hover:-translate-y-0.5">
      <Link
        to={`/lists/${list.id}`}
        className="flex min-w-0 flex-1 items-center gap-4 rounded-2xl p-2 transition-colors hover:bg-surface-2"
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent-soft text-2xl">
          {list.emoji || '🛒'}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-bold">{list.name}</span>
          <span className="block truncate text-sm text-muted">
            {names}
            {extra}
          </span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />
      </Link>

      {onRestore ? (
        <Button
          type="button"
          variant="secondary"
          loading={restoring}
          onClick={onRestore}
          className="my-auto shrink-0 px-3"
        >
          <RotateCcw size={16} aria-hidden />
          {t('lists.restore')}
        </Button>
      ) : null}

      {membership.archivedAt ? (
        <span className="my-auto shrink-0 rounded-full bg-surface-2 px-3 py-1 text-xs font-semibold text-muted">
          {t('lists.archiveTab')}
        </span>
      ) : null}
    </div>
  );
}
