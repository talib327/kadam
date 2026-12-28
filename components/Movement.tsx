"use client";
import { getBundle } from "@/lib/i18n/loadMessages";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Check, Footprints, History, X } from "lucide-react";
import { Icon } from "./design/art";
import { Action, designText, link, primary, secondary } from "./design/ui";
import { MoveRing } from "./MoveRing";
import { update } from "@/lib/store";
import { formatDate, formatDurationMMSS, formatNumber, formatTimeIST, parseDurationMinutes } from "@/lib/i18n/formatting";
import {
  countdownSecondsLeft,
  elapsed,
  finishTimer,
  getDailyGoalMinutes,
  isInCountdown,
  minutesOn,
  remainingTargetMs,
} from "@/lib/movement";
import { useSteps } from "@/lib/useSteps";
import { ACTIVITIES, type Log, type Activity, type State } from "@/lib/types";
import { BATCH4_MESSAGES } from "@/messages/batch4";
import { recovery } from "@/messages/recovery";

const DOUBLE_TAP_MS = 800;


export function Sheet({
  title,
  close,
  children,
  closeLabel,
}: {
  title: string;
  closeLabel: string;
  close: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog className="legacy kadam-sheet" ref={ref} aria-labelledby={titleId} onCancel={close}>
      <div className="flex items-center justify-between gap-2">
        <h2 id={titleId}>{title}</h2>
        <button type="button" onClick={close} aria-label={closeLabel}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}

type ActiveTimer = NonNullable<State["timer"]>;

function useElapsed(timer: ActiveTimer | undefined) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!timer || timer.paused) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [timer]);
  return timer ? Math.min(10800000, elapsed(timer, now)) : 0;
}

export function TimerBanner({ timer, lang, open }: {
  timer: ActiveTimer;
  lang: State["lang"];
  open: () => void;
}) {
  const d = designText(lang);
  const ms = useElapsed(timer);
  return (
    <div className="design mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#ccd8c9] bg-[#e8f0de] px-4 py-2">
      <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-green">
        <Icon name="clock" size={19}/>
        {getBundle(lang).messages.activity[timer.activity]} · {timer.paused ? d.paused : d.inProgress}
        <span className="tabular-nums">{formatDurationMMSS(ms,lang)}</span>
      </p>
      <Action onClick={open}>{d.openTimer}</Action>
    </div>
  );
}

