import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { BlockerStatus } from '../types';

// Query keys start with the entity name so a real-time "changed" event can
// refresh everything that depends on it (see LiveSync).

export const useStats = (days = 14) =>
  // keepPreviousData avoids a flash of skeleton when the chart range changes
  useQuery({
    queryKey: ['stats', days],
    queryFn: () => api.stats(days),
    refetchInterval: 30_000,
    placeholderData: keepPreviousData,
  });

export const useModules = () => useQuery({ queryKey: ['modules'], queryFn: api.modules.list });

export const useTopics = (moduleId?: string) =>
  useQuery({ queryKey: ['topics', moduleId ?? 'all'], queryFn: () => api.topics.list(moduleId) });

export const useBlockers = (status: BlockerStatus | 'all' = 'open') =>
  useQuery({ queryKey: ['blockers', status], queryFn: () => api.blockers.list(status) });

export const useSessions = () => useQuery({ queryKey: ['sessions'], queryFn: api.sessions.list });

export const useSettings = () => useQuery({ queryKey: ['settings'], queryFn: api.settings.get });

export const useEmailStatus = () =>
  useQuery({ queryKey: ['email-status'], queryFn: api.email.status });
