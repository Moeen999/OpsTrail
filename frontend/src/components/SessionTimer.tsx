import { useEffect, useState, type FormEvent } from 'react';
import { Play, Square } from 'lucide-react';
import { useModules, useSessions, useStats, useTopics } from '../hooks/queries';
import { useStartSession, useStopSession } from '../hooks/actions';
import { serverNow } from '../lib/clock';
import { formatClock } from '../lib/format';
import TopicSelect from './TopicSelect';
import { Button, Field, Modal, Textarea } from './ui';

/**
 * The live study timer in the top bar. The session itself lives on the server,
 * so it keeps running through refreshes, closed tabs and restarts — every open
 * tab shows the same ticking clock.
 */
export default function SessionTimer() {
  const { data: sessions, isPending } = useSessions();
  const active = sessions?.active ?? null;
  const [startOpen, setStartOpen] = useState(false);
  const [stopOpen, setStopOpen] = useState(false);
  const [now, setNow] = useState(() => serverNow());

  // While a session runs, "now" ticks locally every second.
  const activeId = sessions?.active?.id ?? null;
  useEffect(() => {
    // A session started or stopped elsewhere must never leave a stale dialog behind.
    if (activeId) setStartOpen(false);
    else setStopOpen(false);
    if (!activeId) return;
    const timer = window.setInterval(() => setNow(serverNow()), 1000);
    return () => window.clearInterval(timer);
  }, [activeId]);

  const elapsedSeconds = active ? Math.max(0, Math.floor((now - Date.parse(active.startedAt)) / 1000)) : 0;

  if (isPending) return <div className="h-8 w-36 animate-pulse rounded-lg bg-slate-800" />;

  if (active) {
    return (
      <div className="flex items-center gap-2">
        <div
          className="flex h-8 items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 font-mono text-sm text-emerald-300"
          title={active.topicTitle ? `Studying: ${active.topicTitle}` : 'Session in progress'}
        >
          <span className="size-2 animate-pulse rounded-full bg-emerald-400" />
          {formatClock(elapsedSeconds)}
        </div>
        <Button size="sm" variant="danger" onClick={() => setStopOpen(true)}>
          <Square className="size-3.5" />
          <span className="hidden sm:inline">Stop</span>
        </Button>
        <StopSessionModal
          open={stopOpen}
          onClose={() => setStopOpen(false)}
          sessionId={active.id}
          topicTitle={active.topicTitle}
          elapsedSeconds={elapsedSeconds}
        />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Button size="sm" onClick={() => setStartOpen(true)}>
        <Play className="size-3.5" />
        <span className="hidden sm:inline">Start session</span>
        <span className="sm:hidden">Start</span>
      </Button>
      <StartSessionModal open={startOpen} onClose={() => setStartOpen(false)} />
    </div>
  );
}

function StartSessionModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data: modules = [] } = useModules();
  const { data: topics = [] } = useTopics();
  const { data: stats } = useStats();
  const start = useStartSession();
  const [topicId, setTopicId] = useState('');
  const suggested = stats?.upNext[0]?.id ?? '';

  // Pre-select the next topic whenever the dialog opens
  useEffect(() => {
    if (open) setTopicId(suggested);
  }, [open, suggested]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    start.mutate({ topicId, note: '' }, { onSuccess: onClose });
  };

  return (
    <Modal open={open} onClose={onClose} title="Start a study session">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-400">The timer starts now and keeps running even if you close this tab.</p>
        <Field label="What are you working on?" hint="Optional — pick a topic so the time is credited to it.">
          <TopicSelect value={topicId} onChange={setTopicId} topics={topics} modules={modules} className="w-full" />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={start.isPending}>
            <Play className="size-4" />
            {start.isPending ? 'Starting…' : 'Start timer'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function StopSessionModal({
  open,
  onClose,
  sessionId,
  topicTitle,
  elapsedSeconds,
}: {
  open: boolean;
  onClose: () => void;
  sessionId: string;
  topicTitle: string | null;
  elapsedSeconds: number;
}) {
  const stop = useStopSession();
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open) setNote('');
  }, [open]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = note.trim();
    stop.mutate({ id: sessionId, note: trimmed ? trimmed : undefined }, { onSuccess: onClose });
  };

  return (
    <Modal open={open} onClose={onClose} title="Finish session">
      <form onSubmit={submit} className="space-y-4">
        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4 text-center">
          <p className="font-mono text-3xl text-emerald-300">{formatClock(elapsedSeconds)}</p>
          <p className="mt-1 text-xs text-slate-500">{topicTitle ?? 'No topic selected'}</p>
        </div>
        <Field label="What did you learn?" hint="Optional — saved with this session in your activity log.">
          <Textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="e.g. practised systemd units, got nginx running as a service"
            autoFocus
          />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Keep going
          </Button>
          <Button type="submit" disabled={stop.isPending}>
            <Square className="size-4" />
            {stop.isPending ? 'Saving…' : 'Save session'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
