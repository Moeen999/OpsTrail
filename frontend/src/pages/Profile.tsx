import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, KeyRound, LogOut, Trash2, User } from 'lucide-react';
import { useConfirm } from '../components/ConfirmDialog';
import { Button, Card, Field, Input } from '../components/ui';
import { useChangePassword, useDeleteAccount, useUpdateProfile } from '../hooks/actions';
import { deviceTimeZone, useAuth } from '../lib/auth';
import { dateKeyOf, formatDateKey } from '../lib/format';
import { toast } from '../lib/toast';
import type { User as Account } from '../types';

export default function Profile() {
  const { user } = useAuth();
  // The form is keyed by account, so switching accounts starts it fresh.
  if (!user) return null;
  return <ProfileForm key={user.id} user={user} />;
}

function ProfileForm({ user }: { user: Account }) {
  const { updateUser, signOut } = useAuth();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const updateProfile = useUpdateProfile();
  const changePassword = useChangePassword();
  const deleteAccount = useDeleteAccount();

  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [currentPassword, setCurrentPassword] = useState('');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirmation, setConfirmation] = useState('');

  const deviceZone = deviceTimeZone();
  const emailChanged = email.trim().toLowerCase() !== user.email;

  const saveProfile = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    updateProfile.mutate(
      { name: name.trim(), email: email.trim(), ...(emailChanged && currentPassword ? { currentPassword } : {}) },
      {
        onSuccess: (updated) => {
          setCurrentPassword('');
          updateUser(updated);
        },
      },
    );
  };

  const useDeviceZone = () => {
    if (!deviceZone) return;
    updateProfile.mutate({ name: user.name, email: user.email, timezone: deviceZone }, { onSuccess: updateUser });
  };

  const savePassword = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (next !== confirmation) {
      toast('The new passwords do not match.', 'error');
      return;
    }
    changePassword.mutate(
      { currentPassword: current, newPassword: next },
      {
        onSuccess: () => {
          setCurrent('');
          setNext('');
          setConfirmation('');
        },
      },
    );
  };

  const onDeleteAccount = async () => {
    const result = await confirm({
      title: 'Delete your account?',
      message:
        'This permanently deletes your account together with your roadmap, topics, notes, blockers and every logged session. It cannot be undone.',
      confirmLabel: 'Delete my account',
      requireText: 'DELETE',
      password: true,
    });
    if (!result.confirmed) return;
    deleteAccount.mutate(
      { password: result.password },
      {
        onSuccess: () => {
          toast('Your account has been deleted.', 'info');
          signOut();
          navigate('/login', { replace: true });
        },
      },
    );
  };

  const savingProfile = updateProfile.isPending;

  return (
    <div className="max-w-3xl space-y-6">
      <Card contentClassName="flex items-center gap-4 p-5">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-cyan-500/15 text-xl font-semibold text-cyan-200">
          {user.name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase() ?? '')
            .join('') || '?'}
        </span>
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold">{user.name}</p>
          <p className="truncate text-sm text-slate-500">{user.email}</p>
          <p className="mt-0.5 text-xs text-slate-600">On the trail since {formatDateKey(dateKeyOf(user.createdAt), { month: 'long', day: 'numeric', year: 'numeric' })}</p>
        </div>
      </Card>

      <Card title={<span className="flex items-center gap-2"><User className="size-4 text-cyan-300" />Profile</span>}>
        <form onSubmit={saveProfile} className="grid gap-4 sm:grid-cols-2">
          <Field label="Name">
            <Input value={name} onChange={(event) => setName(event.target.value)} maxLength={60} required autoComplete="name" />
          </Field>
          <Field label="Email">
            <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={120} required autoComplete="email" />
          </Field>
          <Field
            label="Current password"
            hint="Only needed if you change your email."
            className="sm:col-span-2"
          >
            <Input
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              autoComplete="current-password"
              placeholder="••••••••"
            />
          </Field>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={savingProfile}>
              {savingProfile ? 'Saving…' : 'Save profile'}
            </Button>
          </div>
        </form>
      </Card>

      <Card title={<span className="flex items-center gap-2"><CalendarClock className="size-4 text-cyan-300" />Time zone</span>}>
        <p className="text-sm text-slate-400">
          “Today”, your streak and your reminder times follow this time zone. Your account is set to{' '}
          <span className="font-mono text-slate-200">{user.timezone}</span>.
        </p>
        {deviceZone && deviceZone !== user.timezone && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/40 p-3">
            <p className="text-sm text-slate-300">
              This device is in <span className="font-mono">{deviceZone}</span>.
            </p>
            <Button size="sm" variant="secondary" onClick={useDeviceZone} disabled={savingProfile}>
              Use this time zone
            </Button>
          </div>
        )}
      </Card>

      <Card title={<span className="flex items-center gap-2"><KeyRound className="size-4 text-cyan-300" />Password</span>}>
        <form onSubmit={savePassword} className="grid gap-4 sm:grid-cols-3">
          <Field label="Current password">
            <Input type="password" value={current} onChange={(event) => setCurrent(event.target.value)} autoComplete="current-password" required />
          </Field>
          <Field label="New password" hint="At least 8 characters.">
            <Input type="password" value={next} onChange={(event) => setNext(event.target.value)} autoComplete="new-password" minLength={8} required />
          </Field>
          <Field label="Confirm new password">
            <Input type="password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="new-password" minLength={8} required />
          </Field>
          <div className="sm:col-span-3">
            <Button type="submit" disabled={changePassword.isPending}>
              {changePassword.isPending ? 'Updating…' : 'Update password'}
            </Button>
          </div>
        </form>
      </Card>

      <Card title={<span className="flex items-center gap-2"><LogOut className="size-4 text-slate-400" />Session</span>}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-400">Signing out forgets this session on this device.</p>
          <Button variant="secondary" size="sm" onClick={signOut}>
            <LogOut className="size-3.5" />
            Sign out
          </Button>
        </div>
      </Card>

      <Card
        title={<span className="flex items-center gap-2 text-rose-300"><Trash2 className="size-4" />Danger zone</span>}
        className="border-rose-500/30"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-slate-200">Delete this account</p>
            <p className="mt-0.5 max-w-md text-sm text-slate-400">
              Removes everything you have tracked here. There is no undo — export anything you want to keep first.
            </p>
          </div>
          <Button variant="danger" size="sm" onClick={onDeleteAccount} disabled={deleteAccount.isPending}>
            <Trash2 className="size-3.5" />
            Delete account
          </Button>
        </div>
      </Card>
    </div>
  );
}
