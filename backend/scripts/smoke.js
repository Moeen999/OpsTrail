/**
 * End-to-end API smoke test.
 *
 * Boots the real server against a throwaway database, exercises every
 * endpoint — including accounts and the isolation between two accounts — then
 * drops that database. Your own data is never touched.
 *
 *   npm run smoke          (local MongoDB must be running)
 *
 * Set SMOKE_MONGODB_URI to point at a different MongoDB instance.
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 5057;
const BASE = `http://127.0.0.1:${PORT}`;
const DB_URI = process.env.SMOKE_MONGODB_URI || 'mongodb://127.0.0.1:27017/opstrail-smoke';

let passed = 0;
let failed = 0;

function check(name, ok, detail = '') {
  if (ok) passed += 1;
  else failed += 1;
  console.log(`${ok ? '  PASS' : '  FAIL'}  ${name}${!ok && detail ? `  -> ${detail}` : ''}`);
}

async function api(method, url, body, token) {
  const res = await fetch(`${BASE}/api${url}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => null) };
}

async function waitForServer(child) {
  for (let i = 0; i < 60; i += 1) {
    if (child.exitCode !== null) throw new Error(`server exited early (code ${child.exitCode})`);
    try {
      const res = await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(2000) });
      if (res.status === 200) return;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('server did not become healthy in time');
}

const keyOf = (date) => {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const todayKey = keyOf(new Date());
const tomorrow = new Date();
tomorrow.setDate(tomorrow.getDate() + 1);
/** Today's calendar key in a given IANA zone. */
const keyIn = (zone) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

