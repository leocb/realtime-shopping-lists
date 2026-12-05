import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, DoorOpen, Users } from 'lucide-react';
import { FullPageLoader } from '../../components/FullPageLoader';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/toast/toast-context';
import { useAuth } from '../auth/auth-context';
import { describeInviteRemote, joinListRemote } from '../members/member-service';
import type { InvitePreview } from '../members/member-service';

type Status = 'loading' | 'ready' | 'invalid';

export function JoinPage() {
  const { t } = useTranslation();
  const { token } = useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [status, setStatus] = useState<Status>('loading');
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    if (!token) return;
    describeInviteRemote(token)
      .then((nextPreview) => {
        setPreview(nextPreview);
        setStatus('ready');
      })
      .catch(() => setStatus('invalid'));
  }, [token]);

  if (loading || status === 'loading') return <FullPageLoader />;

  if (status === 'invalid' || !preview) {
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
        <DoorOpen size={40} className="text-tomato-strong" aria-hidden />
        <h1 className="text-2xl font-extrabold tracking-tight">{t('join.invalidTitle')}</h1>
        <p className="max-w-sm text-sm text-muted">{t('join.invalidBody')}</p>
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-2xl btn-primary px-5 text-sm font-semibold text-on-accent"
        >
          <ArrowLeft size={16} aria-hidden />
          {t('join.back')}
        </Link>
      </section>
    );
  }

  if (preview.expired) {
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
        <DoorOpen size={40} className="text-tomato-strong" aria-hidden />
        <h1 className="text-2xl font-extrabold tracking-tight">{t('join.expiredTitle')}</h1>
        <p className="max-w-sm text-sm text-muted">{t('join.expiredBody')}</p>
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-2xl btn-primary px-5 text-sm font-semibold text-on-accent"
        >
          <ArrowLeft size={16} aria-hidden />
          {t('join.back')}
        </Link>
      </section>
    );
  }

  const join = async () => {
    if (!token) return;
    setJoining(true);
    try {
      const listId = await joinListRemote(token);
      toast.show(t('join.joined'));
      navigate(`/lists/${listId}`);
    } catch {
      toast.show(t('join.failed'));
      setJoining(false);
    }
  };

  return (
    <section className="mx-auto w-full max-w-md py-12">
      <div className="rounded-[1.5rem] border border-line bg-surface p-6 text-center shadow-xl shadow-black/5">
        <span
          className="mx-auto grid size-20 place-items-center rounded-3xl bg-accent-soft text-4xl"
          aria-hidden
        >
          {preview.placeEmoji || '🛒'}
        </span>
        <h1 className="mt-5 text-2xl font-extrabold tracking-tight">{preview.listName}</h1>
        <p className="mt-2 text-sm text-muted">
          {t('join.invited', { owner: preview.ownerName, list: preview.listName })}
        </p>
        <p className="mt-1 text-sm text-muted">{t('join.atPlace', { place: preview.placeName })}</p>
        <p className="mt-4 flex items-center justify-center gap-2 text-sm font-semibold text-muted">
          <Users size={16} aria-hidden />
          {t('join.memberCount', { count: preview.memberCount ?? 1 })}
        </p>

        <div className="mt-6 flex flex-col gap-2">
          {user ? (
            <Button type="button" loading={joining} onClick={() => void join()}>
              {joining ? t('join.joining') : t('join.action')}
            </Button>
          ) : (
            <Link
              to={`/welcome?redirect=${encodeURIComponent(`/join/${token}`)}`}
              className="inline-flex min-h-12 items-center justify-center rounded-2xl btn-primary px-5 text-sm font-semibold text-on-accent"
            >
              {t('join.signIn')}
            </Link>
          )}
          <Link
            to="/"
            className="text-sm font-semibold text-muted underline-offset-4 hover:underline"
          >
            {t('join.back')}
          </Link>
        </div>
      </div>
    </section>
  );
}
