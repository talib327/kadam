"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Check, History, X } from "lucide-react";
import { Icon } from "./design/art";
import { Action, copy, link, primary, secondary } from "./design/ui";
import { update } from "@/lib/store";
import { formatDate, formatDurationMMSS, formatNumber, formatTimeIST, normalizeIndicDigits } from "@/lib/i18n/formatting";
import { elapsed, finishTimer, minutesOn } from "@/lib/movement";
import { ACTIVITIES, type Log, type Activity, type State } from "@/lib/types";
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
  const tr = copy(lang);
  const ms = useElapsed(timer);
  return (
    <div className="design mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#ccd8c9] bg-[#e8f0de] px-4 py-2">
      <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-green">
        <Icon name="clock" size={19}/>
        {messages[lang].activity[timer.activity]} · {timer.paused
          ? tr("Paused","रुका हुआ","ವಿರಾಮದಲ್ಲಿದೆ","বিরতি")
          : tr("In progress","जारी है","ನಡೆಯುತ್ತಿದೆ","চলছে")}
        <span className="tabular-nums">{formatDurationMMSS(ms,lang)}</span>
      </p>
      <Action onClick={open}>{tr("Open timer","टाइमर खोलें","ಟೈಮರ್ ತೆರೆಯಿರಿ","টাইমার খুলুন")}</Action>
    </div>
  );
}

export function Movement({ state, today, history }: { state: State; today: string; history: () => void }) {
  const [receipt, setReceipt] = useState<Log | null>(null);
  const { timer, lang } = state;
  const t = messages[lang],
    r = rooted[lang];
  const ms = useElapsed(timer);
  const tr = copy(lang);
  function finish() {
    let saved: Log | undefined;
    update(s => {
      const result = finishTimer(s, Date.now());
      saved = result.logs?.at(-1);
      return result;
    });
    if (saved) setReceipt(saved);
  }

  if (!timer) {
    const last = state.logs.at(-1);
    if (!receipt || receipt.at !== last?.at || receipt.activity !== last?.activity || !receipt.minutes) return null;
    return (
      <section className="mb-6 max-w-2xl rounded-[26px] bg-[#e8f0dd] p-6 sm:p-9" role="status">
        <span className="mb-4 grid size-14 place-items-center rounded-full bg-green text-white"><Icon name="check" size={28}/></span>
        <p className="text-sm font-bold text-green">{tr("Activity saved","गतिविधि सहेजी गई","ಚಟುವಟಿಕೆ ಉಳಿಸಲಾಗಿದೆ","কার্যকলাপ সংরক্ষিত")}</p>
        <h2 className="mt-1 font-display text-4xl font-semibold">{tr("Activity completed!","गतिविधि पूरी हुई!","ಚಟುವಟಿಕೆ ಪೂರ್ಣಗೊಂಡಿದೆ!","কার্যকলাপ সম্পন্ন!")}</h2>
        <p className="mt-3 font-bold">{t.activity[receipt.activity]} · {formatDate(receipt.date,lang)}</p>
        <p className="mt-2 font-display text-5xl font-semibold">{formatNumber(receipt.minutes,lang)} <span className="font-sans text-base text-muted">{r.min}</span></p>
        <div className="mt-6 flex flex-wrap gap-2">
          <button className={primary} onClick={() => { setReceipt(null); window.scrollTo(0,0); }}>{tr("Return to Today","आज पर लौटें","ಇಂದಿಗೆ ಹಿಂತಿರುಗಿ","আজকের পাতায় ফিরুন")}</button>
          <button className={secondary} onClick={history}>{tr("View history","इतिहास देखें","ಇತಿಹಾಸ ನೋಡಿ","ইতিহাস দেখুন")}</button>
        </div>
      </section>
    );
  }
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
    <section id="session-timer" tabIndex={-1} className="active-timer mb-6 grid max-w-5xl items-start gap-4 md:grid-cols-[1.35fr_1fr]" aria-label={r.timer}>
      <div className="relative isolate overflow-hidden rounded-[26px] bg-[#214a36] p-6 text-white sm:p-9">
        <div aria-hidden="true" className="pointer-events-none absolute -top-20 -right-28 -z-10 size-80 rounded-full border border-[#e1edbd]/25 shadow-[0_0_0_26px_#e1edbd14,0_0_0_54px_#e1edbd0e]"/>
        <p role="status" className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#152f24] px-3 py-1.5 text-sm font-bold text-[#ebf3d3]">
          <span className={`size-2 rounded-full ${timer.paused ? "bg-[#f2cc90]" : "bg-[#cce48d]"}`}/>
          {timer.paused ? copy(lang)("Paused","रुका हुआ","ವಿರಾಮದಲ್ಲಿದೆ","বিরতি") : copy(lang)("In progress","जारी है","ನಡೆಯುತ್ತಿದೆ","চলছে")}
        </p>
        <h2 className="font-display text-3xl font-semibold break-words sm:text-4xl">{t.activity[timer.activity]}</h2>
        <p className="mt-5 text-sm text-[#ebf3d3]">{copy(lang)("Elapsed time","बीता समय","ಕಳೆದ ಸಮಯ","অতিক্রান্ত সময়")}</p>
        <output className="font-display text-[clamp(2.5rem,8vw,6rem)] leading-none font-semibold tracking-tight tabular-nums" aria-live="off">{formatDurationMMSS(ms, lang)}</output>
        {date !== today && <p>{date}</p>}
        <div className="mt-7 flex flex-wrap gap-2">
        <button className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#e4edb7] px-4 text-[15px] font-bold text-[#203725]" onClick={toggle}><Icon name={timer.paused ? "play" : "clock"} size={17}/>{timer.paused ? t.exercise.resume : t.exercise.pause}</button>
        <button className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/70 bg-[#193a2a] px-4 font-bold text-white hover:bg-[#2c563f]" onClick={finish}>
          <Check size={20} />
          {r.finish}
        </button>
        </div>
        <button className="mt-2 min-h-11 text-sm font-bold text-white underline underline-offset-4" onClick={() => update(() => ({ timer: undefined }))}>{r.cancel}</button>
      </div>
      <div className="rounded-[23px] border border-line bg-white p-5">
        <h3 className="flex items-center gap-2 font-bold"><Icon name="target"/>{r.movement}</h3>
        <p className="mt-3 mb-5 border-b border-line pb-4 font-display text-4xl font-semibold">
          {formatNumber(minutesOn(state.logs,today),lang)} <span className="font-sans text-base text-muted">{r.min}</span>
        </p>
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
  const t = messages[state.lang], r = rooted[state.lang];
  const entries = state.logs
    .map((l, i) => ({ ...l, i }))
    .filter((l) => l.date === today)
    .reverse();
  return (
    <>
      <div className="mt-2 flex flex-wrap items-center gap-x-5">
        <Action onClick={history}>{copy(state.lang)("Activity history","गतिविधि का इतिहास","ಚಟುವಟಿಕೆಯ ಇತಿಹಾಸ","কার্যকলাপের ইতিহাস")}</Action>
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
            <span>{l.minutes ? formatNumber(l.minutes, state.lang) + " " + r.min : t.done}</span>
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
          const activity = new FormData(event.currentTarget).get("activity") as Activity;
          if (!state.activities.includes(activity)) return;
          update(s => s.timer ? {} : {timer:{ activity, date:today, elapsed:0, started:Date.now(), paused:false }});
          closeChoose();
          document.getElementById("activity-list")?.scrollIntoView({block:"start"});
        }}>
          <label>{r.choose}
            <select name="activity">{state.activities.map(a => <option key={a} value={a}>{t.activity[a]}</option>)}</select>
          </label>
          <button className={primary}>{r.start}<Icon name="arrow" size={17}/></button>
        </form>
      </Sheet>}
      {manual && <ManualEntry state={state} today={today} close={() => setManual(false)}/>}
    </>
  );
}