export function Movement({ state, today, history }: { state: State; today: string; history: () => void }) {
  const [receipt, setReceipt] = useState<Log | null>(null);
  const [stepOptIn, setStepOptIn] = useState(false);
  const [now, setNow] = useState(Date.now);
  const lastActionRef = useRef(0);
  const finishingRef = useRef(false);
  const { timer, lang } = state;
  const t = getBundle(lang).messages,
    r = getBundle(lang).rooted;
  const countdownActive = timer ? isInCountdown(timer, now) : false;
  const ms = timer ? Math.min(10800000, elapsed(timer, now)) : 0;
  const leftMs = timer ? remainingTargetMs(timer, now) : null;
  const dailyGoal = getDailyGoalMinutes(state);
  const d = designText(lang);
  const b4 = BATCH4_MESSAGES[lang];
  const steps = useSteps(Boolean(timer && timer.activity === "walk" && !timer.paused && !countdownActive), stepOptIn, timer?.started);

  useEffect(() => {
    if (!timer || timer.paused) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), countdownActive ? 150 : 1000);
    return () => window.clearInterval(id);
  }, [timer, countdownActive]);

  // Best-effort screen wake lock while timer is running (released on pause/unmount).
  useEffect(() => {
    if (!timer || timer.paused) return;
    let lock: WakeLockSentinel | undefined;
    let released = false;
    const hold = async () => {
      if (document.visibilityState !== "visible") return;
      lock = await navigator.wakeLock?.request("screen").catch(() => undefined);
      if (released) void lock?.release();
    };
    void hold();
    document.addEventListener("visibilitychange", hold);
    return () => {
      released = true;
      document.removeEventListener("visibilitychange", hold);
      void lock?.release();
    };
  }, [timer?.paused, Boolean(timer)]);

  function finish() {
    if (finishingRef.current || Date.now() - lastActionRef.current < DOUBLE_TAP_MS) return;
    finishingRef.current = true;
    lastActionRef.current = Date.now();
    const expectedStarted = timer?.started;
    steps.flushRef.current();
    let saved: Log | undefined;
    const committed = update(s => {
      const result = finishTimer(s, Date.now(), expectedStarted);
      saved = result.logs?.at(-1);
      return result;
    });
    finishingRef.current = false;
    setStepOptIn(false);
    if (committed && saved) setReceipt(saved);
  }

  function cancelTimer() {
    if (Date.now() - lastActionRef.current < DOUBLE_TAP_MS) return;
    lastActionRef.current = Date.now();
    setStepOptIn(false);
    update(() => ({ timer: undefined }));
  }

  if (!timer) {
    const last = state.logs.at(-1);
    if (!receipt || receipt.at !== last?.at || receipt.activity !== last?.activity || !receipt.minutes) return null;
    return (
      <section className="mb-6 max-w-2xl rounded-[26px] bg-[#e8f0dd] p-6 sm:p-9" role="status">
        <span className="mb-4 grid size-14 place-items-center rounded-full bg-green text-white"><Icon name="check" size={28}/></span>
        <p className="text-sm font-bold text-green">{d.activitySaved}</p>
        <h2 className="mt-1 font-display text-4xl font-semibold">{d.activityCompleted}</h2>
        <p className="mt-3 font-bold">{t.activity[receipt.activity]} · {formatDate(receipt.date,lang)}</p>
        <p className="mt-2 font-display text-5xl font-semibold">{formatNumber(receipt.minutes,lang)} <span className="font-sans text-base text-muted">{r.min}</span></p>
        {receipt.steps !== undefined && receipt.steps > 0 && (
          <div className="mt-3 flex flex-wrap gap-4 text-sm font-semibold text-green" data-walk-result>
            <span><Footprints size={16} aria-hidden className="mr-1 inline" />{b4.stepsEstimated(formatNumber(receipt.steps, lang))}</span>
            {receipt.pace !== undefined ? (
              <span>{b4.paceLabel(formatNumber(receipt.pace, lang))}</span>
            ) : (
              <span className="text-muted">{b4.paceUnavailable}</span>
            )}
          </div>
        )}
        <div className="mt-4">
          <MoveRing minutes={minutesOn(state.logs, today)} goal={dailyGoal} lang={lang} unitLabel={r.min} compact />
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <button className={primary} onClick={() => { setReceipt(null); window.scrollTo(0,0); }}>{d.returnToToday}</button>
          <button className={secondary} onClick={history}>{d.viewHistory}</button>
        </div>
      </section>
    );
  }
  const date = timer.date;
  const countLeft = countdownSecondsLeft(timer, now);
  if (countdownActive && countLeft > 0) {
    return (
      <section id="session-timer" tabIndex={-1} className="mb-6 grid max-w-2xl gap-4 rounded-[26px] bg-[#214a36] p-8 text-center text-white" aria-label={b4.countdownLabel}>
        <h2 className="font-display text-3xl font-semibold">{t.activity[timer.activity]}</h2>
        <p className="font-display text-[clamp(4rem,16vw,7rem)] leading-none font-bold tabular-nums" role="timer" aria-live="assertive">
          {formatNumber(countLeft, lang)}
        </p>
        <p className="text-sm text-[#e4edb7]">{b4.countdownHint}</p>
        <button type="button" className="mx-auto min-h-12 rounded-xl border border-white/70 bg-[#193a2a] px-6 font-bold text-white" onClick={cancelTimer}>
          {r.cancel}
        </button>
      </section>
    );
  }
  const toggle = () => {
    if (Date.now() - lastActionRef.current < 300) return;
    lastActionRef.current = Date.now();
    steps.flushRef.current();
    update((s) =>
      s.timer
        ? {
            timer: {
              ...s.timer,
              started: Date.now(),
              elapsed: elapsed(s.timer, Date.now()),
              paused: !s.timer.paused,
            },
          }
        : {},
    );
  };
  return (
    <section id="session-timer" tabIndex={-1} className="active-timer mb-6 grid max-w-5xl items-start gap-4 md:grid-cols-[1.35fr_1fr]" aria-label={r.timer}>
      <div className="relative isolate overflow-hidden rounded-[26px] bg-[#214a36] p-6 text-white sm:p-9">
        <div aria-hidden="true" className="pointer-events-none absolute -top-20 -right-28 -z-10 size-80 rounded-full border border-[#e1edbd]/25 shadow-[0_0_0_26px_#e1edbd14,0_0_0_54px_#e1edbd0e]"/>
        <p role="status" className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#152f24] px-3 py-1.5 text-sm font-bold text-[#ebf3d3]">
          <span className={`size-2 rounded-full ${timer.paused ? "bg-[#f2cc90]" : "bg-[#cce48d]"}`}/>
          {timer.paused ? d.paused : d.inProgress}
        </p>
        <h2 className="font-display text-3xl font-semibold break-words sm:text-4xl">{t.activity[timer.activity]}</h2>
        <p className="mt-5 text-sm text-[#ebf3d3]">{d.elapsedTime}</p>
        <output className="font-display text-[clamp(2.5rem,8vw,6rem)] leading-none font-semibold tracking-tight tabular-nums" aria-live="off">{formatDurationMMSS(ms, lang)}</output>
        {leftMs !== null && (
          <p className="mt-2 text-sm font-semibold text-[#e4edb7]" role="status">
            {leftMs > 0
              ? b4.targetRemaining(formatDurationMMSS(leftMs, lang))
              : b4.targetReached}
          </p>
        )}
        {timer.activity === "walk" && (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            {timer.walk && (
              <span className="rounded-full bg-[#152f24] px-3 py-1 font-bold text-[#ebf3d3]" data-live-steps>
                <Footprints size={14} aria-hidden className="mr-1 inline" />
                {b4.stepsEstimated(formatNumber(timer.walk.steps, lang))}
              </span>
            )}
            {!stepOptIn && (
              <button
                type="button"
                className="min-h-10 rounded-xl border border-white/60 bg-[#193a2a] px-3 text-xs font-bold text-white"
                onClick={async () => {
                  setStepOptIn(true);
                  await steps.enableWithPermission();
                }}
              >
                {b4.enableStepsBtn}
              </button>
            )}
            {stepOptIn && steps.status === "denied" && (
              <span className="text-xs text-[#f2cc90]">{b4.stepsDenied}</span>
            )}
            {stepOptIn && steps.status === "unsupported" && (
              <span className="text-xs text-[#f2cc90]">{b4.stepsUnsupported}</span>
            )}
          </div>
        )}
        {date !== today && <p>{date}</p>}
        <div className="mt-7 flex flex-wrap gap-2">
        <button className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#e4edb7] px-4 text-[15px] font-bold text-[#203725]" onClick={toggle}><Icon name={timer.paused ? "play" : "clock"} size={17}/>{timer.paused ? t.exercise.resume : t.exercise.pause}</button>
        <button className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/70 bg-[#193a2a] px-4 font-bold text-white hover:bg-[#2c563f]" onClick={finish}>
          <Check size={20} />
          {r.finish}
        </button>
        </div>
        <button className="mt-2 min-h-11 text-sm font-bold text-white underline underline-offset-4" onClick={cancelTimer}>{r.cancel}</button>
      </div>
      <div className="rounded-[23px] border border-line bg-white p-5">
        <h3 className="flex items-center gap-2 font-bold"><Icon name="target"/>{r.movement}</h3>
        <div className="mt-3 mb-5 border-b border-line pb-4">
          <MoveRing
            minutes={minutesOn(state.logs, today) + Math.floor(ms / 60_000)}
            goal={dailyGoal}
            lang={lang}
            unitLabel={r.min}
            compact
          />
        </div>
        <button className={secondary}
          onClick={() =>
            update(() => ({
              timer: { ...timer, date: today, started: Date.now(), elapsed: 0, paused: true },
            }))
          }
        >
          {r.reset}
        </button>
      </div>
    </section>
  );
}

