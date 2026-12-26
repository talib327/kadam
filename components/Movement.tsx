"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, CirclePlus, History, X } from "lucide-react";
import { update } from "@/lib/store";
import { elapsed, finishTimer } from "@/lib/movement";
import { ACTIVITIES, type Activity, type State } from "@/lib/types";
import { messages } from "@/messages";
import { rooted } from "@/messages/rooted";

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
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby="sheet-title" onCancel={close}>
      <div className="flex items-center justify-between gap-2">
        <h2 id="sheet-title">{title}</h2>
        <button type="button" onClick={close} aria-label={closeLabel}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function Movement({ state, today }: { state: State; today: string }) {
  const { timer, lang } = state;
  const t = messages[lang],
    r = rooted[lang];
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!timer || timer.paused) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [timer]);
  if (!timer) return null;
  const ms = Math.min(10800000, elapsed(timer, now));
  const date = timer.date;
  const toggle = () =>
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
  return (
    <section className="active-timer" aria-label={r.timer}>
      <h2>{t.activity[timer.activity]}</h2>
      <output aria-live="off">
        {Math.floor(ms / 60000)}:{String(Math.floor(ms / 1000) % 60).padStart(2, "0")}
      </output>
      {date !== today && <p>{date}</p>}
      <div className="timer-actions">
        <button onClick={toggle}>{timer.paused ? t.exercise.resume : t.exercise.pause}</button>
        <button onClick={() => update((s) => finishTimer(s, Date.now()))}>
          <Check size={20} />
          {r.finish}
        </button>
        <button
          onClick={() =>
            update(() => ({
              timer: { ...timer, date: today, started: Date.now(), elapsed: 0, paused: true },
            }))
          }
        >
          {r.reset}
        </button>
        <button onClick={() => update(() => ({ timer: undefined }))}>{r.cancel}</button>
      </div>
    </section>
  );
}

export function Diary({ state, today, yesterday }: { state: State; today: string; yesterday: () => void }) {
  const t = messages[state.lang],
    r = rooted[state.lang];
  const [manual, setManual] = useState(false);
  const entries = state.logs
    .map((l, i) => ({ ...l, i }))
    .filter((l) => l.date === today)
    .reverse();
  return (
    <>
      <div className="diary-actions">
        <button onClick={() => setManual(true)}>
          <CirclePlus />
          {r.manual}
        </button>
        <button onClick={yesterday}>
          <History />
          {t.forgot}
        </button>
      </div>
      <section className="paper diary">
        <h2>{r.history}</h2>
        {!entries.length && <p>{r.empty}</p>}
        {entries.map((l) => (
          <div className="entry" key={l.i}>
            <Check size={22} aria-hidden />
            <strong>{t.activity[l.activity]}</strong>
            {l.at && (
              <time>
                {new Date(l.at).toLocaleTimeString(state.lang + "-IN", {
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: "Asia/Kolkata",
                })}
              </time>
            )}
            <span>{l.minutes ? l.minutes + " " + r.min : t.done}</span>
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
      </section>
      {manual && (
        <Sheet closeLabel={r.cancel} title={r.manual} close={() => setManual(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const activity = data.get("activity") as Activity,
                minutes = Number(data.get("minutes"));
              if (
                !ACTIVITIES.includes(activity) ||
                !Number.isInteger(minutes) ||
                minutes < 1 ||
                minutes > 180
              )
                return;
              update((s) => ({ logs: [...s.logs, { activity, date: today, minutes, at: Date.now() }] }));
              setManual(false);
            }}
          >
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
              {r.min}
              <input type="number" name="minutes" min="1" max="180" required inputMode="numeric" />
            </label>
            <button className="primary">{t.save}</button>
          </form>
        </Sheet>
      )}
    </>
  );
}
