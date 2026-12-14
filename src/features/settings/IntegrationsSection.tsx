import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyRound, QrCode, ScanBarcode, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Switch } from '../../components/ui/Switch';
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
  helpUrl,
  value,
  onChange,
  present,
  onRemove,
  onCommit,
  busy,
}: {
  id: string;
  label: string;
  helpUrl: string;
  value: string;
  onChange: (value: string) => void;
  present: boolean;
  onRemove: () => void;
  onCommit: (value: string) => void;
  busy: boolean;
}) {
  const { t } = useTranslation();

  return (
    <>
      <div className="mt-4 flex items-center justify-between gap-3">
        <label htmlFor={id} className="flex items-center gap-2 text-sm font-semibold">
          <KeyRound size={14} aria-hidden />
          {label}
        </label>
        <a
          href={helpUrl}
          target="_blank"
          rel="noreferrer"
          aria-label={t('settings.getKey.aria', { name: label })}
          className="text-xs font-semibold text-accent-strong underline underline-offset-2"
        >
          {t('settings.getKey.label')}
        </a>
      </div>
      {present ? (
        <div className="mt-1.5 flex min-h-12 items-center justify-between gap-3 rounded-2xl border border-line bg-surface-2 px-4">
          <span className="text-sm text-muted">{t('settings.keyPresent')}</span>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 px-2 text-xs text-tomato-strong"
            onClick={onRemove}
            disabled={busy}
            aria-label={t('settings.deleteKey.aria', { name: label })}
          >
            <Trash2 size={14} aria-hidden />
            {t('settings.deleteKey.label')}
          </Button>
        </div>
      ) : (
        <input
          id={id}
          type="password"
          autoComplete="off"
          placeholder={t('settings.barcodeKeyPlaceholder')}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={(event) => onCommit(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
          className="mt-1.5 h-12 w-full rounded-2xl border border-line bg-surface px-4 text-sm outline-none focus:border-accent"
        />
      )}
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

  const saveKey = async (provider: 'barcodeReport' | 'goUpc', value: string) => {
    const key = value.trim();
    if (!key) return;
    setBusy(true);
    try {
      await saveIntegrationKeys(
        user.uid,
        provider === 'barcodeReport' ? { barcodeReportKey: key } : { goUpcKey: key },
      );
      if (provider === 'barcodeReport') setBarcodeKey('');
      else setGoUpcKey('');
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
      <p className="mt-1 text-sm text-muted">{t('settings.integrationsBody')}</p>

      <KeyField
        id="barcode-key"
        label={t('settings.barcodeKey')}
        helpUrl="https://barcodereport.com/register"
        value={barcodeKey}
        onChange={setBarcodeKey}
        present={profile?.hasBarcodeReportKey ?? false}
        onRemove={() => void removeKey('barcodeReport')}
        onCommit={(value) => void saveKey('barcodeReport', value)}
        busy={busy}
      />

      <KeyField
        id="go-upc-key"
        label={t('settings.goUpcKey')}
        helpUrl="https://go-upc.com/account/sign-up"
        value={goUpcKey}
        onChange={setGoUpcKey}
        present={profile?.hasGoUpcKey ?? false}
        onRemove={() => void removeKey('goUpc')}
        onCommit={(value) => void saveKey('goUpc', value)}
        busy={busy}
      />

      <div className="mt-8 border-t border-line pt-6">
        <h3 className="flex items-center gap-2 text-base font-bold">
          <QrCode size={16} aria-hidden />
          {t('settings.nfceTitle')}
        </h3>
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-sm font-semibold">{t('settings.nfceEnable')}</span>
          <Switch
            checked={nfceEnabled}
            disabled={nfceBusy}
            label={t('settings.nfceEnable')}
            onCheckedChange={(checked) => void toggleNfce(checked)}
          />
        </div>
      </div>
    </div>
  );
}