type DiaryProps = {
  state: State;
  today: string;
  yesterday: () => void;
  history: () => void;
  manual: boolean;
  setManual: (open: boolean) => void;
  choose: boolean;
  closeChoose: () => void;
};

export function Diary({ state, today, yesterday, history, manual, setManual, choose, closeChoose }: DiaryProps) {
  const t = getBundle(state.lang).messages, r = getBundle(state.lang).rooted;
  const b4 = BATCH4_MESSAGES[state.lang];
  const entries = state.logs
    .map((l, i) => ({ ...l, i }))
    .filter((l) => l.date === today)
    .reverse();
  return (
    <>
      <div className="mt-2 flex flex-wrap items-center gap-x-5">
        <Action onClick={history}>{designText(state.lang).activityHistory}</Action>
        <button className={link} onClick={yesterday}>
          <History />
          {t.forgot}
        </button>
      </div>
      <details className="diary text-sm">
        <summary className={link}>{r.history}<Icon name="down" size={16}/></summary>
        {!entries.length && <p>{r.empty}</p>}
        {entries.map((l) => (
          <div className="entry flex flex-wrap items-center justify-between gap-2 border-t border-line py-3" key={l.i}>
            <Check size={22} aria-hidden />
            <strong>{t.activity[l.activity]}</strong>
            {l.at && (
              <time>
                {formatTimeIST(l.at, state.lang)}
              </time>
            )}
            <span>
              {l.minutes ? formatNumber(l.minutes, state.lang) + " " + r.min : t.done}
              {l.steps !== undefined && l.steps > 0 ? ` · ${b4.stepsEstimated(formatNumber(l.steps, state.lang))}` : ""}
            </span>
            {!state.activities.includes(l.activity) &&
              entries.find((e) => e.activity === l.activity)?.i === l.i && (
                <button
                  aria-label={t.undo + " " + t.activity[l.activity]}
                  onClick={() => update((s) => ({ logs: s.logs.filter((_, i) => i !== l.i) }))}
                >
                  {t.undo}
                </button>
              )}
          </div>
        ))}
      </details>
      {choose && <Sheet title={r.timer} closeLabel={r.cancel} close={closeChoose}>
        <form onSubmit={event => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const activity = form.get("activity") as Activity;
          const rawTarget = Number(form.get("targetMinutes") ?? 0);
          const targetMinutes = rawTarget > 0 ? rawTarget : undefined;
          const useCountdown = form.get("countdown") === "on";
          if (!state.activities.includes(activity)) return;
          const now = Date.now();
          const countdownEndsAt = useCountdown ? now + 3_000 : undefined;
          const saved = update(s =>
            s.timer
              ? {}
              : {
                  timer: {
                    activity,
                    date: today,
                    elapsed: 0,
                    started: now,
                    paused: false,
                    ...(countdownEndsAt ? { countdownEndsAt } : {}),
                    ...(targetMinutes ? { targetMinutes } : {}),
                  },
                },
          );
          if (!saved) return;
          closeChoose();
          document.getElementById("activity-list")?.scrollIntoView({block:"start"});
        }}>
          <label>{r.choose}
            <select name="activity">{state.activities.map(a => <option key={a} value={a}>{t.activity[a]}</option>)}</select>
          </label>
          <label>{b4.targetDurationLabel}
            <select name="targetMinutes" defaultValue="0">
              <option value="0">{b4.openEndedLabel}</option>
              <option value="10">{formatNumber(10, state.lang)} {r.min}</option>
              <option value="15">{formatNumber(15, state.lang)} {r.min}</option>
              <option value="20">{formatNumber(20, state.lang)} {r.min}</option>
              <option value="30">{formatNumber(30, state.lang)} {r.min}</option>
            </select>
          </label>
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
            <input type="checkbox" name="countdown" defaultChecked />
            {b4.countdownToggleLabel}
          </label>
          <button className={primary}>{r.start}<Icon name="arrow" size={17}/></button>
        </form>
      </Sheet>}
      {manual && <ManualEntry state={state} today={today} close={() => setManual(false)}/>}
    </>
  );
}

