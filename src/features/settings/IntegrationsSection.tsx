import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CloudCog, KeyRound, ScanBarcode, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/toast/toast-context';
import { useAuth } from '../auth/auth-context';
import {
  removeBarcodeKey,
  removeOpenRouterKey,
  saveBarcodeSettings,
  saveOpenRouterKey,
  type BarcodeProvider,
} from './integration-service';

export function IntegrationsSection() {
  const { t } = useTranslation();
  const { user, profile } = useAuth();
  const toast = useToast();

  const [provider, setProvider] = useState<BarcodeProvider>(
    profile?.barcodeProvider === 'barcodereport' ? 'barcodereport' : 'openfoodfacts',
  );
  const [apiKey, setApiKey] = useState('');
  const [openRouterKey, setOpenRouterKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);

  if (!user) return null;

  const save = async () => {
    setBusy(true);
    try {
      await saveBarcodeSettings(user.uid, provider, apiKey || undefined);
      setApiKey('');
      toast.show(t('settings.saved'));
    } catch {
      toast.show(t('settings.saveFailed'));
    } finally {
      setBusy(false);
    }
  };

  const saveAi = async () => {
    setAiBusy(true);
    try {
      await saveOpenRouterKey(user.uid, openRouterKey);
      setOpenRouterKey('');
      toast.show(t('settings.saved'));
    } catch {
      toast.show(t('settings.saveFailed'));
    } finally {
      setAiBusy(false);
    }
  };

  const removeAi = async () => {
    setAiBusy(true);
    try {
      await removeOpenRouterKey(user.uid);
      toast.show(t('settings.aiKeyCleared'));
    } catch {
      toast.show(t('settings.saveFailed'));
    } finally {
      setAiBusy(false);
    }
  };

  const removeKey = async () => {
    setBusy(true);
    try {
      await removeBarcodeKey(user.uid);
      toast.show(t('settings.barcodeKeyCleared'));
    } catch {
      toast.show(t('settings.saveFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-sm">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <ScanBarcode size={18} aria-hidden />
        {t('settings.integrationsTitle')}
      </h2>

      <label htmlFor="barcode-provider" className="mt-4 block text-sm font-semibold">
        {t('settings.barcodeProvider')}
      </label>
      <select
        id="barcode-provider"
        value={provider}
        onChange={(event) => setProvider(event.target.value as BarcodeProvider)}
        className="mt-1.5 h-12 w-full rounded-2xl border border-line bg-surface-2 px-3 text-sm font-semibold outline-none focus:border-accent"
      >
        <option value="openfoodfacts">{t('settings.providerOpenFoodFacts')}</option>
        <option value="barcodereport">{t('settings.providerBarcodeReport')}</option>
      </select>
      <p className="mt-1 text-xs text-muted">
        {provider === 'openfoodfacts'
          ? t('settings.providerOpenFoodFactsHelp')
          : t('settings.providerBarcodeReportHelp')}
      </p>

      {provider === 'barcodereport' ? (
        <div className="mt-4">
          <label htmlFor="barcode-key" className="flex items-center gap-2 text-sm font-semibold">
            <KeyRound size={14} aria-hidden />
            {t('settings.barcodeKey')}
          </label>
          <input
            id="barcode-key"
            type="password"
            autoComplete="off"
            placeholder={t('settings.barcodeKeyPlaceholder')}
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            className="mt-1.5 h-12 w-full rounded-2xl border border-line bg-surface-2 px-4 text-sm outline-none focus:border-accent"
          />
          {profile?.hasBarcodeReportKey ? (
            <div className="mt-2 flex items-center justify-between gap-3 text-xs text-muted">
              <span>{t('settings.keyPresent')}</span>
              <Button
                type="button"
                variant="ghost"
                className="min-h-9 px-2 text-tomato-strong"
                onClick={() => void removeKey()}
                disabled={busy}
              >
                <Trash2 size={14} aria-hidden />
                {t('settings.clearKey')}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="mt-4 flex justify-end">
        <Button type="button" loading={busy} onClick={() => void save()}>
          {t('settings.saveKey')}
        </Button>
      </div>

      <div className="mt-8 border-t border-line pt-6">
        <h3 className="flex items-center gap-2 text-base font-bold">
          <CloudCog size={16} aria-hidden />
          {t('settings.aiTitle')}
        </h3>
        <p className="mt-1 text-sm text-muted">{t('settings.aiBody')}</p>

        <label htmlFor="openrouter-key" className="mt-4 block text-sm font-semibold">
          {t('settings.aiKey')}
        </label>
        <input
          id="openrouter-key"
          type="password"
          autoComplete="off"
          placeholder={t('settings.aiKeyPlaceholder')}
          value={openRouterKey}
          onChange={(event) => setOpenRouterKey(event.target.value)}
          className="mt-1.5 h-12 w-full rounded-2xl border border-line bg-surface-2 px-4 text-sm outline-none focus:border-accent"
        />
        {profile?.hasOpenRouterKey ? (
          <div className="mt-2 flex items-center justify-between gap-3 text-xs text-muted">
            <span>{t('settings.keyPresent')}</span>
            <Button
              type="button"
              variant="ghost"
              className="min-h-9 px-2 text-tomato-strong"
              onClick={() => void removeAi()}
              disabled={aiBusy}
            >
              <Trash2 size={14} aria-hidden />
              {t('settings.clearKey')}
            </Button>
          </div>
        ) : null}

        <div className="mt-4 flex justify-end">
          <Button
            type="button"
            loading={aiBusy}
            disabled={openRouterKey.trim().length === 0}
            onClick={() => void saveAi()}
          >
            {t('settings.saveAiKey')}
          </Button>
        </div>
      </div>
    </div>
  );
}
