import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Plus,
  RotateCcw,
  Trash2,
  Archive,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/toast/toast-context';
import { useAuth } from '../auth/auth-context';
import { deletePlaceAliasesForPlace } from '../expenses/alias-service';
import { EmojiField } from '../places/EmojiField';
import { formatCnpj } from '../places/cnpj';
import { setPlaceArchived, savePlaceName, subscribePlaces } from '../places/place-service';
import type { Place } from '../places/types';
import { saveListSettings, subscribeList } from './list-service';
import type { Isle, ListRecord } from './types';

type IsleRowProps = {
  isle: Isle;
  index: number;
  total: number;
  onChange: (next: Isle) => void;
  onBlur: () => void;
  onMove: (index: number, delta: number) => void;
  onDelete: () => void;
};

function IsleRow({ isle, index, total, onChange, onBlur, onMove, onDelete }: IsleRowProps) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center gap-1 rounded-2xl border border-line bg-surface p-1.5">
      <EmojiField
        compact
        label={t('places.emojiLabel')}
        value={isle.emoji}
        onChange={(emoji) => onChange({ ...isle, emoji })}
      />
      <input
        type="text"
        maxLength={60}
        placeholder={t('places.isleNamePlaceholder')}
        value={isle.name}
        onChange={(event) => onChange({ ...isle, name: event.target.value })}
        onBlur={onBlur}
        className="h-11 min-w-0 flex-1 rounded-2xl border border-line bg-surface px-3 text-sm outline-none transition-colors focus:border-accent"
      />
      <button
        type="button"
        disabled={index === 0}
        onClick={() => onMove(index, -1)}
        aria-label={t('places.moveUp')}
        className="grid size-11 place-items-center rounded-xl text-muted hover:bg-surface-2 disabled:opacity-40"
      >
        <ArrowUp size={16} aria-hidden />
      </button>
      <button
        type="button"
        disabled={index === total - 1}
        onClick={() => onMove(index, 1)}
        aria-label={t('places.moveDown')}
        className="grid size-11 place-items-center rounded-xl text-muted hover:bg-surface-2 disabled:opacity-40"
      >
        <ArrowDown size={16} aria-hidden />
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label={t('places.deleteIsle')}
        className="grid size-11 place-items-center rounded-xl text-tomato-strong hover:bg-surface-2"
      >
        <Trash2 size={16} aria-hidden />
      </button>
    </div>
  );
}

