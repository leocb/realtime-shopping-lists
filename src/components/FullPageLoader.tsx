import { LoaderCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function FullPageLoader() {
  const { t } = useTranslation();

  return (
    <div className="flex flex-1 items-center justify-center py-24">
      <LoaderCircle
        size={32}
        className="animate-spin text-accent"
        aria-label={t('status.loading')}
      />
    </div>
  );
}
