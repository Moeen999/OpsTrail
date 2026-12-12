import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { API_BASE } from '../lib/api';
import { socket } from '../lib/socket';
import { cx } from './ui';

type Mode = 'checking' | 'live' | 'poll';

/**
 * Keeps open tabs in sync. On servers that hold a live connection the API
 * announces every change over a socket and each tab refetches. Serverless
 * hosts cannot do that, so the indicator then says "Auto-refresh" and the data
 * refreshes on the 30-second timer built into the queries.
 */
export default function LiveSync() {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<Mode>('checking');
  const [online, setOnline] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/health`)
      .then((response) => response.json())
      .then((health: { realtime?: boolean }) => {
        if (active) setMode(health?.realtime ? 'live' : 'poll');
      })
      .catch(() => {
        if (active) setMode('poll');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (mode !== 'live') return;
    const onConnect = () => setOnline(true);
    const onDisconnect = () => setOnline(false);
    const onChange = () => {
      void queryClient.invalidateQueries();
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('changed', onChange);
    socket.connect();

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('changed', onChange);
      socket.disconnect();
      setOnline(false);
    };
  }, [mode, queryClient]);

  const connected = mode === 'live' && online;
  const label = mode === 'checking' ? '…' : mode === 'poll' ? 'Auto-refresh' : connected ? 'Live' : 'Reconnecting…';
  const title =
    mode === 'live'
      ? connected
        ? 'Changes appear instantly in every open tab'
        : 'Reconnecting… the page still refreshes every 30 seconds'
      : 'This server has no live connection; the page refreshes every 30 seconds';

  return (
    <span
      className="hidden items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900/80 px-2.5 py-1 text-xs font-medium sm:flex"
      title={title}
    >
      <span
        className={cx(
          'size-1.5 rounded-full',
          connected ? 'animate-pulse bg-emerald-400' : mode === 'live' ? 'bg-amber-400' : 'bg-slate-500',
        )}
      />
      <span className={connected ? 'text-emerald-300' : mode === 'live' ? 'text-amber-300' : 'text-slate-400'}>
        {label}
      </span>
    </span>
  );
}
