import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Copy, LogOut, Trash2, UserPlus, Users } from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { FullPageLoader } from '../../components/FullPageLoader';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/toast/toast-context';
import { useAuth } from '../auth/auth-context';
import { fetchListCard } from '../lists/list-service';
import type { ListCard, Membership } from '../lists/types';
import {
  createInviteRemote,
  getActiveInviteRemote,
  leaveListRemote,
  removeMemberRemote,
  revokeInviteRemote,
  subscribeMembers,
} from './member-service';
import type { Invite } from './member-service';

export function MembersPage() {
  const { t, i18n } = useTranslation();
  const { listId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [card, setCard] = useState<ListCard | null>(null);
  const [members, setMembers] = useState<Membership[]>([]);
  const [invite, setInvite] = useState<Invite | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<Membership | null>(null);
  const [leaveOpen, setLeaveOpen] = useState(false);

  useEffect(() => {
    if (!user || !listId) return;
    let cancelled = false;

    void fetchListCard(user.uid, listId)
      .then((nextCard) => {
        if (cancelled) return;
        setCard(nextCard);
        setLoading(false);
        if (nextCard?.membership.role === 'owner') {
          void getActiveInviteRemote(listId)
            .then((nextInvite) => {
              if (!cancelled) setInvite(nextInvite);
            })
            .catch(() => undefined);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user, listId]);

  useEffect(() => {
    if (!listId) return;
    return subscribeMembers(listId, setMembers);
  }, [listId]);

  if (!user) return null;

  if (!card) {
    if (loading) return <FullPageLoader />;
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-5 py-16 text-center">
        <p className="text-xl font-bold">{t('lists.notFoundTitle')}</p>
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-2xl btn-primary px-5 text-sm font-semibold text-on-accent"
        >
          <ArrowLeft size={16} aria-hidden />
          {t('lists.backHome')}
        </Link>
      </section>
    );
  }

  const isOwner = card.membership.role === 'owner';
  const sortedMembers = [...members].sort((left, right) => {
    if (left.role !== right.role) return left.role === 'owner' ? -1 : 1;
    return left.displayName.localeCompare(right.displayName);
  });

  const createLink = async () => {
    if (!listId) return;
    setBusy(true);
    try {
      setInvite(await createInviteRemote(listId));
    } catch {
      toast.show(t('members.linkFailed'));
    } finally {
      setBusy(false);
    }
  };

  const revoke = async () => {
    if (!listId) return;
    setBusy(true);
    try {
      await revokeInviteRemote(listId);
      setInvite(null);
      toast.show(t('members.revoked'));
    } catch {
      toast.show(t('members.linkFailed'));
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!invite) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/join/${invite.token}`);
      toast.show(t('members.copied'));
    } catch {
      toast.show(t('members.linkFailed'));
    }
  };

  const remove = async () => {
    if (!listId || !removeTarget) return;
    setBusy(true);
    try {
      await removeMemberRemote(listId, removeTarget.uid);
      toast.show(t('members.removed'));
      setRemoveTarget(null);
    } catch {
      toast.show(t('members.removeFailed'));
    } finally {
      setBusy(false);
    }
  };

  const leave = async () => {
    if (!listId) return;
    setBusy(true);
    try {
      await leaveListRemote(listId);
      toast.show(t('members.left'));
      navigate('/');
    } catch {
      toast.show(t('members.leaveFailed'));
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto w-full max-w-2xl py-8">
      <Link
        to={`/lists/${card.list.id}`}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted hover:text-ink"
      >
        <ArrowLeft size={16} aria-hidden />
        {card.list.name}
      </Link>

      <h1 className="mt-3 flex items-center gap-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
        <Users size={22} aria-hidden />
        {t('members.title')}
      </h1>

      {isOwner ? (
        <div className="mt-5 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-sm">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <UserPlus size={18} aria-hidden />
            {t('members.inviteTitle')}
          </h2>
          <p className="mt-1 text-sm text-muted">{t('members.inviteBody')}</p>

          {invite ? (
            <>
              <div className="mt-4 flex gap-2">
                <input
                  readOnly
                  value={`${window.location.origin}/join/${invite.token}`}
                  aria-label={t('members.inviteTitle')}
                  className="h-12 min-w-0 flex-1 rounded-2xl border border-line bg-surface-2 px-3 text-xs outline-none"
                />
                <Button type="button" variant="secondary" onClick={() => void copy()}>
                  <Copy size={16} aria-hidden />
                  {t('members.copyLink')}
                </Button>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
                <span>
                  {t('members.expires', {
                    date: new Intl.DateTimeFormat(i18n.language, {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    }).format(new Date(invite.expiresAt)),
                  })}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-9 px-2 text-tomato-strong"
                  onClick={() => void revoke()}
                  disabled={busy}
                >
                  {t('members.revoke')}
                </Button>
              </div>
            </>
          ) : (
            <div className="mt-4 flex justify-end">
              <Button type="button" loading={busy} onClick={() => void createLink()}>
                <UserPlus size={16} aria-hidden />
                {t('members.createLink')}
              </Button>
            </div>
          )}
        </div>
      ) : null}

      <div className="mt-5 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-sm">
        {sortedMembers.map((member) => {
          const displayName = member.displayName || t('members.unknown');
          const removable = isOwner && member.uid !== user.uid;
          return (
            <div
              key={member.uid}
              className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0"
            >
              <Avatar name={displayName} photoUrl={member.photoUrl} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{displayName}</p>
                <p className="text-xs text-muted">
                  {member.role === 'owner' ? t('members.owner') : t('members.member')}
                </p>
              </div>
              {removable ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="px-2 text-tomato-strong"
                  onClick={() => setRemoveTarget(member)}
                >
                  <Trash2 size={16} aria-hidden />
                  {t('members.remove')}
                </Button>
              ) : null}
              {member.uid === user.uid ? (
                <Check size={16} className="text-accent" aria-label={t('members.owner')} />
              ) : null}
            </div>
          );
        })}
      </div>

      {!isOwner ? (
        <Button
          type="button"
          variant="secondary"
          className="mt-5"
          onClick={() => setLeaveOpen(true)}
        >
          <LogOut size={16} aria-hidden />
          {t('members.leave')}
        </Button>
      ) : null}

      {removeTarget ? (
        <ConfirmDialog
          title={t('members.removeTitle', {
            name: removeTarget.displayName || t('members.unknown'),
          })}
          body={t('members.removeBody')}
          confirmLabel={t('members.removeConfirm')}
          danger
          loading={busy}
          onConfirm={() => void remove()}
          onClose={() => setRemoveTarget(null)}
        />
      ) : null}

      {leaveOpen ? (
        <ConfirmDialog
          title={t('members.leaveTitle')}
          body={t('members.leaveBody')}
          confirmLabel={t('members.leaveConfirm')}
          danger
          loading={busy}
          onConfirm={() => void leave()}
          onClose={() => setLeaveOpen(false)}
        />
      ) : null}
    </section>
  );
}
