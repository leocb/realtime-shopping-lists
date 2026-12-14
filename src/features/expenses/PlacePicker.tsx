import { useTranslation } from 'react-i18next';
import { Select } from '../../components/ui/Select';
import type { Place } from '../places/types';
import type { ReportPlace } from './report-payload';

type PlacePickerProps = {
  places: Place[];
  locked: ReportPlace | null;
  selectedPlaceId: string | null;
  newName: string;
  allowExistingCnpj: boolean;
  onSelect: (placeId: string | null) => void;
  onName: (name: string) => void;
};

export function PlacePicker({
  places,
  locked,
  selectedPlaceId,
  newName,
  allowExistingCnpj,
  onSelect,
  onName,
}: PlacePickerProps) {
  const { t } = useTranslation();

  if (locked) {
    return (
      <div className="rounded-2xl border border-line bg-surface-2 px-3 py-2">
        <p className="text-[0.65rem] font-bold uppercase tracking-wide text-muted">
          {t('expenses.place')}
        </p>
        <p className="mt-0.5 text-sm font-bold">{locked.name}</p>
      </div>
    );
  }

  const available = places.filter(
    (place) => place.archivedAt === null && (allowExistingCnpj || place.cnpj === null),
  );

  return (
    <div className="rounded-2xl border border-line bg-surface-2 px-3 py-2">
      <p className="text-[0.65rem] font-bold uppercase tracking-wide text-muted">
        {t('expenses.place')}
      </p>
      <Select
        className="mt-1"
        value={selectedPlaceId ?? ''}
        ariaLabel={t('expenses.place')}
        menuPlacement="above"
        onChange={(value) => onSelect(value || null)}
        options={[
          { value: '', label: t('expenses.newPlace') },
          ...available.map((place) => ({
            value: place.id,
            label: place.name,
          })),
        ]}
      />
      {!selectedPlaceId ? (
        <input
          type="text"
          maxLength={80}
          value={newName}
          onChange={(event) => onName(event.target.value)}
          placeholder={t('expenses.newPlaceName')}
          aria-label={t('expenses.newPlaceName')}
          className="mt-1 h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm outline-none focus:border-accent"
        />
      ) : null}
    </div>
  );
}
