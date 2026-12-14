import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { useAuth } from '../auth/auth-context';
import { EmojiField } from '../places/EmojiField';
import { defaultCurrency } from './currency';
import { createListRemote } from './list-service';
import type { Isle } from './types';
import { useLists } from './use-lists';

export function NewListPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { cards, loading: listsLoading } = useLists(user?.uid ?? '');

  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('🛒');
  const [reuseFrom, setReuseFrom] = useState('');
  const [isles, setIsles] = useState<Isle[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  const addIsle = () => {
    setIsles((current) => [...current, { id: crypto.randomUUID(), name: '', emoji: '🛒' }]);
  };

  const reuse = (listId: string) => {
    setReuseFrom(listId);
    const source = cards.find((card) => card.list.id === listId);
    if (!source) return;
    setIsles(source.list.isles.map((isle) => ({ ...isle, id: crypto.randomUUID() })));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (name.trim().length === 0) {
      setError(t('lists.nameRequired'));
      return;
    }

    setBusy(true);
    try {
      const listId = await createListRemote({
        name,
        emoji,
        isles: isles
          .filter((isle) => isle.name.trim().length > 0)
          .map((isle) => ({ id: isle.id, name: isle.name.trim(), emoji: isle.emoji })),
        currency: defaultCurrency(),
      });
      navigate(`/lists/${listId}`, { replace: true });
    } catch {
      setError(t('lists.createFailed'));
    } finally {
      setBusy(false);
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
        {t('lists.newTitle')}
      </h1>

      <form onSubmit={(event) => void handleSubmit(event)} className="mt-6 space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row">
          <div className="min-w-0 flex-1">
            <label htmlFor="list-name" className="text-sm font-semibold">
              {t('lists.nameLabel')}
            </label>
            <input
              id="list-name"
              type="text"
              autoFocus
              maxLength={80}
              placeholder={t('lists.namePlaceholder')}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-1.5 h-12 w-full rounded-2xl border border-line bg-surface px-4 text-sm outline-none transition-colors focus:border-accent"
            />
          </div>
          <div>
            <span className="text-sm font-semibold">{t('lists.emojiLabel')}</span>
            <EmojiField label={t('lists.emojiLabel')} value={emoji} onChange={setEmoji} />
          </div>
        </div>

        {!listsLoading && cards.length > 0 ? (
          <div>
            <span className="text-sm font-semibold">{t('lists.reuseIsles')}</span>
            <Select
              className="mt-1.5"
              value={reuseFrom}
              ariaLabel={t('lists.reuseIsles')}
              onChange={reuse}
              options={[
                { value: '', label: t('lists.reuseNone') },
                ...cards.map((card) => ({
                  value: card.list.id,
                  label: card.list.name,
                  leading: card.list.emoji,
                })),
              ]}
            />
          </div>
        ) : null}

        <fieldset>
          <legend className="text-sm font-semibold">{t('places.islesTitle')}</legend>
          <div className="mt-2 space-y-2">
            {isles.map((isle) => (
              <div key={isle.id} className="flex items-center gap-1">
                <EmojiField
                  compact
                  label={t('places.emojiLabel')}
                  value={isle.emoji}
                  onChange={(nextEmoji) =>
                    setIsles((current) =>
                      current.map((item) =>
                        item.id === isle.id ? { ...item, emoji: nextEmoji } : item,
                      ),
                    )
                  }
                />
                <input
                  type="text"
                  maxLength={60}
                  placeholder={t('places.isleNamePlaceholder')}
                  value={isle.name}
                  onChange={(event) =>
                    setIsles((current) =>
                      current.map((item) =>
                        item.id === isle.id ? { ...item, name: event.target.value } : item,
                      ),
                    )
                  }
                  className="h-11 min-w-0 flex-1 rounded-2xl border border-line bg-surface px-4 text-sm outline-none focus:border-accent"
                />
                <button
                  type="button"
                  onClick={() =>
                    setIsles((current) => current.filter((item) => item.id !== isle.id))
                  }
                  aria-label={t('places.deleteIsle')}
                  className="grid size-11 place-items-center rounded-2xl text-tomato-strong hover:bg-surface-2"
                >
                  <Trash2 size={16} aria-hidden />
                </button>
              </div>
            ))}
          </div>
          <Button type="button" variant="ghost" className="mt-2 px-2" onClick={addIsle}>
            <Plus size={16} aria-hidden />
            {t('places.addIsle')}
          </Button>
        </fieldset>

        {error ? (
          <p
            role="alert"
            className="rounded-2xl bg-tomato/10 px-4 py-3 text-sm font-semibold text-tomato-strong"
          >
            {error}
          </p>
        ) : null}

        <div className="flex justify-end">
          <Button type="submit" loading={busy}>
            {busy ? t('lists.creating') : t('lists.create')}
          </Button>
        </div>
      </form>
    </section>
  );
}
