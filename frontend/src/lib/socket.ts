import { io } from 'socket.io-client';
import { API_BASE } from './api';
import { getToken } from './session';

function socketOrigin() {
  try {
    return new URL(API_BASE).origin;
  } catch {
    return window.location.origin;
  }
}

// The sign-in token is presented when connecting, so the server only sends
// this account's changes. Never connects by itself — LiveSync decides.
export const socket = io(socketOrigin(), {
  autoConnect: false,
  auth: (done) => done({ token: getToken() }),
});
