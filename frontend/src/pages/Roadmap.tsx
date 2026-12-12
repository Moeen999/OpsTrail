import { useMemo, useState, type FormEvent } from 'react';
import { CalendarDays, ChevronDown, NotebookPen, Pencil, Plus, Trash2 } from 'lucide-react';
import StatusDot from '../components/StatusDot';
import { useConfirm } from '../components/ConfirmDialog';
import {
  Badge,
  Button,
  Card,
  ErrorPanel,
  Field,
  IconButton,
  Input,
  Modal,
  Progress,
  Select,
  Skeleton,
  Textarea,
  cx,
  optionClass,
} from '../components/ui';
import {
  useApplyPlan,
  useCreateModule,
  useCreateTopic,
  useDeleteModule,
  useDeleteTopic,
  useSaveTopicNotes,
  useSetTopicStatus,
  useUpdateModule,
  useUpdateTopic,
} from '../hooks/actions';
import { useModules, useStats, useTopics } from '../hooks/queries';
import { daysBetween, formatMinutes, rangeLabel, todayKey } from '../lib/format';
import { MODULE_STATE, NEXT_STATUS, TOPIC_STATUS, toneOf } from '../lib/status';
import type { Module, Topic, TopicStatus } from '../types';

/** "Week 3–4" for a module, counted from the journey's start date. */
function weekLabel(module: Module, planStart: string | null) {
  if (!planStart || !module.plannedStart) return 'Not scheduled';
  const first = Math.floor(daysBetween(planStart, module.plannedStart) / 7) + 1;
  const last = first + module.plannedWeeks - 1;
  return first === last ? `Week ${first}` : `Weeks ${first}–${last}`;
}

