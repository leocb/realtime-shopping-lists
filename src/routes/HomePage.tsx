import { useTranslation } from 'react-i18next';

export function HomePage() {
  const { t } = useTranslation();

  return (
    <section className="flex flex-1 flex-col items-center justify-center py-16 text-center">
      <img
        src="/logo.svg"
        alt=""
        width={112}
        height={112}
        className="rounded-[2rem] shadow-lg shadow-accent/20"
      />
      <h1 className="mt-8 text-4xl font-extrabold tracking-tight sm:text-5xl">{t('app.name')}</h1>
      <p className="mt-4 max-w-sm text-base text-muted">{t('app.tagline')}</p>
    </section>
  );
}