export function ManualEntry({state,today,close}: {state: State; today: string; close: () => void}) {
  const t = messages[state.lang], r = rooted[state.lang];
  return (
    <Sheet closeLabel={r.cancel} title={r.manual} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const activity = data.get("activity") as Activity,
            minutes = Number(normalizeIndicDigits(String(data.get("minutes") ?? "").trim()));
          if (
            !ACTIVITIES.includes(activity) ||
            !Number.isInteger(minutes) ||
            minutes < 1 ||
            minutes > 180
          )
            return;
          update((s) => ({ logs: [...s.logs, { activity, date: today, minutes, at: Date.now() }] }));
          close();
        }}
      >
        <p className="text-sm text-muted">
          {copy(state.lang)("Record an activity you’ve already completed.", "पूरी की गई गतिविधि दर्ज करें।", "ಈಗಾಗಲೇ ಮುಗಿಸಿದ ಚಟುವಟಿಕೆಯನ್ನು ದಾಖಲಿಸಿ.", "ইতিমধ্যে সম্পন্ন করা কার্যকলাপ লিখুন।")}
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
          {copy(state.lang)("Minutes spent","लगाए गए मिनट","ಕಳೆದ ನಿಮಿಷಗಳು","কত মিনিট সময় লেগেছে")}
          <input type="number" name="minutes" min="1" max="180" required inputMode="numeric" />
        </label>
        <button className="primary">{t.save}</button>
      </form>
    </Sheet>
  );
}
