import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Copy,
  Eraser,
  MoreVertical,
  RotateCcw,
  Settings2,
  Trash2,
  Archive,
  Users,
  ReceiptText,
  ChartColumn,
  Bell,
  BellOff,
} from 'lucide-react';
import { FullPageLoader } from '../../components/FullPageLoader';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/toast/toast-context';
import { useAuth } from '../auth/auth-context';
import { ItemsPanel } from '../items/ItemsPanel';
import { deletePlaceRemote } from '../places/place-service';
import {
  clearListRemote,
  deleteListRemote,
  duplicateListRemote,
  fetchListCard,
  setMembershipArchived,
  setMembershipMuted,
  touchMembership,
} from './list-service';
import type { ListCard, UnusedPlace } from './types';

type BusyAction = 'duplicate' | 'archive' | 'clear' | 'delete' | 'place-delete' | null;

export function ListPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const { listId } = useParams();

  const menu = useRef<HTMLDetailsElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [card, setCard] = useState<ListCard | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<BusyAction>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [unusedPlace, setUnusedPlace] = useState<UnusedPlace | null>(null);

  useEffect(() => {
    if (!user || !listId) return;
    let cancelled = false;

    void fetchListCard(user.uid, listId)
      .then((nextCard) => {
        if (cancelled) return;
        if (!nextCard) {
          setLoading(false);
          return;
        }
        setCard(nextCard);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user, listId]);

  useEffect(() => {
    if (!user || !listId) return;
    void touchMembership(user.uid, listId).catch(() => undefined);
  }, [user, listId]);

  const closeMenu = () => {
    menu.current?.removeAttribute('open');
    setMenuOpen(false);
  };

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (menu.current && !menu.current.contains(event.target as Node)) closeMenu();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMenu();
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  if (!card) {
    if (loading) return <FullPageLoader />;
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-5 py-16 text-center">
        <p className="text-xl font-bold">{t('lists.notFoundTitle')}</p>
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-2xl btn-primary px-5 text-sm font-semibold text-on-accent"
        >
          <ArrowLeft size={16} aria-hidden />
          {t('lists.backHome')}
        </Link>
      </section>
    );
  }

  const { list, membership, place } = card;
  const isOwner = membership.role === 'owner';
  const archived = membership.archivedAt !== null;

  const duplicate = async () => {
    closeMenu();
    setBusy('duplicate');
    try {
      const newId = await duplicateListRemote(list.id);
      toast.show(t('lists.duplicateDone'));
      navigate(`/lists/${newId}`);
    } catch {
      toast.show(t('lists.duplicateFailed'));
    } finally {
      setBusy(null);
    }
  };

  const toggleArchive = async () => {
    closeMenu();
    if (!user) return;
    setBusy('archive');
    try {
      await setMembershipArchived(user.uid, list.id, !archived);
      toast.show(archived ? t('lists.restoreDone') : t('lists.archiveDone'));
      navigate('/');
    } catch {
      toast.show(archived ? t('lists.restoreFailed') : t('lists.archiveFailed'));
    } finally {
      setBusy(null);
    }
  };

  const clear = async () => {
    setBusy('clear');
    try {
      await clearListRemote(list.id);
      setClearOpen(false);
      toast.show(t('lists.clearDone'));
    } catch {
      toast.show(t('lists.clearFailed'));
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setBusy('delete');
    try {
      const result = await deleteListRemote(list.id);
      setDeleteOpen(false);
      toast.show(t('lists.deleteDone'));
      if (result.unusedPlace && result.unusedPlace.ownerId === user?.uid) {
        setUnusedPlace(result.unusedPlace);
      } else {
        navigate('/');
      }
    } catch {
      toast.show(t('lists.deleteFailed'));
    } finally {
      setBusy(null);
    }
  };

  const toggleMute = async () => {
    closeMenu();
    if (!user) return;
    const muted = !membership.muted;
    try {
      await setMembershipMuted(user.uid, list.id, muted);
      setCard({ ...card, membership: { ...membership, muted } });
      toast.show(muted ? t('notifications.muted') : t('notifications.unmuted'));
    } catch {
      toast.show(t('notifications.muteFailed'));
    }
  };

  const removePlace = async () => {
    if (!unusedPlace) return;
    setBusy('place-delete');
    try {
      await deletePlaceRemote(unusedPlace.id);
      toast.show(t('lists.placeDeleteDone'));
    } catch {
      toast.show(t('lists.placeDeleteFailed'));
    } finally {
      setUnusedPlace(null);
      setBusy(null);
      navigate('/');
    }
  };

  const keepPlace = () => {
    setUnusedPlace(null);
    navigate('/');
  };

  return (
    <section className="flex flex-col gap-6 py-8">
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <Link
            to="/"
            aria-label={t('lists.backHome')}
            className="grid size-11 shrink-0 place-items-center rounded-2xl border border-line bg-surface hover:bg-surface-2"
          >
            <ArrowLeft size={18} aria-hidden />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-extrabold tracking-tight sm:text-3xl">
              {list.name}
            </h1>
            <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-muted">
              <span aria-hidden>{place?.emoji || '🛒'}</span>
              <span className="truncate">{place?.name ?? ''}</span>
              {archived ? (
                <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs">
                  {t('lists.archiveTab')}
                </span>
              ) : null}
            </p>
          </div>
        </div>

        <details
          ref={menu}
          className="relative"
          onToggle={(event) => setMenuOpen(event.currentTarget.open)}
        >
          <summary
            className="grid size-11 cursor-pointer list-none place-items-center rounded-2xl border border-line bg-surface transition-colors hover:bg-surface-2 [&::-webkit-details-marker]:hidden"
            aria-label={t('lists.menu')}
            title={t('lists.menu')}
          >
            <MoreVertical size={18} aria-hidden />
          </summary>
          <div className="absolute right-0 z-30 mt-2 w-56 overflow-hidden rounded-2xl border border-line bg-surface shadow-xl shadow-black/10">
            <Link
              to={`/lists/${list.id}/members`}
              className="flex items-center gap-2 px-4 py-3 text-sm font-semibold transition-colors hover:bg-surface-2"
              onClick={closeMenu}
            >
              <Users size={16} aria-hidden />
              {t('members.title')}
            </Link>
            <Link
              to={`/lists/${list.id}/pricing`}
              className="flex items-center gap-2 px-4 py-3 text-sm font-semibold transition-colors hover:bg-surface-2"
              onClick={closeMenu}
            >
              <ReceiptText size={16} aria-hidden />
              {t('expenses.priceSession')}
            </Link>
            <Link
              to={`/lists/${list.id}/expenses`}
              className="flex items-center gap-2 px-4 py-3 text-sm font-semibold transition-colors hover:bg-surface-2"
              onClick={closeMenu}
            >
              <ChartColumn size={16} aria-hidden />
              {t('expenses.title')}
            </Link>
            <Link
              to={`/places/${list.placeId}`}
              className="flex items-center gap-2 px-4 py-3 text-sm font-semibold transition-colors hover:bg-surface-2"
              onClick={closeMenu}
            >
              <Settings2 size={16} aria-hidden />
              {t('lists.placeSettings')}
            </Link>
            <button
              type="button"
              onClick={() => void duplicate()}
              className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold transition-colors hover:bg-surface-2"
            >
              <Copy size={16} aria-hidden />
              {t('lists.duplicate')}
            </button>
            <button
              type="button"
              onClick={() => void toggleMute()}
              className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold transition-colors hover:bg-surface-2"
            >
              {membership.muted ? (
                <BellOff size={16} aria-hidden />
              ) : (
                <Bell size={16} aria-hidden />
              )}
              {membership.muted ? t('notifications.unmute') : t('notifications.mute')}
            </button>
            <button
              type="button"
              onClick={() => void toggleArchive()}
              className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold transition-colors hover:bg-surface-2"
            >
              {archived ? <RotateCcw size={16} aria-hidden /> : <Archive size={16} aria-hidden />}
              {archived ? t('lists.restore') : t('lists.archive')}
            </button>
            {isOwner ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    closeMenu();
                    setClearOpen(true);
                  }}
                  className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold transition-colors hover:bg-surface-2"
                >
                  <Eraser size={16} aria-hidden />
                  {t('lists.clear')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeMenu();
                    setDeleteOpen(true);
                  }}
                  className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-tomato-strong transition-colors hover:bg-surface-2"
                >
                  <Trash2 size={16} aria-hidden />
                  {t('lists.delete')}
                </button>
              </>
            ) : null}
          </div>
        </details>
      </header>

      <ItemsPanel listId={list.id} place={place} />

      {clearOpen ? (
        <ConfirmDialog
          title={t('lists.clearTitle')}
          body={t('lists.clearBody')}
          confirmLabel={t('lists.clearConfirm')}
          danger
          loading={busy === 'clear'}
          onConfirm={() => void clear()}
          onClose={() => setClearOpen(false)}
        />
      ) : null}

      {deleteOpen ? (
        <ConfirmDialog
          title={t('lists.deleteTitle')}
          body={t('lists.deleteBody')}
          confirmLabel={t('lists.deleteConfirm')}
          danger
          loading={busy === 'delete'}
          onConfirm={() => void remove()}
          onClose={() => setDeleteOpen(false)}
        />
      ) : null}

      {unusedPlace ? (
        <ConfirmDialog
          title={t('lists.placeDeleteTitle')}
          body={t('lists.placeDeleteBody', { name: unusedPlace.name })}
          confirmLabel={t('lists.placeDeleteConfirm')}
          cancelLabel={t('lists.placeKeep')}
          danger
          loading={busy === 'place-delete'}
          onConfirm={() => void removePlace()}
          onClose={keepPlace}
        />
      ) : null}
    </section>
  );
}