export default function Roadmap() {
  const modulesQuery = useModules();
  const topicsQuery = useTopics();
  const { data: stats } = useStats();
  const setStatus = useSetTopicStatus();
  const deleteTopic = useDeleteTopic();
  const deleteModule = useDeleteModule();
  const confirm = useConfirm();

  // null = the user has not expanded/collapsed anything yet (current module opens)
  const [expanded, setExpanded] = useState<Set<string> | null>(null);
  const [notesFor, setNotesFor] = useState<string | null>(null);
  const [topicForm, setTopicForm] = useState<{ moduleId: string; topic: Topic | null } | null>(null);
  const [moduleForm, setModuleForm] = useState<{ module: Module | null } | null>(null);
  const [planOpen, setPlanOpen] = useState(false);

  const topicsByModule = useMemo(() => {
    const groups = new Map<string, Topic[]>();
    for (const topic of topicsQuery.data ?? []) {
      const list = groups.get(topic.moduleId) ?? [];
      list.push(topic);
      groups.set(topic.moduleId, list);
    }
    return groups;
  }, [topicsQuery.data]);

  if (modulesQuery.isPending || topicsQuery.isPending) {
    return (
      <>
        <Skeleton className="h-24" />
        <Skeleton className="h-40" />
        <Skeleton className="h-64" />
      </>
    );
  }
  if (modulesQuery.error || topicsQuery.error) {
    return <ErrorPanel message={modulesQuery.error?.message ?? topicsQuery.error?.message} />;
  }

  const modules = modulesQuery.data ?? [];
  const schedule = stats?.schedule;
  const planStart = schedule?.startDate ?? null;
  const planEnd = schedule?.endDate ?? null;

  const fallbackModule =
    schedule?.currentModuleId ?? modules.find((module) => module.done < module.total)?.id ?? modules[0]?.id ?? '';
  const openSet = expanded ?? new Set(fallbackModule ? [fallbackModule] : []);
  const toggle = (id: string) => {
    const next = new Set(openSet);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setExpanded(next);
  };

  // Every removal asks first; the API call only happens after "Delete" in the dialog.
  const confirmDeleteTopic = async (topic: Topic) => {
    const result = await confirm({
      title: 'Delete topic?',
      message: `"${topic.title}" and its notes will be removed. Time you already logged stays in your activity.`,
      confirmLabel: 'Delete topic',
    });
    if (result.confirmed) deleteTopic.mutate(topic.id);
  };
  const confirmDeleteModule = async (module: Module) => {
    const result = await confirm({
      title: 'Delete module?',
      message:
        module.total > 0
          ? `"${module.title}" and its ${module.total} topic${module.total === 1 ? '' : 's'} will be removed. This cannot be undone.`
          : `"${module.title}" will be removed. This cannot be undone.`,
      confirmLabel: 'Delete module',
    });
    if (result.confirmed) deleteModule.mutate(module.id);
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 text-sm text-slate-400">
          <CalendarDays className="size-4" />
          {planStart && schedule
            ? `${schedule.totalWeeks} weeks · ${rangeLabel(planStart, planEnd, true)}`
            : 'No schedule yet — set a start date to lay out the weeks'}
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => setPlanOpen(true)}>
            <CalendarDays className="size-4" />
            Edit plan
          </Button>
          <Button size="sm" onClick={() => setModuleForm({ module: null })}>
            <Plus className="size-4" />
            Add module
          </Button>
        </div>
      </div>

      {modules.length === 0 ? (
        <Card>
          <p className="text-center text-sm text-slate-400">
            No modules yet. Add your first one to start planning.
          </p>
        </Card>
      ) : (
        <ol className="space-y-5">
          {modules.map((module, index) => {
            const tone = toneOf(index);
            const state = MODULE_STATE[module.state];
            const open = openSet.has(module.id);
            const topics = topicsByModule.get(module.id) ?? [];
            return (
              <li key={module.id} className="relative pl-11">
                {index < modules.length - 1 && (
                  <span className="absolute bottom-[-20px] left-[17px] top-12 w-px bg-slate-800" aria-hidden />
                )}
                <span
                  className={cx(
                    'absolute left-0 top-5 flex size-9 items-center justify-center rounded-full border-2 bg-slate-950 font-mono text-xs font-bold',
                    tone.border,
                    tone.text,
                  )}
                >
                  {String(index + 1).padStart(2, '0')}
                </span>

                <Card padded={false} className={cx('transition-colors', open && 'border-slate-700')}>
                  <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:gap-2">
                    <button
                      type="button"
                      onClick={() => toggle(module.id)}
                      aria-expanded={open}
                      className="min-w-0 flex-1 cursor-pointer text-left"
                    >
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <h3 className="text-base font-semibold">{module.title}</h3>
                        <Badge tone={state.tone}>{state.label}</Badge>
                      </div>
                      {module.summary && <p className="mt-1 text-sm text-slate-400">{module.summary}</p>}
                      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span className={tone.text}>{weekLabel(module, planStart)}</span>
                        <span>{rangeLabel(module.plannedStart, module.plannedEnd)}</span>
                        <span>
                          {module.done}/{module.total} topics
                        </span>
                        <span>{formatMinutes(module.minutes)} logged</span>
                        {module.blocked > 0 && <span className="text-rose-300">{module.blocked} blocked</span>}
                      </div>
                      <Progress value={module.percent} barClass={tone.bar} className="mt-3 h-1.5" />
                    </button>

                    <div className="flex shrink-0 items-center gap-1 self-end sm:self-start">
                      <IconButton label="Edit module" onClick={() => setModuleForm({ module })}>
                        <Pencil className="size-4" />
                      </IconButton>
                      <IconButton label="Add topic" onClick={() => setTopicForm({ moduleId: module.id, topic: null })}>
                        <Plus className="size-4" />
                      </IconButton>
                      <IconButton
                        label="Delete module"
                        onClick={() => confirmDeleteModule(module)}
                        disabled={deleteModule.isPending}
                        className="hover:bg-rose-500/10 hover:text-rose-300"
                      >
                        <Trash2 className="size-4" />
                      </IconButton>
                      <IconButton
                        label={open ? 'Collapse' : 'Expand'}
                        onClick={() => toggle(module.id)}
                        className={cx(open && 'rotate-180')}
                      >
                        <ChevronDown className="size-4" />
                      </IconButton>
                    </div>
                  </div>

                  {open && (
                    <div className="border-t border-slate-800">
                      {module.why && (
                        <p className="border-b border-slate-800/80 bg-slate-950/40 px-5 py-2.5 text-xs italic text-slate-500">
                          Why this matters: {module.why}
                        </p>
                      )}
                      {topics.length === 0 ? (
                        <p className="px-5 py-6 text-sm text-slate-500">No topics in this module yet.</p>
                      ) : (
                        <ul className="divide-y divide-slate-800/80">
                          {topics.map((topic) => {
                            const showNotes = notesFor === topic.id;
                            return (
                              <li key={topic.id} className="px-5 py-3">
                                <div className="flex items-start gap-3">
                                  <StatusDot
                                    topic={topic}
                                    disabled={setStatus.isPending}
                                    onAdvance={() => setStatus.mutate({ id: topic.id, status: NEXT_STATUS[topic.status] })}
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                      <span
                                        className={cx(
                                          'text-sm font-medium',
                                          topic.status === 'done' && 'text-slate-500 line-through',
                                        )}
                                      >
                                        {topic.title}
                                      </span>
                                      {topic.blocked && (
                                        <Badge tone="rose">
                                          Blocked{topic.openBlockers > 1 ? ` ×${topic.openBlockers}` : ''}
                                        </Badge>
                                      )}
                                      {topic.minutes > 0 && (
                                        <span className="text-xs text-slate-500">{formatMinutes(topic.minutes)}</span>
                                      )}
                                    </div>
                                    {topic.points.length > 0 && (
                                      <p className="mt-1 text-xs leading-5 text-slate-500">{topic.points.join('  ·  ')}</p>
                                    )}
                                    {topic.resourceUrl && (
                                      <a
                                        href={/^https?:\/\//i.test(topic.resourceUrl) ? topic.resourceUrl : undefined}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="mt-1 block truncate text-xs text-cyan-300/80 hover:text-cyan-200"
                                        title={topic.resourceUrl}
                                        onClick={(event) => {
                                          if (!/^https?:\/\//i.test(topic.resourceUrl)) event.preventDefault();
                                        }}
                                      >
                                        Material: {topic.resourceUrl}
                                      </a>
                                    )}
                                  </div>
                                  <div className="flex shrink-0 items-center gap-0.5">
                                    <IconButton
                                      label={showNotes ? 'Hide notes' : 'Notes'}
                                      onClick={() => setNotesFor(showNotes ? null : topic.id)}
                                      className={cx(showNotes && 'bg-slate-800 text-cyan-300')}
                                    >
                                      <NotebookPen className="size-4" />
                                    </IconButton>
                                    <IconButton label="Edit topic" onClick={() => setTopicForm({ moduleId: module.id, topic })}>
                                      <Pencil className="size-4" />
                                    </IconButton>
                                    <IconButton
                                      label="Delete topic"
                                      onClick={() => confirmDeleteTopic(topic)}
                                      disabled={deleteTopic.isPending}
                                      className="hover:bg-rose-500/10 hover:text-rose-300"
                                    >
                                      <Trash2 className="size-4" />
                                    </IconButton>
                                  </div>
                                </div>
                                {showNotes && <NotesEditor key={topic.id} topic={topic} onDone={() => setNotesFor(null)} />}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                      <div className="border-t border-slate-800/80 p-3">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setTopicForm({ moduleId: module.id, topic: null })}
                        >
                          <Plus className="size-3.5" />
                          Add topic
                        </Button>
                      </div>
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
        </ol>
      )}

      {topicForm && (
        <TopicModal moduleId={topicForm.moduleId} topic={topicForm.topic} onClose={() => setTopicForm(null)} />
      )}
      {moduleForm && (
        <ModuleModal module={moduleForm.module} onClose={() => setModuleForm(null)} onDelete={confirmDeleteModule} />
      )}
      {planOpen && (
        <PlanModal modules={modules} startDate={planStart ?? todayKey()} onClose={() => setPlanOpen(false)} />
      )}
    </>
  );
}

function NotesEditor({ topic, onDone }: { topic: Topic; onDone: () => void }) {
  const save = useSaveTopicNotes();
  const [value, setValue] = useState(topic.notes);

  return (
    <div className="mt-3 ml-9 space-y-2">
      <Textarea
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="What did you learn? Commands, gotchas, things to revisit…"
        className="min-h-28"
        autoFocus
      />
      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={save.isPending}
          onClick={() => save.mutate({ id: topic.id, notes: value.trim() }, { onSuccess: onDone })}
        >
          Save notes
        </Button>
        <Button size="sm" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

/** Add or edit a topic. Mounted only while open, so the form starts fresh. */
function TopicModal({
  moduleId,
  topic,
  onClose,
}: {
  moduleId: string;
  topic: Topic | null;
  onClose: () => void;
}) {
  const create = useCreateTopic();
  const update = useUpdateTopic();
  const [title, setTitle] = useState(topic?.title ?? '');
  const [points, setPoints] = useState(topic?.points.join('\n') ?? '');
  const [resourceUrl, setResourceUrl] = useState(topic?.resourceUrl ?? '');
  const [notes, setNotes] = useState(topic?.notes ?? '');
  const [status, setStatus] = useState<TopicStatus>(topic?.status ?? 'todo');
  const pending = create.isPending || update.isPending;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    const cleanPoints = points
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const cleanResource = resourceUrl.trim();

    if (topic) {
      update.mutate(
        { id: topic.id, patch: { title: cleanTitle, points: cleanPoints, resourceUrl: cleanResource, notes, status } },
        { onSuccess: onClose },
      );
    } else {
      create.mutate(
        { moduleId, title: cleanTitle, points: cleanPoints, resourceUrl: cleanResource },
        { onSuccess: onClose },
      );
    }
  };

  return (
    <Modal open onClose={onClose} title={topic ? 'Edit topic' : 'Add topic'} size="lg">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Title">
          <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. systemd services" required autoFocus />
        </Field>
        <Field label="What to cover" hint="One sub-topic per line.">
          <Textarea
            value={points}
            onChange={(event) => setPoints(event.target.value)}
            placeholder={'systemctl start / stop / enable\nReading journalctl logs\nWriting a unit file'}
            className="min-h-28 font-mono text-xs"
          />
        </Field>
        <Field label="Study material" hint="Link to the lecture, or the folder path of your downloaded videos.">
          <Input
            value={resourceUrl}
            onChange={(event) => setResourceUrl(event.target.value)}
            placeholder="https://youtube.com/playlist?list=… or D:\DevOps\videos\docker"
          />
        </Field>
        {topic && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Status">
              <Select value={status} onChange={(event) => setStatus(event.target.value as TopicStatus)}>
                {(Object.keys(TOPIC_STATUS) as TopicStatus[]).map((value) => (
                  <option key={value} value={value} className={optionClass}>
                    {TOPIC_STATUS[value].label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Notes" hint="What you learned, commands, gotchas.">
              <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Saved to your topic notes" />
            </Field>
          </div>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? 'Saving…' : topic ? 'Save changes' : 'Add topic'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** Add or edit a module. Mounted only while open. */
function ModuleModal({
  module,
  onClose,
  onDelete,
}: {
  module: Module | null;
  onClose: () => void;
  onDelete: (module: Module) => void;
}) {
  const create = useCreateModule();
  const update = useUpdateModule();
  const [title, setTitle] = useState(module?.title ?? '');
  const [summary, setSummary] = useState(module?.summary ?? '');
  const [weeks, setWeeks] = useState(String(module?.plannedWeeks ?? 1));
  const pending = create.isPending || update.isPending;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanTitle = title.trim();
    const weekCount = Math.max(1, Number.parseInt(weeks, 10) || 1);
    if (!cleanTitle) return;
    const payload = { title: cleanTitle, summary: summary.trim(), plannedWeeks: weekCount };
    if (module) update.mutate({ id: module.id, patch: payload }, { onSuccess: onClose });
    else create.mutate(payload, { onSuccess: onClose });
  };

  return (
    <Modal open onClose={onClose} title={module ? 'Edit module' : 'Add module'}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Title">
          <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. ArgoCD" required autoFocus />
        </Field>
        <Field label="Summary" hint="One or two sentences on what this module covers.">
          <Textarea value={summary} onChange={(event) => setSummary(event.target.value)} placeholder="What will you learn here?" />
        </Field>
        <Field label="Weeks" hint="Changing this re-lays every later module in the plan.">
          <Input type="number" min={1} max={52} value={weeks} onChange={(event) => setWeeks(event.target.value)} required />
        </Field>
        {module && (
          <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/40 p-3">
            <p className="text-xs text-slate-500">Remove this module and its topics.</p>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => {
                onDelete(module);
                onClose();
              }}
            >
              <Trash2 className="size-3.5" />
              Delete
            </Button>
          </div>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? 'Saving…' : module ? 'Save changes' : 'Add module'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** Change the start date and how many weeks each module gets. */
function PlanModal({ modules, startDate, onClose }: { modules: Module[]; startDate: string; onClose: () => void }) {
  const apply = useApplyPlan();
  const [start, setStart] = useState(startDate);
  const [weeks, setWeeks] = useState<Record<string, string>>(
    () => Object.fromEntries(modules.map((module) => [module.id, String(module.plannedWeeks)])),
  );

  const totalWeeks = modules.reduce((sum, module) => sum + (Number.parseInt(weeks[module.id] ?? '1', 10) || 0), 0);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!start) return;
    apply.mutate(
      {
        startDate: start,
        weeks: Object.fromEntries(
          modules.map((module) => [module.id, Math.max(1, Number.parseInt(weeks[module.id] ?? '1', 10) || 1)]),
        ),
      },
      { onSuccess: onClose },
    );
  };

  return (
    <Modal open onClose={onClose} title="Edit the plan" size="lg">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-400">
          Modules run one after another from the start date. Give each one a number of weeks — the calendar dates
          follow automatically.
        </p>
        <Field label="Journey start date" hint="Day 1 of the plan.">
          <Input type="date" value={start} onChange={(event) => setStart(event.target.value)} required />
        </Field>
        <ul className="divide-y divide-slate-800 overflow-hidden rounded-lg border border-slate-800">
          {modules.map((module, index) => (
            <li key={module.id} className="flex items-center gap-3 px-3 py-2">
              <span className={cx('w-6 shrink-0 font-mono text-xs font-bold', toneOf(index).text)}>
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm">{module.title}</span>
              <Input
                type="number"
                min={1}
                max={52}
                value={weeks[module.id] ?? '1'}
                onChange={(event) => setWeeks((current) => ({ ...current, [module.id]: event.target.value }))}
                aria-label={`Weeks for ${module.title}`}
                className="w-20 text-right"
              />
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-between gap-3 pt-2">
          <p className="text-sm text-slate-400">
            Total: <span className="font-semibold text-slate-100">{totalWeeks} weeks</span>
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={apply.isPending || !start}>
              {apply.isPending ? 'Saving…' : 'Save plan'}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
