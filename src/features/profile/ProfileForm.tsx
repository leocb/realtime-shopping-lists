import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { Check, ImagePlus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/ui/Button';
import { errorMessageKey, toAppError, type AppErrorCode } from '../../lib/errors';
import { saveProfile } from './profile-service';
import type { UserProfile } from './types';

type ProfileFormProps = {
  user: User;
  profile: UserProfile | null;
  submitLabel?: string;
  onSaved?: () => void;
};

export function ProfileForm({ user, profile, submitLabel, onSaved }: ProfileFormProps) {
  const { t } = useTranslation();
  const fileInput = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(profile?.displayName || user.displayName || '');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [errorCode, setErrorCode] = useState<AppErrorCode | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const selectFile = (nextFile: File | null) => {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(nextFile ? URL.createObjectURL(nextFile) : null);
    setFile(nextFile);
    if (nextFile) setRemovePhoto(false);
  };

  useEffect(() => {
    if (!saved) return;
    const timeout = window.setTimeout(() => setSaved(false), 2200);
    return () => window.clearTimeout(timeout);
  }, [saved]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorCode(null);
    setSaving(true);
    try {
      await saveProfile(user, profile, { displayName: name, photoFile: file, removePhoto });
      setFile(null);
      setRemovePhoto(false);
      setSaved(true);
      onSaved?.();
    } catch (error) {
      setErrorCode(toAppError(error).code);
    } finally {
      setSaving(false);
    }
  };

  const displayedPhoto = preview ?? (removePhoto ? null : (profile?.photoUrl ?? null));

  return (
    <form onSubmit={(event) => void handleSubmit(event)} noValidate className="space-y-5">
      <div className="flex items-center gap-4">
        <Avatar name={name || user.displayName || ''} photoUrl={displayedPhoto} size="lg" />
        <div className="flex items-center gap-2">
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => selectFile(event.target.files?.[0] ?? null)}
          />
          <Button
            type="button"
            variant="secondary"
            onClick={() => fileInput.current?.click()}
            className="px-4"
          >
            <ImagePlus size={18} aria-hidden />
            {t('auth.changePhoto')}
          </Button>
          {displayedPhoto ? (
            <button
              type="button"
              onClick={() => {
                selectFile(null);
                setRemovePhoto(true);
              }}
              aria-label={t('auth.removePhoto')}
              title={t('auth.removePhoto')}
              className="grid size-11 place-items-center rounded-2xl border border-line bg-surface-2 text-tomato-strong transition-colors hover:bg-surface"
            >
              <Trash2 size={17} aria-hidden />
            </button>
          ) : null}
        </div>
      </div>

      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <label htmlFor="profile-name" className="text-sm font-semibold">
            {t('auth.name')}
          </label>
          <input
            id="profile-name"
            type="text"
            autoComplete="name"
            maxLength={60}
            placeholder={t('auth.namePlaceholder')}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="mt-1.5 h-12 w-full rounded-2xl border border-line bg-surface-2 px-4 text-sm outline-none transition-colors focus:border-accent"
          />
        </div>
        <Button type="submit" loading={saving} className="h-12 shrink-0 px-4">
          {saving ? t('auth.saving') : (submitLabel ?? t('auth.save'))}
        </Button>
      </div>

      {errorCode ? (
        <p
          role="alert"
          className="rounded-2xl bg-tomato/10 px-4 py-3 text-sm font-semibold text-tomato-strong"
        >
          {t(errorMessageKey(errorCode))}
        </p>
      ) : null}

      {saved ? (
        <span className="flex items-center gap-1 text-sm font-semibold text-accent-strong">
          <Check size={16} aria-hidden />
          {t('auth.saved')}
        </span>
      ) : null}
    </form>
  );
}
