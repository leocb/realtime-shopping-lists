import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-6 py-16 text-center">
      <p className="text-2xl font-bold">{t('notFound.title')}</p>
      <Link
        to="/"
        className="rounded-2xl btn-primary px-5 py-3 text-sm font-semibold text-on-accent transition-transform active:scale-95"
      >
        {t('notFound.action')}
      </Link>
    </section>
  );
}
