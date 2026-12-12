import type {
  AuthResponse,
  Blocker,
  BlockerPatch,
  BlockerStatus,
  EmailStatus,
  Module,
  ProfileInput,
  Session,
  SessionLog,
  SessionsResponse,
  Settings,
  SettingsInput,
  Stats,
  Topic,
  TopicPatch,
  User,
} from '../types';
import { syncClock } from './clock';
import { endSession, getToken } from './session';

/**
 * Same origin in local development (proxied by Vite) and in a single-server
 * deployment. When the frontend and API are hosted separately (e.g. both on
 * Vercel), set VITE_API_URL to the API's URL at build time.
 */
export const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}, token: string | null = getToken()): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and that the API is running.');
  }

  const data: unknown = await response.json().catch(() => null);
  const message =
    typeof data === 'object' && data !== null && 'message' in data ? String(data.message) : undefined;

  if (response.status === 401 && token) {
    // The session is gone: forget it so the app returns to the sign-in page.
    endSession();
    throw new ApiError(401, 'Your session has expired. Please sign in again.');
  }
  if (!response.ok) {
    throw new ApiError(response.status, message ?? `Request failed (HTTP ${response.status})`);
  }
  return data as T;
}

const withBody = (method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

const remove = (path: string) => request<{ ok: true }>(path, { method: 'DELETE' });

export const api = {
  auth: {
    register: (body: { name: string; email: string; password: string; timezone?: string }) =>
      request<AuthResponse>('/auth/register', withBody('POST', body), null),
    login: (body: { email: string; password: string }) =>
      request<AuthResponse>('/auth/login', withBody('POST', body), null),
    me: () => request<User>('/auth/me'),
    updateProfile: (body: ProfileInput) => request<User>('/auth/profile', withBody('PATCH', body)),
    deleteAccount: (body: { password: string }) => request<{ ok: true }>('/auth/account', withBody('DELETE', body)),
  },

  stats: async (days = 14) => {
    const stats = await request<Stats>(`/stats?days=${days}`);
    syncClock(stats.serverTime);
    return stats;
  },

  modules: {
    list: () => request<Module[]>('/modules'),
    create: (body: { title: string; summary: string; plannedWeeks: number }) =>
      request<Module>('/modules', withBody('POST', body)),
    update: (id: string, patch: Partial<Pick<Module, 'title' | 'summary' | 'why' | 'plannedWeeks'>>) =>
      request<Module>(`/modules/${id}`, withBody('PATCH', patch)),
    remove: (id: string) => remove(`/modules/${id}`),
    applyPlan: (body: { startDate?: string; weeks?: Record<string, number> }) =>
      request<{ startDate: string; endDate: string; modules: Module[] }>('/modules/plan', withBody('PUT', body)),
  },

  topics: {
    list: (moduleId?: string) =>
      request<Topic[]>(moduleId ? `/topics?moduleId=${encodeURIComponent(moduleId)}` : '/topics'),
    create: (body: { moduleId: string; title: string; points: string[]; resourceUrl: string }) =>
      request<Topic>('/topics', withBody('POST', body)),
    update: (id: string, patch: TopicPatch) => request<Topic>(`/topics/${id}`, withBody('PATCH', patch)),
    remove: (id: string) => remove(`/topics/${id}`),
  },

  blockers: {
    list: (status: BlockerStatus | 'all') => request<Blocker[]>(`/blockers?status=${status}`),
    create: (body: { title: string; description: string; topicId: string }) =>
      request<Blocker>('/blockers', withBody('POST', body)),
    update: (id: string, patch: BlockerPatch) => request<Blocker>(`/blockers/${id}`, withBody('PATCH', patch)),
    remove: (id: string) => remove(`/blockers/${id}`),
  },

  sessions: {
    list: () => request<SessionsResponse>('/sessions'),
    start: (body: { topicId: string; note: string }) => request<Session>('/sessions/start', withBody('POST', body)),
    stop: (id: string, body?: { minutes?: number; note?: string }) =>
      request<Session>(`/sessions/${id}/stop`, withBody('POST', body)),
    log: (body: SessionLog) => request<Session>('/sessions', withBody('POST', body)),
    update: (id: string, patch: Partial<SessionLog>) =>
      request<Session>(`/sessions/${id}`, withBody('PATCH', patch)),
    remove: (id: string) => remove(`/sessions/${id}`),
  },

  settings: {
    get: () => request<Settings>('/settings'),
    save: (body: SettingsInput) => request<Settings>('/settings', withBody('PUT', body)),
  },

  email: {
    status: () => request<EmailStatus>('/email/status'),
    test: () => request<{ ok: true; to: string; messageId: string }>('/email/test', withBody('POST', {})),
    daily: () => request<{ sent: true; to: string }>('/email/daily', withBody('POST', {})),
    weekly: () => request<{ sent: true; to: string }>('/email/weekly', withBody('POST', {})),
  },
};
