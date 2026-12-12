import { useState, type FormEvent } from 'react';
import { Check, CircleCheck, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import TopicSelect from '../components/TopicSelect';
import { useConfirm } from '../components/ConfirmDialog';
import {
  Badge,
  Button,
  Card,
  Field,
  IconButton,
  Input,
  Modal,
  QueryView,
  Skeleton,
  Textarea,
  cx,
} from '../components/ui';
import { useCreateBlocker, useDeleteBlocker, useUpdateBlocker } from '../hooks/actions';
import { useBlockers, useModules, useTopics } from '../hooks/queries';
import { formatStamp, plural } from '../lib/format';
import { toast } from '../lib/toast';
import type { Blocker, BlockerStatus } from '../types';

const TABS: Array<{ value: BlockerStatus; label: string }> = [
  { value: 'open', label: 'Open' },
  { value: 'resolved', label: 'Resolved' },
];

/** How long a blocker has been open, or how long it took to resolve. */
function durationLabel(blocker: Blocker) {
  const start = new Date(blocker.createdAt).getTime();
  const resolved = blocker.status === 'resolved' && blocker.resolvedAt ? new Date(blocker.resolvedAt).getTime() : null;
  const hours = Math.max(0, ((resolved ?? Date.now()) - start) / 3_600_000);
  if (hours < 1) return resolved ? 'resolved in under an hour' : 'opened just now';
  if (hours < 24) return resolved ? `resolved in ${Math.round(hours)}h` : `open for ${Math.floor(hours)}h`;
  const days = Math.round(hours / 24);
  return resolved ? `took ${plural(days, 'day')}` : `open for ${plural(days, 'day')}`;
}

export default function Blockers() {
  const [tab, setTab] = useState<BlockerStatus>('open');
  const blockersQuery = useBlockers(tab);
  const { data: all = [] } = useBlockers('all');
  const setStatus = useUpdateBlocker();
  const deleteBlocker = useDeleteBlocker();
  const confirm = useConfirm();
  const [form, setForm] = useState<{ blocker: Blocker | null } | null>(null);
  const [resolving, setResolving] = useState<Blocker | null>(null);

  const openCount = all.filter((blocker) => blocker.status === 'open').length;
  const resolvedCount = all.length - openCount;

  const changeStatus = (blocker: Blocker, status: BlockerStatus) => {
    toast(status === 'resolved' ? 'Blocker resolved' : 'Blocker reopened', status === 'resolved' ? 'success' : 'info');
    setStatus.mutate({ id: blocker.id, patch: { status } });
  };

  // Asks first; the API call only happens after "Delete" in the dialog.
  const confirmDelete = async (blocker: Blocker) => {
    const result = await confirm({
      title: 'Delete blocker?',
      message: `"${blocker.title}" and the solution you wrote for it will be removed. Your topics are not affected.`,
      confirmLabel: 'Delete blocker',
    });
    if (result.confirmed) deleteBlocker.mutate(blocker.id);
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-lg border border-slate-800 bg-slate-900/70 p-1">
          {TABS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              onClick={() => setTab(value)}
              className={cx(
                'flex cursor-pointer items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition',
                tab === value ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-100',
              )}
            >
              {label}
              <span
                className={cx(
                  'rounded-full px-1.5 text-xs font-semibold',
                  value === 'open' ? 'bg-rose-500/15 text-rose-300' : 'bg-emerald-500/15 text-emerald-300',
                )}
              >
                {value === 'open' ? openCount : resolvedCount}
              </span>
            </button>
          ))}
        </div>
        <Button size="sm" onClick={() => setForm({ blocker: null })}>
          <Plus className="size-4" />
          New blocker
        </Button>
      </div>

      <QueryView query={blockersQuery} skeleton={<Skeleton className="h-48" />}>
        {(blockers) =>
          blockers.length === 0 ? (
            <Card>
              <div className="flex flex-col items-center gap-2 py-8 text-center">
                {tab === 'open' ? (
                  <>
                    <CircleCheck className="size-8 text-emerald-400" />
                    <p className="font-medium">Nothing is blocking you</p>
                    <p className="text-sm text-slate-500">
                      When something stalls a topic, add it here so you can pick it back up later.
                    </p>
                  </>
                ) : (
                  <>
                    <Check className="size-8 text-slate-600" />
                    <p className="font-medium">No resolved blockers yet</p>
                    <p className="text-sm text-slate-500">Solved blockers land here with the solution that worked.</p>
                  </>
                )}
              </div>
            </Card>
          ) : (
            <ul className="space-y-3">
              {blockers.map((blocker) => {
                const isOpen = blocker.status === 'open';
                return (
                  <li
                    key={blocker.id}
                    className={cx(
                      'rounded-xl border bg-slate-900/70 p-5 shadow-xl shadow-black/20',
                      isOpen ? 'border-rose-500/30' : 'border-slate-800',
                    )}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold">{blocker.title}</h3>
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <Badge tone={isOpen ? 'rose' : 'emerald'}>{durationLabel(blocker)}</Badge>
                          {blocker.topicTitle && <Badge tone="slate">{blocker.topicTitle}</Badge>}
                          {blocker.moduleTitle && <span>in {blocker.moduleTitle}</span>}
                          <span>raised {formatStamp(blocker.createdAt)}</span>
                        </div>
                        {blocker.description && (
                          <p className="mt-3 whitespace-pre-wrap text-sm text-slate-400">{blocker.description}</p>
                        )}
                        {!isOpen && (
                          <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
                            <p className="text-xs font-semibold tracking-wide text-emerald-300 uppercase">Solution</p>
                            <p className="mt-1 whitespace-pre-wrap text-sm text-emerald-100">
                              {blocker.solution || 'Resolved without a written solution.'}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
                        {isOpen ? (
                          <>
                            <Button size="sm" variant="success" onClick={() => setResolving(blocker)} disabled={setStatus.isPending}>
                              <Check className="size-3.5" />
                              Resolve
                            </Button>
                            <IconButton label="Edit blocker" onClick={() => setForm({ blocker })}>
                              <Pencil className="size-4" />
                            </IconButton>
                          </>
                        ) : (
                          <Button size="sm" variant="secondary" onClick={() => changeStatus(blocker, 'open')} disabled={setStatus.isPending}>
                            <RotateCcw className="size-3.5" />
                            Reopen
                          </Button>
                        )}
                        <IconButton
                          label="Delete blocker"
                          onClick={() => confirmDelete(blocker)}
                          disabled={deleteBlocker.isPending}
                          className="hover:bg-rose-500/10 hover:text-rose-300"
                        >
                          <Trash2 className="size-4" />
                        </IconButton>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        }
      </QueryView>

      {form && <BlockerModal blocker={form.blocker} onClose={() => setForm(null)} />}
      {resolving && <ResolveModal blocker={resolving} onClose={() => setResolving(null)} />}
    </>
  );
}

/** Add or edit a blocker. */
function BlockerModal({ blocker, onClose }: { blocker: Blocker | null; onClose: () => void }) {
  const { data: modules = [] } = useModules();
  const { data: topics = [] } = useTopics();
  const create = useCreateBlocker();
  const update = useUpdateBlocker();
  const [title, setTitle] = useState(blocker?.title ?? '');
  const [description, setDescription] = useState(blocker?.description ?? '');
  const [topicId, setTopicId] = useState(blocker?.topicId ?? '');
  const pending = create.isPending || update.isPending;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    if (blocker) {
      update.mutate(
        { id: blocker.id, patch: { title: cleanTitle, description: description.trim(), topicId } },
        { onSuccess: onClose },
      );
    } else {
      create.mutate({ title: cleanTitle, description: description.trim(), topicId }, { onSuccess: onClose });
    }
  };

  return (
    <Modal open onClose={onClose} title={blocker ? 'Edit blocker' : 'New blocker'}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-400">
          A blocker linked to a topic marks that topic as blocked until it is resolved.
        </p>
        <Field label="What is blocking you?">
          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Docker volume permission denied on WSL"
            required
            autoFocus
          />
        </Field>
        <Field label="Details" hint="The error, what you tried, where you are stuck.">
          <Textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Paste the error message or describe the problem…"
            className="min-h-28"
          />
        </Field>
        <Field label="Related topic" hint="Optional.">
          <TopicSelect value={topicId} onChange={setTopicId} topics={topics} modules={modules} emptyLabel="Not tied to a topic" />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? 'Saving…' : blocker ? 'Save changes' : 'Add blocker'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** Resolving asks for the fix, so solved blockers become a knowledge base. */
function ResolveModal({ blocker, onClose }: { blocker: Blocker; onClose: () => void }) {
  const setStatus = useUpdateBlocker();
  const [solution, setSolution] = useState('');

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus.mutate(
      { id: blocker.id, patch: { status: 'resolved', solution: solution.trim() } },
      {
        onSuccess: () => {
          toast('Blocker resolved', 'success');
          onClose();
        },
      },
    );
  };

  return (
    <Modal open onClose={onClose} title="Resolve blocker">
      <form onSubmit={submit} className="space-y-4">
        <p className="rounded-lg border border-slate-800 bg-slate-950/60 px-4 py-3 text-sm font-medium">{blocker.title}</p>
        <Field label="How did you solve it?" hint="Saved with the blocker, so you can look it up next time.">
          <Textarea
            value={solution}
            onChange={(event) => setSolution(event.target.value)}
            placeholder="The fix, the link that helped, what was actually wrong…"
            className="min-h-28"
            autoFocus
          />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="success" disabled={setStatus.isPending}>
            <Check className="size-4" />
            {setStatus.isPending ? 'Saving…' : 'Mark resolved'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
