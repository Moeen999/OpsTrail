import { EventEmitter } from 'node:events';

// Routes announce changes here; the HTTP layer relays each one only to the
// browsers signed in as that account.
const bus = new EventEmitter();

export function onChange(listener) {
  bus.on('change', listener);
  return () => bus.off('change', listener);
}

/** @param {string} entity What changed: topic, blocker, session, module, settings */
export function notifyChange(entity, owner, payload = {}) {
  bus.emit('change', { entity, owner: String(owner), ...payload, at: new Date().toISOString() });
}