export function ManualEntry({state,today,close}: {state: State; today: string; close: () => void}) {
  const t = getBundle(state.lang).messages, r = getBundle(state.lang).rooted;
  const [invalid, setInvalid] = useState(false);
  const errorId = useId();
  return (
    <Sheet closeLabel={r.cancel} title={r.manual} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const activity = data.get("activity") as Activity,
            minutes = parseDurationMinutes(String(data.get("minutes") ?? ""));
          if (!ACTIVITIES.includes(activity)) return;
          if (minutes === null) {
            setInvalid(true);
            e.currentTarget.querySelector("input")?.focus();
            return;
          }
          const saved = update((s) => ({ logs: [...s.logs, { activity, date: today, minutes, at: Date.now() }] }));
          if (saved) close();
        }}
      >
        <p className="text-sm text-muted">
          {designText(state.lang).manualHint}
        </p>
        <label>
          {r.choose}
          <select name="activity" defaultValue={state.activities[0]}>
            {ACTIVITIES.map((a) => (
              <option key={a} value={a}>
                {t.activity[a]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {designText(state.lang).minutesSpent}
          <input type="text" name="minutes" inputMode="numeric" aria-required="true"
            aria-invalid={invalid} aria-describedby={invalid ? errorId : undefined}
            onChange={() => setInvalid(false)} />
        </label>
        {invalid && <p role="alert" id={errorId}>{recovery[state.lang][4]}</p>}
        <button className="primary">{t.save}</button>
      </form>
    </Sheet>
  );
}
