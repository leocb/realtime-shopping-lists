import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Smartphone } from 'lucide-react';
import { Button } from '../../components/ui/Button';

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

export function InstallSection() {
  const { t } = useTranslation();
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (!installEvent) return null;

  const install = async () => {
    await installEvent.prompt();
    await installEvent.userChoice;
    setInstallEvent(null);
  };

  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-sm">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Smartphone size={18} aria-hidden />
        {t('settings.installTitle')}
      </h2>
      <p className="mt-1 text-sm text-muted">{t('settings.installBody')}</p>
      <div className="mt-4 flex justify-end">
        <Button type="button" onClick={() => void install()}>
          <Download size={16} aria-hidden />
          {t('settings.installAction')}
        </Button>
      </div>
    </div>
  );
}
