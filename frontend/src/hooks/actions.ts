import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { toast } from '../lib/toast';
import type {
  BlockerPatch,
  Module,
  ProfileInput,
  Session,
  SessionLog,
  Settings,
  SettingsInput,
  Topic,
  TopicPatch,
  TopicStatus,
  User,
} from '../types';

/**
 * A mutation that refreshes all queries when it succeeds and optionally shows
 * a confirmation toast. Failures are toasted globally (see main.tsx).
 */
export function useAction<TVariables, TResult = unknown>(
  mutationFn: (variables: TVariables) => Promise<TResult>,
  message?: string | ((variables: TVariables, result: TResult) => string),
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async (result, variables) => {
      if (message) toast(typeof message === 'function' ? message(variables, result) : message, 'success');
      // The dataset is tiny, so refreshing everything keeps every view consistent.
      // Deliberately not awaited: a refetch can unmount the form that started this
      // mutation, and that would swallow the form's own close-on-success callback.
      void queryClient.invalidateQueries();
    },
  });
}

// ── Topics ──────────────────────────────────────────────────────────────────

export const useSetTopicStatus = () =>
  useAction<{ id: string; status: TopicStatus }, Topic>(
    ({ id, status }) => api.topics.update(id, { status }),
    ({ status }) =>
      status === 'done' ? 'Topic completed' : status === 'in-progress' ? 'Marked as in progress' : 'Moved back to to-do',
  );

export const useSaveTopicNotes = () =>
  useAction<{ id: string; notes: string }>(({ id, notes }) => api.topics.update(id, { notes }), 'Notes saved');

export const useCreateTopic = () =>
  useAction<{ moduleId: string; title: string; points: string[]; resourceUrl: string }>(
    (body) => api.topics.create(body),
    'Topic added',
  );

export const useUpdateTopic = () =>
  useAction<{ id: string; patch: TopicPatch }>(({ id, patch }) => api.topics.update(id, patch), 'Topic updated');

export const useDeleteTopic = () =>
  useAction<string>((id) => api.topics.remove(id), 'Topic deleted');

// ── Modules & plan ──────────────────────────────────────────────────────────

export const useCreateModule = () =>
  useAction<{ title: string; summary: string; plannedWeeks: number }, Module>(
    (body) => api.modules.create(body),
    'Module added',
  );

export const useUpdateModule = () =>
  useAction<{ id: string; patch: Partial<Pick<Module, 'title' | 'summary' | 'plannedWeeks'>> }>(
    ({ id, patch }) => api.modules.update(id, patch),
    'Module updated',
  );

export const useDeleteModule = () =>
  useAction<string>((id) => api.modules.remove(id), 'Module deleted');

export const useApplyPlan = () =>
  useAction<{ startDate: string; weeks: Record<string, number> }>(
    (body) => api.modules.applyPlan(body),
    'Schedule updated',
  );

// ── Blockers ────────────────────────────────────────────────────────────────

export const useCreateBlocker = () =>
  useAction<{ title: string; description: string; topicId: string }>(
    (body) => api.blockers.create(body),
    'Blocker added',
  );

export const useUpdateBlocker = () =>
  useAction<{ id: string; patch: BlockerPatch }>(({ id, patch }) => api.blockers.update(id, patch));

export const useDeleteBlocker = () =>
  useAction<string>((id) => api.blockers.remove(id), 'Blocker deleted');

// ── Sessions ────────────────────────────────────────────────────────────────

export const useStartSession = () =>
  useAction<{ topicId: string; note: string }, Session>((body) => api.sessions.start(body), 'Session started');

export const useStopSession = () =>
  useAction<{ id: string; note?: string }, Session>(
    ({ id, note }) => api.sessions.stop(id, note === undefined ? undefined : { note }),
    (_variables, session) => `Session saved — ${session.minutes} min logged`,
  );

export const useLogSession = () =>
  useAction<SessionLog, Session>((body) => api.sessions.log(body), 'Time logged');

export const useUpdateSession = () =>
  useAction<{ id: string; patch: Partial<SessionLog> }, Session>(
    ({ id, patch }) => api.sessions.update(id, patch),
    'Session updated',
  );

export const useDeleteSession = () =>
  useAction<string>((id) => api.sessions.remove(id), 'Session deleted');

// ── Settings & email ────────────────────────────────────────────────────────

export const useSaveSettings = () =>
  useAction<SettingsInput, Settings>((body) => api.settings.save(body), 'Settings saved');

export const useSendEmail = () =>
  useAction<'test' | 'daily' | 'weekly', { to?: string }>((kind) => {
    if (kind === 'test') return api.email.test();
    return kind === 'daily' ? api.email.daily() : api.email.weekly();
  });

// ── Account ─────────────────────────────────────────────────────────────────

export const useUpdateProfile = () =>
  useAction<ProfileInput, User>((body) => api.auth.updateProfile(body), 'Profile updated');

export const useChangePassword = () =>
  useAction<{ currentPassword: string; newPassword: string }, User>(
    ({ currentPassword, newPassword }) => api.auth.updateProfile({ currentPassword, newPassword }),
    'Password updated',
  );

// No success toast here: the Profile page signs out and explains what happened.
export const useDeleteAccount = () =>
  useAction<{ password: string }, { ok: true }>((body) => api.auth.deleteAccount(body));