export function ListSettingsPage() {
  const { t } = useTranslation();
  const { listId } = useParams();
  const { user } = useAuth();
  const toast = useToast();

  const [list, setList] = useState<ListRecord | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('🛒');
  const [isles, setIsles] = useState<Isle[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Isle | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<Place | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loaded = useRef(false);

  useEffect(() => {
    if (!listId) return;
    return subscribeList(listId, (nextList) => {
      setList(nextList);
      if (nextList && !loaded.current) {
        loaded.current = true;
        setName(nextList.name);
        setEmoji(nextList.emoji);
        setIsles(nextList.isles);
      }
      setLoading(false);
    });
  }, [listId]);

  useEffect(() => {
    if (!listId) return;
    return subscribePlaces(listId, setPlaces);
  }, [listId]);

  if (!user) return null;

  if (!list) {
    if (loading) {
      return <div className="py-16 text-center text-sm text-muted">{t('status.loading')}</div>;
    }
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

  const persist = async (nextIsles: Isle[], overrides: { name?: string; emoji?: string } = {}) => {
    const nextName = overrides.name ?? name;
    const nextEmoji = overrides.emoji ?? emoji;
    if (nextName.trim().length === 0) {
      setError(t('lists.nameRequired'));
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await saveListSettings(list.id, {
        name: nextName,
        emoji: nextEmoji,
        isles: nextIsles
          .filter((isle) => isle.name.trim().length > 0)
          .map((isle) => ({ ...isle, name: isle.name.trim() })),
      });
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2000);
    } catch {
      setError(t('places.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const move = (index: number, delta: number) => {
    const next = [...isles];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setIsles(next);
    void persist(next);
  };

  const savePlace = async (place: Place, nextName: string) => {
    const trimmed = nextName.trim();
    if (!trimmed || trimmed === place.name) return;
    try {
      await savePlaceName(place.id, trimmed);
      toast.show(t('places.saved'));
    } catch {
      toast.show(t('places.saveFailed'));
    }
  };

  const archive = async () => {
    if (!archiveTarget || !listId) return;
    try {
      await setPlaceArchived(archiveTarget.id, true);
      await deletePlaceAliasesForPlace(listId, archiveTarget.id);
      toast.show(t('places.archiveDone'));
    } catch {
      toast.show(t('places.archiveFailed'));
    } finally {
      setArchiveTarget(null);
    }
  };

  const restore = async (place: Place) => {
    try {
      await setPlaceArchived(place.id, false);
      toast.show(t('places.restoreDone'));
    } catch {
      toast.show(t('places.restoreFailed'));
    }
  };

  const activePlaces = places
    .filter((place) => place.archivedAt === null)
    .sort((left, right) => {
      const leftUsed = left.lastUsedAt?.toMillis() ?? 0;
      const rightUsed = right.lastUsedAt?.toMillis() ?? 0;
      return rightUsed - leftUsed || left.name.localeCompare(right.name);
    });
  const archivedPlaces = places
    .filter((place) => place.archivedAt !== null)
    .sort((left, right) => left.name.localeCompare(right.name));

  return (
    <section className="mx-auto w-full max-w-2xl py-8">
      <Link
        to={`/lists/${list.id}`}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted hover:text-ink"
      >
        <ArrowLeft size={16} aria-hidden />
        {list.name}
      </Link>

      <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
        {t('lists.listSettings')}
      </h1>

      <div className="mt-6 space-y-5 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-sm">
        <div className="flex items-end gap-2">
          <EmojiField
            compact
            label={t('lists.emojiLabel')}
            value={emoji}
            onChange={(nextEmoji) => {
              setEmoji(nextEmoji);
              void persist(isles, { emoji: nextEmoji });
            }}
          />
          <div className="min-w-0 flex-1">
            <label htmlFor="list-name" className="text-sm font-semibold">
              {t('lists.nameLabel')}
            </label>
            <input
              id="list-name"
              type="text"
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
              onBlur={() => void persist(isles)}
              className="mt-1.5 h-12 w-full rounded-2xl border border-line bg-surface px-4 text-sm outline-none transition-colors focus:border-accent"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">{t('places.islesTitle')}</h2>
              <p className="mt-0.5 text-xs text-muted">{t('places.islesHint')}</p>
            </div>
            <Button
              type="button"
              variant="secondary"
              className="px-3"
              onClick={() =>
                setIsles((current) => [
                  { id: crypto.randomUUID(), name: '', emoji: '🛒' },
                  ...current,
                ])
              }
            >
              <Plus size={16} aria-hidden />
              {t('places.addIsle')}
            </Button>
          </div>

          {isles.length === 0 ? (
            <p className="mt-4 text-sm text-muted">{t('places.emptyIsles')}</p>
          ) : (
            <div className="mt-2 space-y-2">
              {isles.map((isle, index) => (
                <IsleRow
                  key={isle.id}
                  isle={isle}
                  index={index}
                  total={isles.length}
                  onChange={(next) =>
                    setIsles((current) =>
                      current.map((item) => (item.id === next.id ? next : item)),
                    )
                  }
                  onBlur={() => void persist(isles)}
                  onMove={move}
                  onDelete={() => setDeleteTarget(isle)}
                />
              ))}
            </div>
          )}
          {isles.length > 6 ? (
            <Button
              type="button"
              variant="ghost"
              className="mt-2 px-2"
              onClick={() =>
                setIsles((current) => [
                  ...current,
                  { id: crypto.randomUUID(), name: '', emoji: '🛒' },
                ])
              }
            >
              <Plus size={16} aria-hidden />
              {t('places.addIsle')}
            </Button>
          ) : null}
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-2xl bg-tomato/10 px-4 py-3 text-sm font-semibold text-tomato-strong"
          >
            {error}
          </p>
        ) : null}

        <div className="flex min-h-6 items-center justify-end gap-3 text-sm font-semibold">
          {saving ? (
            <span className="text-muted">{t('places.saving')}</span>
          ) : saved ? (
            <span className="flex items-center gap-1 text-accent-strong">
              <Check size={16} aria-hidden />
              {t('places.saved')}
            </span>
          ) : null}
        </div>
      </div>

      <div className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-sm">
        <h2 className="text-lg font-bold">{t('places.knownTitle')}</h2>
        <p className="mt-0.5 text-xs text-muted">{t('places.knownHint')}</p>

        {activePlaces.length === 0 && archivedPlaces.length === 0 ? (
          <p className="mt-4 text-sm text-muted">{t('places.knownEmpty')}</p>
        ) : null}

        <div className="mt-3 space-y-2">
          {activePlaces.map((place) => (
            <div
              key={place.id}
              className="flex items-center gap-2 rounded-2xl border border-line bg-surface p-1.5"
            >
              <div className="min-w-0 flex-1 px-2">
                <p className="text-[0.65rem] font-bold uppercase tracking-wide text-muted">
                  {formatCnpj(place.cnpj) || t('places.noCnpj')}
                </p>
                <input
                  type="text"
                  maxLength={80}
                  defaultValue={place.name}
                  onBlur={(event) => void savePlace(place, event.target.value)}
                  className="h-10 w-full rounded-xl border border-line bg-surface px-2 text-sm font-semibold outline-none focus:bg-surface-2"
                />
              </div>
              <button
                type="button"
                onClick={() => setArchiveTarget(place)}
                aria-label={t('places.archive')}
                title={t('places.archive')}
                className="grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-tomato-strong"
              >
                <Archive size={17} aria-hidden />
              </button>
            </div>
          ))}
        </div>

        {archivedPlaces.length > 0 ? (
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer font-bold">{t('places.archivedTitle')}</summary>
            <div className="mt-2 space-y-2">
              {archivedPlaces.map((place) => (
                <div
                  key={place.id}
                  className="flex items-center gap-2 rounded-2xl border border-line bg-surface-2 px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.65rem] font-bold uppercase tracking-wide text-muted">
                      {formatCnpj(place.cnpj) || t('places.noCnpj')}
                    </p>
                    <p className="truncate text-sm font-semibold">{place.name}</p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    className="min-h-9 px-3 text-xs"
                    onClick={() => void restore(place)}
                  >
                    <RotateCcw size={14} aria-hidden />
                    {t('lists.restore')}
                  </Button>
                </div>
              ))}
            </div>
          </details>
        ) : null}
      </div>

      {deleteTarget ? (
        <ConfirmDialog
          title={t('places.deleteIsleTitle')}
          body={t('places.deleteIsleBody')}
          confirmLabel={t('places.deleteIsleConfirm')}
          danger
          onConfirm={() => {
            const next = isles.filter((isle) => isle.id !== deleteTarget.id);
            setIsles(next);
            setDeleteTarget(null);
            void persist(next);
          }}
          onClose={() => setDeleteTarget(null)}
        />
      ) : null}

      {archiveTarget ? (
        <ConfirmDialog
          title={t('places.archiveTitle')}
          body={t('places.archiveBody', { name: archiveTarget.name })}
          confirmLabel={t('places.archiveConfirm')}
          danger
          onConfirm={() => void archive()}
          onClose={() => setArchiveTarget(null)}
        />
      ) : null}
    </section>
  );
}
