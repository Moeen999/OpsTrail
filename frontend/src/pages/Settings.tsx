import { useState, type FormEvent } from 'react';
import { Check, Mail, Send, TriangleAlert } from 'lucide-react';
import { Button, Card, Field, Input, QueryView, Select, Skeleton, Toggle, optionClass } from '../components/ui';
import { useSaveSettings, useSendEmail } from '../hooks/actions';
import { useEmailStatus, useSettings } from '../hooks/queries';
import { WEEKDAYS } from '../lib/format';
import { toast } from '../lib/toast';
import type { Settings } from '../types';

const SMTP_EXAMPLE = `SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=you@gmail.com
SMTP_PASS=your-app-password
EMAIL_FROM="DevOps Tracker" <you@gmail.com>`;

export default function SettingsPage() {
  const settingsQuery = useSettings();
  return (
    <QueryView query={settingsQuery} skeleton={<Skeleton className="h-96" />}>
      {(saved) => <SettingsForm saved={saved} />}
    </QueryView>
  );
}

function SettingsForm({ saved }: { saved: Settings }) {
  const save = useSaveSettings();
  const send = useSendEmail();
  const { data: email, error: emailError } = useEmailStatus();

  const [journeyTitle, setJourneyTitle] = useState(saved.journeyTitle);
  const [startDate, setStartDate] = useState(saved.startDate ?? '');
  const [goal, setGoal] = useState(String(saved.dailyGoalMinutes));
  const [emailAddress, setEmailAddress] = useState(saved.reminder.email);
  const [dailyEnabled, setDailyEnabled] = useState(saved.reminder.dailyEnabled);
  const [dailyTime, setDailyTime] = useState(saved.reminder.dailyTime);
  const [weeklyEnabled, setWeeklyEnabled] = useState(saved.reminder.weeklyEnabled);
  const [weeklyDay, setWeeklyDay] = useState(String(saved.reminder.weeklyDay));
  const [weeklyTime, setWeeklyTime] = useState(saved.reminder.weeklyTime);

  const configured = email?.configured ?? saved.emailConfigured;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    save.mutate({
      journeyTitle: journeyTitle.trim(),
      startDate: startDate || null,
      dailyGoalMinutes: Number(goal),
      reminder: {
        email: emailAddress.trim(),
        dailyEnabled,
        dailyTime,
        weeklyEnabled,
        weeklyDay: Number(weeklyDay),
        weeklyTime,
      },
    });
  };

  const sendNow = (kind: 'test' | 'daily' | 'weekly', label: string) =>
    send.mutate(kind, {
      onSuccess: (result) => toast(`${label} sent${result.to ? ` to ${result.to}` : ''}`, 'info'),
    });

  const goalHours = Number(goal) / 60;

  return (
    <form onSubmit={submit} className="space-y-6">
      <Card title="Journey">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Journey title">
            <Input value={journeyTitle} onChange={(event) => setJourneyTitle(event.target.value)} required maxLength={80} />
          </Field>
          <Field label="Day 1" hint="Changing the start date re-lays every module in the plan.">
            <Input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
          </Field>
          <Field
            label="Daily goal (minutes)"
            hint={Number.isFinite(goalHours) && goalHours > 0 ? `${goalHours} hours a day` : 'Between 10 and 1440 minutes'}
          >
            <Input type="number" min={10} max={1440} step={5} value={goal} onChange={(event) => setGoal(event.target.value)} required />
          </Field>
        </div>
      </Card>

      <Card
        title={
          <span className="flex items-center gap-2">
            <Mail className="size-4 text-cyan-300" />
            Email reminders
          </span>
        }
      >
        {configured ? (
          <div className="mb-5 flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-100">
            <Check className="mt-0.5 size-4 shrink-0 text-emerald-300" />
            <span>
              Email is ready. Messages go out through <span className="font-mono">{email?.host}:{email?.port}</span>
              {email?.from ? ` from ${email.from}` : ''}.
            </span>
          </div>
        ) : (
          <div className="mb-5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">
            <p className="flex items-center gap-2 font-medium">
              <TriangleAlert className="size-4 shrink-0 text-amber-300" />
              Email is not set up yet
            </p>
            <p className="mt-2 text-amber-100/80">
              Add these lines to <span className="font-mono">backend/.env</span>, then restart the backend. For Gmail, the
              password must be an App Password.
            </p>
            <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-950/80 p-3 font-mono text-xs leading-6 text-slate-300">
              {SMTP_EXAMPLE}
            </pre>
          </div>
        )}
        {emailError && <p className="mb-4 text-xs text-rose-300">Could not read the email setup: {emailError.message}</p>}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Send reminders to" hint="Leave empty to use your account email." className="sm:col-span-2">
            <Input
              type="email"
              value={emailAddress}
              onChange={(event) => setEmailAddress(event.target.value)}
              placeholder="you@example.com"
            />
          </Field>

          <div className="rounded-lg border border-slate-800 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium">Daily reminder</p>
                <p className="text-xs text-slate-500">Only sent when the day's goal is not met yet.</p>
              </div>
              <Toggle checked={dailyEnabled} onChange={setDailyEnabled} label="Daily reminder" />
            </div>
            <Field label="Time" className="mt-3">
              <Input type="time" value={dailyTime} onChange={(event) => setDailyTime(event.target.value)} disabled={!dailyEnabled} />
            </Field>
          </div>

          <div className="rounded-lg border border-slate-800 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium">Weekly summary</p>
                <p className="text-xs text-slate-500">Progress, streaks, finished topics and blockers.</p>
              </div>
              <Toggle checked={weeklyEnabled} onChange={setWeeklyEnabled} label="Weekly summary" />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Field label="Day">
                <Select value={weeklyDay} onChange={(event) => setWeeklyDay(event.target.value)} disabled={!weeklyEnabled}>
                  {WEEKDAYS.map((day, index) => (
                    <option key={day} value={index} className={optionClass}>
                      {day}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Time">
                <Input
                  type="time"
                  value={weeklyTime}
                  onChange={(event) => setWeeklyTime(event.target.value)}
                  disabled={!weeklyEnabled}
                />
              </Field>
            </div>
          </div>

          <p className="text-xs leading-5 text-slate-500 sm:col-span-2">
            Times are in your time zone. On serverless hosting such as Vercel, reminders are checked once a day, so they
            arrive at that hour instead of the exact time you pick.
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-5">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" size="sm" disabled={!configured || send.isPending} onClick={() => sendNow('test', 'Test email')}>
              <Send className="size-3.5" />
              Send test email
            </Button>
            <Button type="button" variant="secondary" size="sm" disabled={!configured || send.isPending} onClick={() => sendNow('daily', 'Daily reminder')}>
              Send daily reminder now
            </Button>
            <Button type="button" variant="secondary" size="sm" disabled={!configured || send.isPending} onClick={() => sendNow('weekly', 'Weekly summary')}>
              Send weekly summary now
            </Button>
          </div>
          <Button type="submit" disabled={save.isPending}>
            <Check className="size-4" />
            {save.isPending ? 'Saving…' : 'Save settings'}
          </Button>
        </div>
      </Card>

    </form>
  );
}
