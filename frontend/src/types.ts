export type TopicStatus = 'todo' | 'in-progress' | 'done';
export type BlockerStatus = 'open' | 'resolved';
export type ModuleState = 'upcoming' | 'current' | 'overdue' | 'done' | 'unplanned';
export type PaceStatus = 'ahead' | 'on-track' | 'behind' | 'unplanned';

// Calendar days ('YYYY-MM-DD') travel as plain strings so the UI can show the
// intended day without any timezone shifting.

export interface User {
  id: string;
  name: string;
  email: string;
  /** IANA time zone used for "today", streaks and reminders. */
  timezone: string;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

/** Partial profile update — only the fields you send are changed. */
export interface ProfileInput {
  name?: string;
  email?: string;
  timezone?: string;
  currentPassword?: string;
  newPassword?: string;
}

export interface Module {
  id: string;
  order: number;
  slug: string;
  title: string;
  summary: string;
  why: string;
  plannedWeeks: number;
  plannedStart: string | null;
  plannedEnd: string | null;
  total: number;
  done: number;
  inProgress: number;
  todo: number;
  blocked: number;
  percent: number;
  state: ModuleState;
  minutes: number;
}

export interface Topic {
  id: string;
  moduleId: string;
  moduleTitle: string;
  order: number;
  title: string;
  points: string[];
  status: TopicStatus;
  notes: string;
  resourceUrl: string;
  startedAt: string | null;
  completedAt: string | null;
  blocked: boolean;
  openBlockers: number;
  minutes: number;
}

export interface TopicPatch {
  title?: string;
  points?: string[];
  status?: TopicStatus;
  notes?: string;
  resourceUrl?: string;
}

export interface Blocker {
  id: string;
  title: string;
  description: string;
  status: BlockerStatus;
  solution: string;
  topicId: string | null;
  moduleId: string | null;
  topicTitle: string | null;
  moduleTitle: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface BlockerPatch {
  title?: string;
  description?: string;
  solution?: string;
  status?: BlockerStatus;
  topicId?: string;
}

export interface Session {
  id: string;
  startedAt: string;
  endedAt: string | null;
  minutes: number;
  topicId: string | null;
  topicTitle: string | null;
  moduleId: string | null;
  moduleTitle: string | null;
  note: string;
  source: 'timer' | 'manual';
  date: string;
  active: boolean;
}

export interface SessionsResponse {
  active: Session | null;
  items: Session[];
}

/** Body for logging time by hand. */
export interface SessionLog {
  date: string;
  minutes: number;
  topicId: string;
  note: string;
}

export interface ReminderSettings {
  email: string;
  dailyEnabled: boolean;
  dailyTime: string;
  weeklyEnabled: boolean;
  weeklyDay: number;
  weeklyTime: string;
}

export interface Settings {
  journeyTitle: string;
  startDate: string | null;
  dailyGoalMinutes: number;
  reminder: ReminderSettings;
  emailConfigured: boolean;
}

export type SettingsInput = Pick<Settings, 'journeyTitle' | 'dailyGoalMinutes' | 'reminder'> & {
  startDate: string | null;
};

export interface EmailStatus {
  configured: boolean;
  host: string | null;
  port: number;
  secure: boolean;
  from: string | null;
  recipient: string | null;
  appUrl: string;
}

export interface HistoryDay {
  date: string;
  weekday: number;
  minutes: number;
}

export interface Stats {
  serverTime: string;
  journeyTitle: string;
  overall: { percent: number; total: number; done: number; inProgress: number; todo: number; blocked: number };
  schedule: {
    status: PaceStatus;
    startDate: string | null;
    endDate: string | null;
    expectedPercent: number | null;
    weekNumber: number | null;
    totalWeeks: number | null;
    dayNumber: number | null;
    totalDays: number | null;
    startsInDays: number | null;
    currentModuleId: string | null;
  };
  modules: Module[];
  streak: { current: number; longest: number };
  today: { date: string; minutes: number; goal: number; activeMinutes: number };
  week: { start: string; end: string; minutes: number; goal: number };
  totals: { minutes: number; sessions: number };
  history: HistoryDay[];
  upNext: Topic[];
  completedThisWeek: Array<{ id: string; title: string; moduleTitle: string; completedAt: string }>;
  activeSession: { id: string; startedAt: string; elapsedMinutes: number; topicTitle: string | null } | null;
  blockers: {
    open: number;
    topicsBlocked: number;
    oldestDays: number | null;
    recent: Array<{ id: string; title: string; topicTitle: string | null; daysOpen: number }>;
  };
}
