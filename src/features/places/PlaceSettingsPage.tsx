import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  GripVertical,
  Plus,
  Trash2,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/toast/toast-context';
import { useAuth } from '../auth/auth-context';
import { copyPlace, savePlace, subscribePlace } from './place-service';
import { EmojiField } from './EmojiField';
import type { Isle, Place } from './types';

type IsleRowProps = {
  isle: Isle;
  index: number;
  total: number;
  disabled: boolean;
  onChange: (next: Isle) => void;
  onMove: (index: number, delta: number) => void;
  onDelete: () => void;
};

function IsleRow({ isle, index, total, disabled, onChange, onMove, onDelete }: IsleRowProps) {
  const { t } = useTranslation();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: isle.id,
    disabled,
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center gap-1 rounded-2xl border border-line bg-surface p-1.5 ${
        isDragging ? 'shadow-lg' : ''
      }`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        disabled={disabled}
        aria-label={t('places.dragIsle')}
        className="grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-surface-2 disabled:opacity-40"
      >
        <GripVertical size={18} aria-hidden />
      </button>

      <EmojiField
        compact
        label={t('places.emojiLabel')}
        value={isle.emoji}
        disabled={disabled}
        onChange={(emoji) => onChange({ ...isle, emoji })}
      />

      <input
        type="text"
        maxLength={60}
        placeholder={t('places.isleNamePlaceholder')}
        value={isle.name}
        disabled={disabled}
        onChange={(event) => onChange({ ...isle, name: event.target.value })}
        className="h-11 min-w-0 flex-1 rounded-2xl border border-line bg-surface-2 px-3 text-sm outline-none transition-colors focus:border-accent disabled:opacity-60"
      />

      <button
        type="button"
        disabled={disabled || index === 0}
        onClick={() => onMove(index, -1)}
        aria-label={t('places.moveUp')}
        className="grid size-11 place-items-center rounded-xl text-muted hover:bg-surface-2 disabled:opacity-40"
      >
        <ArrowUp size={16} aria-hidden />
      </button>
      <button
        type="button"
        disabled={disabled || index === total - 1}
        onClick={() => onMove(index, 1)}
        aria-label={t('places.moveDown')}
        className="grid size-11 place-items-center rounded-xl text-muted hover:bg-surface-2 disabled:opacity-40"
      >
        <ArrowDown size={16} aria-hidden />
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={onDelete}
        aria-label={t('places.deleteIsle')}
        className="grid size-11 place-items-center rounded-xl text-tomato hover:bg-surface-2 disabled:opacity-40"
      >
        <Trash2 size={16} aria-hidden />
      </button>
    </div>
  );
}

export function PlaceSettingsPage() {
  const { t } = useTranslation();
  const { placeId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [place, setPlace] = useState<Place | null>(null);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('🛒');
  const [isles, setIsles] = useState<Isle[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copying, setCopying] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Isle | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => {
    if (!placeId) return;
    return subscribePlace(placeId, (nextPlace) => {
      setPlace(nextPlace);
      if (nextPlace) {
        setName(nextPlace.name);
        setEmoji(nextPlace.emoji);
        setIsles(nextPlace.isles);
      }
      setLoading(false);
    });
  }, [placeId]);

  if (!user) return null;

  if (!place) {
    if (loading) {
      return <div className="py-16 text-center text-sm text-muted">{t('status.loading')}</div>;
    }
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-5 py-16 text-center">
        <p className="text-xl font-bold">{t('places.notFound')}</p>
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-accent px-5 text-sm font-semibold text-on-accent"
        >
          <ArrowLeft size={16} aria-hidden />
          {t('lists.backHome')}
        </Link>
      </section>
    );
  }

  const readOnly = place.ownerId !== user.uid;

  const persist = async (nextIsles: Isle[]) => {
    if (name.trim().length === 0) {
      setError(t('places.nameRequired'));
      return;
    }
    if (nextIsles.some((isle) => isle.name.trim().length === 0)) {
      setError(t('places.isleNameRequired'));
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await savePlace(place.id, {
        name,
        emoji,
        isles: nextIsles.map((isle) => ({ ...isle, name: isle.name.trim() })),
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
    const next = arrayMove(isles, index, index + delta);
    setIsles(next);
    void persist(next);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = isles.findIndex((isle) => isle.id === active.id);
    const newIndex = isles.findIndex((isle) => isle.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;

    const next = arrayMove(isles, oldIndex, newIndex);
    setIsles(next);
    void persist(next);
  };

  const handleSave = () => {
    void persist(isles);
  };

  const handleCopy = async () => {
    setCopying(true);
    try {
      const newId = await copyPlace(place, user.uid);
      toast.show(t('places.copyDone'));
      navigate(`/places/${newId}`, { replace: true });
    } catch {
      toast.show(t('places.copyFailed'));
    } finally {
      setCopying(false);
    }
  };

  return (
    <section className="mx-auto w-full max-w-2xl py-8">
      <Link
        to="/"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted hover:text-ink"
      >
        <ArrowLeft size={16} aria-hidden />
        {t('lists.backHome')}
      </Link>

      <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
        {t('places.settingsTitle')}
      </h1>

      {readOnly ? (
        <div className="mt-4 rounded-2xl border border-sun/40 bg-sun/10 p-4">
          <p className="font-semibold">{t('places.copyTitle')}</p>
          <p className="mt-1 text-sm text-muted">{t('places.copyBody')}</p>
          <Button
            type="button"
            variant="secondary"
            className="mt-4"
            loading={copying}
            onClick={() => void handleCopy()}
          >
            <Copy size={16} aria-hidden />
            {t('places.copy')}
          </Button>
        </div>
      ) : null}

      <div className="mt-6 space-y-5 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row">
          <div className="flex-1">
            <label htmlFor="place-name" className="text-sm font-semibold">
              {t('places.nameLabel')}
            </label>
            <input
              id="place-name"
              type="text"
              maxLength={80}
              value={name}
              disabled={readOnly}
              onChange={(event) => setName(event.target.value)}
              className="mt-1.5 h-12 w-full rounded-2xl border border-line bg-surface-2 px-4 text-sm outline-none transition-colors focus:border-accent disabled:opacity-60"
            />
          </div>
          <EmojiField
            label={t('places.emojiLabel')}
            value={emoji}
            disabled={readOnly}
            onChange={setEmoji}
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">{t('places.islesTitle')}</h2>
              <p className="mt-0.5 text-xs text-muted">{t('places.islesHint')}</p>
            </div>
            {!readOnly ? (
              <Button
                type="button"
                variant="secondary"
                className="px-3"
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

          {isles.length === 0 ? (
            <p className="mt-4 text-sm text-muted">{t('places.emptyIsles')}</p>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={isles.map((isle) => isle.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="mt-2 space-y-2">
                  {isles.map((isle, index) => (
                    <IsleRow
                      key={isle.id}
                      isle={isle}
                      index={index}
                      total={isles.length}
                      disabled={readOnly}
                      onChange={(next) =>
                        setIsles((current) =>
                          current.map((item) => (item.id === next.id ? next : item)),
                        )
                      }
                      onMove={move}
                      onDelete={() => setDeleteTarget(isle)}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-2xl bg-tomato/10 px-4 py-3 text-sm font-semibold text-tomato"
          >
            {error}
          </p>
        ) : null}

        {!readOnly ? (
          <div className="flex items-center gap-3">
            <Button type="button" loading={saving} onClick={handleSave}>
              {saving ? t('places.saving') : t('places.save')}
            </Button>
            {saved ? (
              <span className="flex items-center gap-1 text-sm font-semibold text-accent-strong">
                <Check size={16} aria-hidden />
                {t('places.saved')}
              </span>
            ) : null}
          </div>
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
            setDeleteTarget(null);
            setIsles(next);
            void persist(next);
          }}
          onClose={() => setDeleteTarget(null)}
        />
      ) : null}
    </section>
  );
}
