import { MutationCache, QueryClient } from '@tanstack/react-query';
import { toast } from './toast';

// One client for the whole app. It is emptied whenever the signed-in account
// changes, so one person's data is never shown to the next.
export const queryClient = new QueryClient({
  // Any failed save (or failed send) is surfaced as a toast with the server's message
  mutationCache: new MutationCache({
    onError: (error) => toast(error.message || 'Something went wrong', 'error'),
  }),
  defaultOptions: {
    queries: { staleTime: 10_000, retry: 1, refetchOnWindowFocus: true },
  },
});
