/**
 * Where the sign-in token lives. Kept outside React so the API client and the
 * real-time socket can read it without prop-drilling.
 */

const TOKEN_KEY = 'opstrail.token';

type Listener = () => void;

const listeners = new Set<Listener>();

export const getToken = () => localStorage.getItem(TOKEN_KEY);

export const setToken = (token: string | null) => {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
};

/** Ends the local session — on sign-out, and when the server rejects a token. */
export const endSession = () => {
  localStorage.removeItem(TOKEN_KEY);
  listeners.forEach((listener) => listener());
};

export function onSessionEnd(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
