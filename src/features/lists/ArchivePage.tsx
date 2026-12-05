import { Archive, ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { FullPageLoader } from '../../components/FullPageLoader';
import { useToast } from '../../components/toast/toast-context';
import { useAuth } from '../auth/auth-context';
import { ListCardItem } from './ListCardItem';
import { setMembershipArchived } from './list-service';
import { useLists } from './use-lists';
import { useState } from 'react';

export function ArchivePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { cards, loading } = useLists(user?.uid ?? '');
  const toast = useToast();
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const archived = cards.filter((card) => card.membership.archivedAt);

  const restore = async (listId: string) => {
    if (!user) return;
    setRestoringId(listId);
    try {
      await setMembershipArchived(user.uid, listId, false);
      toast.show(t('lists.restoreDone'));
    } catch {
      toast.show(t('lists.restoreFailed'));
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <section className="flex flex-col gap-6 py-8">
      <header className="flex items-center gap-3">
        <Link
          to="/"
          aria-label={t('lists.backHome')}
          className="grid size-11 place-items-center rounded-2xl border border-line bg-surface hover:bg-surface-2"
        >
          <ArrowLeft size={18} aria-hidden />
        </Link>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
          {t('lists.archiveTab')}
        </h1>
      </header>

      {loading ? <FullPageLoader /> : null}

      {!loading && archived.length === 0 ? (
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-10 text-center shadow-sm">
          <Archive size={40} className="mx-auto text-accent" aria-hidden />
          <p className="mt-4 text-lg font-bold">{t('lists.archiveEmptyTitle')}</p>
          <p className="mt-2 text-sm text-muted">{t('lists.archiveEmptyBody')}</p>
        </div>
      ) : null}

      {!loading && archived.length > 0 ? (
        <div className="flex flex-col gap-3">
          {archived.map((card) => (
            <ListCardItem
              key={card.list.id}
              card={card}
              onRestore={() => void restore(card.list.id)}
              restoring={restoringId === card.list.id}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}
