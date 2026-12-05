import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, MapPin, Plus, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../auth/auth-context';
import { defaultCurrency } from './currency';
import { createListRemote } from './list-service';
import { createPlace, subscribeOwnedPlaces } from '../places/place-service';
import type { Place } from '../places/types';

type IsleDraft = {
  id: string;
  name: string;
};

export function NewListPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [places, setPlaces] = useState<Place[]>([]);
  const [placesLoading, setPlacesLoading] = useState(true);
  const [name, setName] = useState('');
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [creatingPlace, setCreatingPlace] = useState(false);
  const [placeName, setPlaceName] = useState('');
  const [placeEmoji, setPlaceEmoji] = useState('🛒');
  const [isles, setIsles] = useState<IsleDraft[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    return subscribeOwnedPlaces(user.uid, (nextPlaces) => {
      setPlaces(nextPlaces);
      setPlacesLoading(false);
      setCreatingPlace((current) => current || nextPlaces.length === 0);
    });
  }, [user]);

  if (!user) return null;

  const effectivePlaceId = selectedPlaceId ?? places[0]?.id ?? null;

  const addIsle = () => {
    setIsles((current) => [...current, { id: crypto.randomUUID(), name: '' }]);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (name.trim().length === 0) {
      setError(t('lists.nameLabel'));
      return;
    }

    setBusy(true);
    try {
      let placeId = effectivePlaceId;
      if (creatingPlace) {
        if (placeName.trim().length === 0) {
          setError(t('places.nameRequired'));
          return;
        }
        placeId = await createPlace(user.uid, {
          name: placeName,
          emoji: placeEmoji,
          isles: isles
            .filter((isle) => isle.name.trim().length > 0)
            .map((isle) => ({ id: isle.id, name: isle.name.trim(), emoji: '🛒' })),
        });
      }

      if (!placeId) {
        setError(t('lists.choosePlace'));
        return;
      }

      const listId = await createListRemote({
        name,
        placeId,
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
        <div>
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
            className="mt-1.5 h-12 w-full rounded-2xl border border-line bg-surface-2 px-4 text-sm outline-none transition-colors focus:border-accent"
          />
        </div>

        <fieldset>
          <legend className="text-sm font-semibold">{t('lists.placeLabel')}</legend>

          {placesLoading ? <p className="mt-2 text-sm text-muted">{t('status.loading')}</p> : null}

          {!placesLoading && places.length === 0 ? (
            <p className="mt-2 text-sm text-muted">{t('lists.noPlaces')}</p>
          ) : null}

          {!creatingPlace && places.length > 0 ? (
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {places.map((place) => {
                const selected = effectivePlaceId === place.id;
                return (
                  <button
                    key={place.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setSelectedPlaceId(place.id);
                      setCreatingPlace(false);
                    }}
                    className={`flex min-h-14 items-center gap-3 rounded-2xl border px-4 text-left transition-colors ${
                      selected
                        ? 'border-accent bg-accent-soft'
                        : 'border-line bg-surface hover:bg-surface-2'
                    }`}
                  >
                    <span className="text-xl">{place.emoji}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">{place.name}</span>
                      <span className="block truncate text-xs text-muted">
                        {place.isles.length} {t('places.islesTitle').toLowerCase()}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          <button
            type="button"
            onClick={() => setCreatingPlace((current) => !current)}
            className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-semibold transition-colors hover:bg-surface-2"
          >
            <MapPin size={16} aria-hidden />
            {creatingPlace ? t('lists.choosePlace') : t('lists.newPlace')}
          </button>

          {creatingPlace ? (
            <div className="mt-4 rounded-2xl border border-line bg-surface p-4">
              <div className="flex flex-col gap-4 sm:flex-row">
                <div className="flex-1">
                  <label htmlFor="place-name" className="text-sm font-semibold">
                    {t('lists.placeNameLabel')}
                  </label>
                  <input
                    id="place-name"
                    type="text"
                    maxLength={80}
                    placeholder={t('lists.placeNamePlaceholder')}
                    value={placeName}
                    onChange={(event) => setPlaceName(event.target.value)}
                    className="mt-1.5 h-12 w-full rounded-2xl border border-line bg-surface-2 px-4 text-sm outline-none transition-colors focus:border-accent"
                  />
                </div>
                <div>
                  <label htmlFor="place-emoji" className="text-sm font-semibold">
                    {t('places.emojiLabel')}
                  </label>
                  <input
                    id="place-emoji"
                    type="text"
                    maxLength={16}
                    value={placeEmoji}
                    onChange={(event) => setPlaceEmoji(event.target.value)}
                    className="mt-1.5 h-12 w-20 rounded-2xl border border-line bg-surface-2 px-4 text-center text-xl outline-none transition-colors focus:border-accent"
                  />
                </div>
              </div>

              <div className="mt-4">
                <p className="text-sm font-semibold">{t('places.islesTitle')}</p>
                <div className="mt-2 space-y-2">
                  {isles.map((isle) => (
                    <div key={isle.id} className="flex items-center gap-2">
                      <span className="grid size-11 place-items-center rounded-2xl bg-accent-soft text-lg">
                        🛒
                      </span>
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
                        className="h-11 flex-1 rounded-2xl border border-line bg-surface-2 px-4 text-sm outline-none focus:border-accent"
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
              </div>
            </div>
          ) : null}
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
