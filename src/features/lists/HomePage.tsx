import { Archive, ClipboardList, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { FullPageLoader } from '../../components/FullPageLoader';
import { useAuth } from '../auth/auth-context';
import { ListCardItem } from '../lists/ListCardItem';
import { useLists } from '../lists/use-lists';

export function HomePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { cards, loading } = useLists(user?.uid ?? '');
  const active = cards.filter((card) => !card.membership.archivedAt);

  return (
    <section className="flex flex-col gap-6 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t('lists.title')}</h1>
        <div className="flex items-center gap-2">
          <Link
            to="/archive"
            className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-semibold transition-colors hover:bg-surface-2"
          >
            <Archive size={16} aria-hidden />
            {t('lists.archiveTab')}
          </Link>
          <Link
            to="/lists/new"
            className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-accent px-4 text-sm font-semibold text-on-accent shadow-sm shadow-accent/25 transition-transform active:scale-[0.98] hover:bg-accent-strong"
          >
            <Plus size={16} aria-hidden />
            {t('lists.new')}
          </Link>
        </div>
      </header>

      {loading ? <FullPageLoader /> : null}

      {!loading && active.length === 0 ? (
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-10 text-center shadow-sm">
          <ClipboardList size={40} className="mx-auto text-accent" aria-hidden />
          <p className="mt-4 text-lg font-bold">{t('lists.emptyTitle')}</p>
          <p className="mt-2 text-sm text-muted">{t('lists.emptyBody')}</p>
          <Link
            to="/lists/new"
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-2xl bg-accent px-4 text-sm font-semibold text-on-accent"
          >
            <Plus size={16} aria-hidden />
            {t('lists.new')}
          </Link>
        </div>
      ) : null}

      {!loading && active.length > 0 ? (
        <div className="flex flex-col gap-3">
          {active.map((card) => (
            <ListCardItem key={card.list.id} card={card} />
          ))}
        </div>
      ) : null}
    </section>
  );
}
