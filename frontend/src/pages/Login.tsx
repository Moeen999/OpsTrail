import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Clock, ListChecks, Mail } from 'lucide-react';
import { BrandMark, Wordmark } from '../components/BrandMark';
import { Button, Card, Field, Input, cx } from '../components/ui';
import { ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';

const HIGHLIGHTS = [
  {
    icon: ListChecks,
    title: 'A clear roadmap',
    text: 'Linux and networking through Docker, CI/CD, Terraform and Kubernetes, broken into topics you tick off.',
  },
  {
    icon: Clock,
    title: 'Honest tracking',
    text: 'A live study timer, streaks and a log of what you learned — kept separately for every person.',
  },
  {
    icon: Mail,
    title: 'Gentle nudges',
    text: 'A reminder when the day’s goal is slipping, and a summary of each week’s progress.',
  },
];

type Mode = 'signin' | 'signup';

export default function Login() {
  const { status, signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (mode === 'signup' && password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setPending(true);
    try {
      if (mode === 'signin') await signIn(email, password);
      else await signUp(name, email, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setPending(false);
    }
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    setError('');
  };

  // Already signed in? There is nothing to do here.
  if (status === 'authenticated') return <Navigate to="/" replace />;

  return (
    <div className="grid min-h-screen bg-slate-950 lg:grid-cols-[1.1fr_1fr]">
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(60%_100%_at_30%_0%,rgba(34,211,238,0.10),transparent)]"
        aria-hidden
      />

      {/* Pitch */}
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-slate-800 bg-slate-900/40 p-12 lg:flex">
        <div className="flex items-center gap-3">
          <BrandMark />
          <Wordmark className="text-xl" />
        </div>
        <div>
          <h1 className="max-w-md text-4xl leading-tight font-semibold tracking-tight">
            Your DevOps journey, <span className="text-cyan-300">tracked.</span>
          </h1>
          <p className="mt-4 max-w-md text-slate-400">
            Map the road, log the hours, clear the blockers — and watch the streak grow.
          </p>
          <ul className="mt-10 space-y-6">
            {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-cyan-300">
                  <Icon className="size-5" />
                </span>
                <div>
                  <p className="font-medium text-slate-100">{title}</p>
                  <p className="mt-0.5 max-w-sm text-sm leading-6 text-slate-400">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-slate-600">Free for you and your study group. Each account keeps its own roadmap.</p>
      </aside>

      {/* Form */}
      <main className="relative flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <BrandMark />
            <Wordmark className="text-xl" />
          </div>

          {/* Fixed minimum height: the card is centred, so without it the tabs
              would jump up and down whenever the form gains or loses a field. */}
          <Card className="min-h-[508px]">
            <div className="mb-6 grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-slate-950/60 p-1">
              {(['signin', 'signup'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => switchMode(value)}
                  className={cx(
                    'cursor-pointer rounded-md py-2 text-sm font-medium transition',
                    mode === value ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-100',
                  )}
                >
                  {value === 'signin' ? 'Sign in' : 'Create account'}
                </button>
              ))}
            </div>

            <h2 className="text-xl font-semibold">{mode === 'signin' ? 'Welcome back' : 'Start your trail'}</h2>
            <p className="mt-1 text-sm text-slate-400">
              {mode === 'signin' ? 'Pick up where you left off.' : 'You get your own roadmap to learn your own way.'}
            </p>

            <form onSubmit={submit} className="mt-6 space-y-4">
              {mode === 'signup' && (
                <Field label="Name">
                  <Input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Your name"
                    autoComplete="name"
                    maxLength={60}
                    required
                    autoFocus
                  />
                </Field>
              )}
              <Field label="Email">
                <Input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                  autoFocus={mode === 'signin'}
                />
              </Field>
              <Field label="Password" hint={mode === 'signup' ? 'At least 8 characters.' : undefined}>
                <Input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  minLength={mode === 'signup' ? 8 : undefined}
                  required
                />
              </Field>
              <Button type="submit" size="md" className="w-full" disabled={pending}>
                {pending
                  ? mode === 'signin'
                    ? 'Signing in…'
                    : 'Creating your account…'
                  : mode === 'signin'
                    ? 'Sign in'
                    : 'Create account'}
              </Button>
            </form>

            {/* Always occupies one line so the card keeps its height and the
                fields stay under the user's fingers when a message appears. */}
            <p role={error ? 'alert' : undefined} className="mt-3 min-h-5 text-sm text-rose-300">
              {error}
            </p>
          </Card>

          <p className="mt-6 text-center text-xs text-slate-600">
            {mode === 'signin' ? 'New here? ' : 'Already have an account? '}
            <button
              type="button"
              onClick={() => switchMode(mode === 'signin' ? 'signup' : 'signin')}
              className="cursor-pointer text-cyan-300/90 hover:text-cyan-200"
            >
              {mode === 'signin' ? 'Create an account' : 'Sign in'}
            </button>
          </p>
        </div>
      </main>
    </div>
  );
}
