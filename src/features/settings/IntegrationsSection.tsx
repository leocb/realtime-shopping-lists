import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyRound, QrCode, ScanBarcode, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/toast/toast-context';
import { useAuth } from '../auth/auth-context';
import {
  removeBarcodeReportKey,
  removeGoUpcKey,
  saveIntegrationKeys,
  saveNfcePricing,
} from './integration-service';

function KeyField({
  id,
  label,
  help,
  value,
  onChange,
  present,
  onRemove,
  removeLabel,
  busy,
}: {
  id: string;
  label: string;
  help: string;
  value: string;
  onChange: (value: string) => void;
  present: boolean;
  onRemove: () => void;
  removeLabel: string;
  busy: boolean;
}) {
  const { t } = useTranslation();

  return (
    <>
      <label htmlFor={id} className="mt-4 flex items-center gap-2 text-sm font-semibold">
        <KeyRound size={14} aria-hidden />
        {label}
      </label>
      <p className="mt-1 text-xs text-muted">{help}</p>
      <input
        id={id}
        type="password"
        autoComplete="off"
        placeholder={t('settings.barcodeKeyPlaceholder')}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1.5 h-12 w-full rounded-2xl border border-line bg-surface px-4 text-sm outline-none focus:border-accent"
      />
      {present ? (
        <div className="mt-2 flex items-center justify-between gap-3 text-xs text-muted">
          <span>{t('settings.keyPresent')}</span>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 px-2 text-tomato-strong"
            onClick={onRemove}
            disabled={busy}
          >
            <Trash2 size={14} aria-hidden />
            {removeLabel}
          </Button>
        </div>
      ) : null}
    </>
  );
}

export function IntegrationsSection() {
  const { t } = useTranslation();
  const { user, profile } = useAuth();
  const toast = useToast();

  const [barcodeKey, setBarcodeKey] = useState('');
  const [goUpcKey, setGoUpcKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [nfcePending, setNfcePending] = useState<boolean | null>(null);
  const [nfceBusy, setNfceBusy] = useState(false);

  if (!user) return null;

  const nfceEnabled = nfcePending ?? profile?.nfcePricingEnabled ?? false;

  const toggleNfce = async (enabled: boolean) => {
    setNfcePending(enabled);
    setNfceBusy(true);
    try {
      await saveNfcePricing(user.uid, enabled);
      toast.show(t('settings.saved'));
    } catch {
      setNfcePending(profile?.nfcePricingEnabled ?? false);
      toast.show(t('settings.saveFailed'));
    } finally {
      setNfceBusy(false);
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      await saveIntegrationKeys(user.uid, {
        ...(barcodeKey ? { barcodeReportKey: barcodeKey } : {}),
        ...(goUpcKey ? { goUpcKey } : {}),
      });
      setBarcodeKey('');
      setGoUpcKey('');
      toast.show(t('settings.saved'));
    } catch {
      toast.show(t('settings.saveFailed'));
    } finally {
      setBusy(false);
    }
  };

  const removeKey = async (provider: 'barcodeReport' | 'goUpc') => {
    setBusy(true);
    try {
      await (provider === 'barcodeReport'
        ? removeBarcodeReportKey(user.uid)
        : removeGoUpcKey(user.uid));
      toast.show(t('settings.keyCleared'));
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

      <KeyField
        id="barcode-key"
        label={t('settings.barcodeKey')}
        help={t('settings.barcodeHelp')}
        value={barcodeKey}
        onChange={setBarcodeKey}
        present={profile?.hasBarcodeReportKey ?? false}
        onRemove={() => void removeKey('barcodeReport')}
        removeLabel={t('settings.clearBarcodeKey')}
        busy={busy}
      />

      <KeyField
        id="go-upc-key"
        label={t('settings.goUpcKey')}
        help={t('settings.goUpcHelp')}
        value={goUpcKey}
        onChange={setGoUpcKey}
        present={profile?.hasGoUpcKey ?? false}
        onRemove={() => void removeKey('goUpc')}
        removeLabel={t('settings.clearGoUpcKey')}
        busy={busy}
      />

      <div className="mt-4 flex justify-end">
        <Button type="button" loading={busy} onClick={() => void save()}>
          {t('settings.saveKey')}
        </Button>
      </div>

      <div className="mt-8 border-t border-line pt-6">
        <h3 className="flex items-center gap-2 text-base font-bold">
          <QrCode size={16} aria-hidden />
          {t('settings.nfceTitle')}
        </h3>
        <label className="mt-3 flex items-center gap-3 text-sm font-semibold">
          <input
            type="checkbox"
            checked={nfceEnabled}
            disabled={nfceBusy}
            onChange={(event) => void toggleNfce(event.target.checked)}
            className="size-4"
          />
          {t('settings.nfceEnable')}
        </label>
      </div>
    </div>
  );
}