const child = spawn(process.execPath, ['src/standalone.js'], {
  cwd: backendRoot,
  env: {
    ...process.env,
    PORT: String(PORT),
    MONGODB_URI: DB_URI,
    JWT_SECRET: 'smoke-test-secret',
    // Keep the test deterministic even if the developer has real SMTP / cron set up.
    SMTP_HOST: '',
    EMAIL_FROM: '',
    CRON_SECRET: 'smoke-cron-secret',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
child.stdout.on('data', (chunk) => (serverLog += chunk.toString()));
child.stderr.on('data', (chunk) => (serverLog += chunk.toString()));

let fatalError = null;

try {
  await waitForServer(child);
  // The test's own connection, used to inspect the database directly.
  await mongoose.connect(DB_URI);

  console.log('\nAccounts');
  let r = await api('GET', '/stats');
  check('data needs a sign-in (401)', r.status === 401 && r.data?.code === 'UNAUTHENTICATED');
  r = await api('GET', '/stats', undefined, 'not.a.real.token');
  check('a forged token is rejected (401)', r.status === 401);
  const health = (await fetch(`${BASE}/api/health`)).status;
  check('health is public', health === 200);

  r = await api('POST', '/auth/register', { name: 'Ada', email: 'ada@example.com', password: 'short' });
  check('password under 8 characters is refused (400)', r.status === 400);
  r = await api('POST', '/auth/register', { name: 'Ada', email: 'not-an-email', password: 'longenough1' });
  check('invalid email is refused (400)', r.status === 400);
  r = await api('POST', '/auth/register', { email: 'ada@example.com', password: 'longenough1' });
  check('missing name is refused (400)', r.status === 400);

  r = await api('POST', '/auth/register', {
    name: 'Ada',
    email: 'Ada@Example.com',
    password: 'correct-horse-battery',
    timezone: 'America/New_York',
  });
  const tokenA = r.data?.token;
  const userA = r.data?.user;
  check('an account can be created', r.status === 201 && Boolean(tokenA) && userA?.name === 'Ada');
  check('email is stored lower-case and the time zone is kept', userA?.email === 'ada@example.com' && userA?.timezone === 'America/New_York');
  check('the account response never includes the password hash', !JSON.stringify(r.data).includes('scrypt'));

  r = await api('POST', '/auth/register', { name: 'Imposter', email: 'ADA@example.com', password: 'another-pass-1' });
  check('the same email cannot register twice (409)', r.status === 409);
  r = await api('POST', '/auth/login', { email: 'ada@example.com', password: 'wrong-password' });
  check('wrong password is refused (401)', r.status === 401);
  r = await api('POST', '/auth/login', { email: 'nobody@example.com', password: 'wrong-password' });
  check('unknown email is refused (401)', r.status === 401);
  r = await api('POST', '/auth/login', { email: 'ada@example.com', password: 'correct-horse-battery' });
  check('signing in returns a session token', r.status === 200 && typeof r.data?.token === 'string' && r.data?.user?.email === 'ada@example.com');

  r = await api('GET', '/auth/me', undefined, tokenA);
  check('the signed-in account can be read back', r.status === 200 && r.data?.id === userA?.id);

  const A = (method, url, body) => api(method, url, body, tokenA);
  r = await A('GET', '/settings');
  check('a new account starts with its own settings', r.status === 200 && r.data?.reminder?.email === 'ada@example.com');
  check("the plan starts on today in the account's time zone", r.data?.startDate === keyIn('America/New_York'), `${r.data?.startDate} vs ${keyIn('America/New_York')}`);

  console.log('\nRoadmap of a new account');
  r = await A('GET', '/modules');
  const modules = r.data ?? [];
  check('it gets its own copy: 9 modules', r.status === 200 && modules.length === 9);
  r = await A('GET', '/stats');
  let stats = r.data;
  check('…with 29 topics at 0%', stats?.overall?.total === 29 && stats.overall.percent === 0);
  check(
    'laid out as an 18-week plan starting today',
    stats?.schedule?.totalWeeks === 18 && stats.schedule.weekNumber === 1 && stats.schedule.dayNumber === 1 && stats.schedule.startDate === keyIn('America/New_York'),
    JSON.stringify(stats?.schedule),
  );
  check(
    'module windows run back to back',
    modules.every((m, i) => i === 0 || m.plannedStart > modules[i - 1].plannedEnd),
  );

  console.log('\nTwo accounts are fully isolated');
  r = await api('POST', '/auth/register', { name: 'Grace', email: 'grace@example.com', password: 'amazing-grace-1', timezone: 'Asia/Kolkata' });
  const tokenB = r.data?.token;
  check('a second account can be created', r.status === 201 && Boolean(tokenB));
  const B = (method, url, body) => api(method, url, body, tokenB);
  const topicsB = (await B('GET', '/topics')).data;
  const [topicB1] = topicsB;
  const moduleB1 = (await B('GET', '/modules')).data[0];

  const topicsA = (await A('GET', '/topics')).data;
  const [t1, t2, t3] = topicsA;
  await A('PATCH', `/topics/${t1.id}`, { status: 'done' });
  await A('POST', '/sessions', { date: todayKey, minutes: 45 });
  await A('POST', '/blockers', { title: 'Only Ada knows this', topicId: t2.id });

  stats = (await B('GET', '/stats')).data;
  check('the other account sees none of it', stats?.overall?.done === 0 && stats?.blockers?.open === 0 && stats?.totals?.minutes === 0);
  check("each account's 'today' follows its own time zone", (await B('GET', '/stats')).data?.today?.date === keyIn('Asia/Kolkata'));

  r = await A('PATCH', `/topics/${topicB1.id}`, { status: 'done' });
  check("one account cannot edit another's topic (404)", r.status === 404);
  r = await A('DELETE', `/modules/${moduleB1.id}`);
  check("one account cannot delete another's module (404)", r.status === 404);
  r = await A('POST', '/blockers', { title: 'sneaky', topicId: topicB1.id });
  check("one account cannot attach a blocker to another's topic (404)", r.status === 404);
  r = await A('POST', '/sessions/start', { topicId: topicB1.id });
  check("one account cannot start a session on another's topic (404)", r.status === 404);
  check("the other account's data is untouched", (await B('GET', '/modules')).data.length === 9 && (await B('GET', `/topics?moduleId=${topicB1.moduleId}`)).data[0].status === 'todo');

  console.log('\nTopics');
  r = await A('PATCH', `/topics/${t2.id}`, { status: 'bogus' });
  check('invalid status is rejected (400)', r.status === 400);
  r = await A('PATCH', '/topics/000000000000000000000000', { status: 'done' });
  check('unknown id is a 404', r.status === 404);
  r = await A('PATCH', `/topics/${t1.id}`, { status: 'done', notes: 'practised chmod on a test dir' });
  check('a topic can be completed with notes', r.data?.status === 'done' && r.data.completedAt && r.data.notes.includes('chmod'));
  stats = (await A('GET', '/stats')).data;
  check('stats reflect 1 of 29 done (3%)', stats.overall.done === 1 && stats.overall.percent === 3, JSON.stringify(stats.overall));
  r = await A('POST', '/topics', { moduleId: t1.moduleId, title: 'Custom topic', points: ['extra practice'] });
  check('a topic can be added', r.status === 201 && r.data.order === 6 && r.data.points.length === 1);
  r = await A('DELETE', `/topics/${r.data.id}`);
  check('a topic can be deleted', r.status === 200);

  console.log('\nBlockers');
  const blocker = (await A('POST', '/blockers', { title: 'WSL networking broken', topicId: t3.id, description: 'curl cannot resolve names' })).data;
  check('a blocker is created open and linked to its topic', blocker?.status === 'open' && blocker.topicId === t3.id && blocker.moduleId === t3.moduleId);
  stats = (await A('GET', '/stats')).data;
  check('the topic is flagged as blocked and pushed behind other work', stats.overall.blocked === 2 && stats.upNext[0].id !== t3.id, JSON.stringify(stats.overall));
  r = await A('PATCH', `/blockers/${blocker.id}`, { status: 'resolved', solution: 'fixed /etc/resolv.conf' });
  check('a blocker can be resolved with the solution', r.data?.status === 'resolved' && r.data.resolvedAt && r.data.solution.includes('resolv'));
  check('resolving unblocks only that topic (the earlier blocker remains)', (await A('GET', '/stats')).data.overall.blocked === 1);

  console.log('\nSessions (live timer + manual log)');
  r = await A('POST', '/sessions/start', { topicId: topicsA[4].id });
  const active = r.data;
  check('a session can be started', r.status === 201 && active?.active === true && active.date === keyIn('America/New_York'));
  r = await A('POST', '/sessions/start', {});
  check('a second session is refused (409)', r.status === 409);
  r = await B('POST', '/sessions/start', {});
  check('another account can run its own session at the same time', r.status === 201);
  await B('POST', `/sessions/${r.data.id}/stop`, {});
  await new Promise((resolve) => setTimeout(resolve, 1500));
  r = await A('POST', `/sessions/${active.id}/stop`, { note: 'went through ps and htop' });
  check('stopping records the minutes', r.status === 200 && r.data.endedAt && r.data.minutes >= 1 && r.data.source === 'timer');
  const timedMinutes = r.data.minutes;
  r = await A('POST', '/sessions', { date: keyOf(tomorrow), minutes: 30 });
  check('a future date is refused (400)', r.status === 400);
  r = await A('POST', '/sessions', { date: todayKey, minutes: -5 });
  check('negative minutes are refused (400)', r.status === 400);
  stats = (await A('GET', '/stats')).data;
  check('today total adds every session', stats.today.minutes === timedMinutes + 45, `got ${stats.today.minutes}`);
  const manual = (await A('GET', '/sessions')).data.items.find((s) => s.source === 'manual');
  r = await A('DELETE', `/sessions/${manual.id}`);
  check('a logged session can be deleted', r.status === 200);

  console.log('\nSettings & plan');
  r = await A('PUT', '/settings', {
    journeyTitle: 'My DevOps Path',
    startDate: '2026-01-05',
    dailyGoalMinutes: 90,
    reminder: { email: 'me@example.com', dailyEnabled: true, dailyTime: '21:30', weeklyEnabled: false, weeklyDay: 6, weeklyTime: '10:00' },
  });
  check('settings are saved', r.status === 200 && r.data.journeyTitle === 'My DevOps Path' && r.data.dailyGoalMinutes === 90 && r.data.reminder.dailyTime === '21:30');
  r = await A('PUT', '/settings', { journeyTitle: '', startDate: null, dailyGoalMinutes: 90, reminder: { email: 'not-an-email' } });
  check('invalid settings are rejected (400)', r.status === 400);
  r = await A('PUT', '/modules/plan', { startDate: '2026-12-14', weeks: { [modules[0].id]: 3 } });
  const replanned = r.data?.modules ?? [];
  check(
    'changing a week budget re-flows later modules',
    r.status === 200 && replanned[0]?.plannedWeeks === 3 && replanned[0]?.plannedStart === '2026-12-14' && replanned[0]?.plannedEnd === '2027-01-03' && replanned[1]?.plannedStart === '2027-01-04',
    JSON.stringify(replanned.slice(0, 2).map((m) => [m.plannedStart, m.plannedEnd])),
  );
  check("re-planning one account leaves the other's plan alone", (await B('GET', '/modules')).data[0].plannedWeeks === 2);

  console.log('\nProfile');
  r = await A('PATCH', '/auth/profile', { name: 'Ada Lovelace' });
  check('the name can be changed without a password', r.status === 200 && r.data?.name === 'Ada Lovelace');
  r = await A('PATCH', '/auth/profile', { email: 'ada2@example.com' });
  check('changing the email needs the current password (400)', r.status === 400);
  r = await A('PATCH', '/auth/profile', { email: 'ada2@example.com', currentPassword: 'nope-nope' });
  check('a wrong current password is refused (400)', r.status === 400);
  r = await A('PATCH', '/auth/profile', { email: 'grace@example.com', currentPassword: 'correct-horse-battery' });
  check("an email already used by someone else is refused (409)", r.status === 409);
  r = await A('PATCH', '/auth/profile', { timezone: 'Mars/Olympus_Mons' });
  check('an unknown time zone is refused (400)', r.status === 400);
  r = await A('PATCH', '/auth/profile', { timezone: 'Europe/London' });
  check('the time zone can be updated', r.status === 200 && r.data?.timezone === 'Europe/London');
  r = await A('PATCH', '/auth/profile', { email: 'ada2@example.com', currentPassword: 'correct-horse-battery', newPassword: 'a-much-better-pass' });
  check('email and password can be changed with the current password', r.status === 200 && r.data?.email === 'ada2@example.com');
  r = await api('POST', '/auth/login', { email: 'ada@example.com', password: 'correct-horse-battery' });
  check('the old email + password no longer sign in', r.status === 401);
  r = await api('POST', '/auth/login', { email: 'ada2@example.com', password: 'a-much-better-pass' });
  check('the new email + password sign in', r.status === 200);

  console.log('\nDeleting an account');
  r = await A('DELETE', '/auth/account', { password: 'wrong-password' });
  check('the wrong password deletes nothing (400)', r.status === 400 && (await A('GET', '/auth/me')).status === 200);
  r = await A('DELETE', '/auth/account', { password: 'a-much-better-pass' });
  check('the correct password deletes the account', r.status === 200 && r.data?.ok === true);
  r = await A('GET', '/stats');
  check('its token is useless afterwards (401)', r.status === 401);
  for (const [name, model] of Object.entries({
    topics: 'topics',
    modules: 'modules',
    blockers: 'blockers',
    sessions: 'sessions',
    settings: 'settings',
  })) {
    const left = await mongoose.connection.db
      .collection(model)
      .countDocuments({ owner: new mongoose.Types.ObjectId(userA.id) });
    check(`its ${name} were removed`, left === 0, `left: ${left}`);
  }
  r = await api('POST', '/auth/register', { name: 'Ada again', email: 'ada2@example.com', password: 'back-again-123' });
  check('the freed email can register again with a fresh roadmap', r.status === 201 && (await api('GET', '/stats', undefined, r.data?.token)).data?.overall?.percent === 0);
  check('the other account still has its data', (await B('GET', '/stats')).data?.overall?.total === 29);

  console.log('\nEmail, scheduled jobs & real-time transport');
  r = await B('GET', '/email/status');
  check('email status reports "not configured"', r.data?.configured === false && r.data.recipient === 'grace@example.com');
  r = await B('POST', '/email/test');
  check('sending without SMTP gives a helpful 400', r.status === 400 && /not configured/i.test(r.data?.message ?? ''));
  r = await api('GET', '/cron/reminders', undefined, 'wrong-cron-secret');
  check('the cron endpoint refuses a wrong secret (401)', r.status === 401);
  r = await api('GET', '/cron/reminders');
  check('the cron endpoint refuses a missing secret (401)', r.status === 401);
  r = await api('GET', '/cron/reminders', undefined, 'smoke-cron-secret');
  check(
    'the cron endpoint accepts the right secret (and skips while SMTP is off)',
    r.status === 200 && r.data?.skipped === 'email-not-configured',
  );

  // The scheduled-job logic itself, run here with the mail transport replaced
  // by a fake one, so that no real email leaves this machine.
  const nodemailer = (await import('nodemailer')).default;
  const sent = [];
  nodemailer.createTransport = () => ({
    sendMail: async (mail) => (sent.push(mail), { messageId: `<smoke-${sent.length}@localhost>` }),
  });
  process.env.SMTP_HOST = 'smtp.invalid';
  process.env.EMAIL_FROM = 'OpsTrail <no-reply@example.com>';
  const { checkReminders } = await import('../src/services/scheduler.js');

  const saveReminder = async (token, reminder) => {
    const { emailConfigured, ...input } = (await api('GET', '/settings', undefined, token)).data;
    return api('PUT', '/settings', { ...input, reminder: { ...input.reminder, ...reminder } }, token);
  };

  // Only the second account's reminders take part: the first switches both off.
  const adaAgain = (await api('POST', '/auth/login', { email: 'ada2@example.com', password: 'back-again-123' })).data?.token;
  check('reminders can be switched off', (await saveReminder(adaAgain, { dailyEnabled: false, weeklyEnabled: false })).status === 200);

  const graceZone = (await B('GET', '/auth/me')).data?.timezone || 'UTC';
  const clock = (date, options) => new Intl.DateTimeFormat('en-GB', { timeZone: graceZone, ...options }).format(date);
  const weekdayHere = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(clock(new Date(), { weekday: 'short' }));
  // A time that is never "now", and a day of the week that is not today.
  const later = clock(new Date(Date.now() + 2 * 3_600_000), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  await saveReminder(tokenB, {
    email: '',
    dailyEnabled: true,
    dailyTime: later,
    weeklyEnabled: true,
    weeklyDay: (weekdayHere + 1) % 7,
    weeklyTime: later,
  });
  r = await B('GET', '/email/status');
  check('an empty reminder address means the account email', r.data?.recipient === 'grace@example.com');

  const toGrace = () => sent.filter((mail) => String(mail.to).includes('grace@example.com')).length;
  let run = await checkReminders({ exact: true });
  check('the per-minute check leaves a reminder for a later time alone', run.daily === 0 && run.weekly === 0 && sent.length === 0);
  run = await checkReminders();
  check('a scheduled check leaves a reminder for a later time alone too', run.daily === 0 && run.weekly === 0 && sent.length === 0);

  // The current minute: a time that has already passed today.
  const timeIn = (zone, date) =>
    new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date);
  const pastMinute = timeIn(graceZone, new Date());
  await saveReminder(tokenB, { dailyTime: pastMinute });
  run = await checkReminders();
  check('a scheduled check sends the daily reminder once its time has passed', run.daily === 1 && run.weekly === 0 && toGrace() === 1);
  run = await checkReminders();
  check('a second run sends nothing twice', run.daily === 0 && run.weekly === 0 && toGrace() === 1);

  // The check the app itself runs on every refresh of the dashboard.
  const { sendDueReminders, sendDailyReminder } = await import('../src/services/scheduler.js');
  const { Settings: SettingsModel } = await import('../src/models/Settings.js');
  const { todayKey: todayKeyIn } = await import('../src/lib/dates.js');
  const graceId = (await B('GET', '/auth/me')).data?.id;
  const adaMe = (await api('GET', '/auth/me', undefined, adaAgain)).data;
  await saveReminder(adaAgain, { dailyEnabled: true, dailyTime: timeIn(adaMe?.timezone || 'UTC', new Date()) });
  const adaSent = () => sent.filter((mail) => String(mail.to).includes('ada2@example.com')).length;
  run = await sendDueReminders(adaMe?.id, { timezone: adaMe?.timezone || 'UTC' });
  check("the app's own check sends a reminder that is due", run.daily === 1 && adaSent() === 1);
  run = await sendDueReminders(adaMe?.id, { timezone: adaMe?.timezone || 'UTC' });
  check('and not a second one', run.daily === 0 && adaSent() === 1);

  // Checks arriving at the same moment (another tab, a scheduled job) must not double up.
  await SettingsModel.updateOne({ owner: graceId }, { $set: { lastDailyReminder: '' } });
  const graceSettings = await SettingsModel.findOne({ owner: graceId }).lean();
  const sendOptions = { timezone: graceZone, todayKey: todayKeyIn(graceZone) };
  const racing = await Promise.all([1, 2, 3].map(() => sendDailyReminder({ ...graceSettings, reminder: { ...graceSettings.reminder, email: 'grace@example.com' } }, sendOptions)));
  check('checks racing at the same moment send one email, not three', racing.filter((one) => one.sent).length === 1 && toGrace() === 2);

  await saveReminder(tokenB, { weeklyDay: weekdayHere, weeklyTime: pastMinute });
  run = await checkReminders();
  check('the weekly summary follows once its day of the week has come', run.weekly === 1 && toGrace() === 3);
  const ioRes = await fetch(`${BASE}/socket.io/?EIO=4&transport=polling`);
  check('real-time endpoint answers the handshake', ioRes.status === 200 && (await ioRes.text()).startsWith('0{'));

  r = await B('GET', '/health');
  check('no errors were raised on the server', !serverLog.includes('[error]'), serverLog.match(/.*\[error\].*/g)?.join(' | '));
} catch (err) {
  fatalError = err;
}

console.log(`\n${passed} passed, ${failed} failed`);
if (fatalError) console.error('\nSmoke test crashed:', fatalError.message);
if (failed || fatalError) console.error('\n--- server log ---\n' + serverLog);

child.kill();
try {
  await mongoose.connection.dropDatabase();
} catch (err) {
  console.error(`Could not drop the smoke database: ${err.message}`);
} finally {
  await mongoose.disconnect().catch(() => {});
}

process.exit(failed || fatalError ? 1 : 0);
