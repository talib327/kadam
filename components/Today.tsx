"use client";

import { useRef, useState } from "react";
import { activeDateSet, sortActivitiesWalkFirst, totalActiveDays } from "@/lib/dailyStreak";
import { getNewlyReachedStage } from "@/lib/garden/growth";
import { formatDate, formatNumber } from "@/lib/i18n/formatting";
import { update } from "@/lib/store";
import { addDays, addLog } from "@/lib/streak";
import type { Activity, Log, State } from "@/lib/types";
import { messages, type Messages } from "@/messages";
import type { Screen } from "./BottomNav";
import { GroupArt, Icon as Glyph } from "./design/art";
import { Action, SectionTitle, copy, link, panel, primary, secondary } from "./design/ui";
import { Movement, Diary } from "./Movement";
import { minutesOn, removeLatest } from "@/lib/movement";
import { rooted } from "@/messages/rooted";
import { DailyStreak } from "./DailyStreak";
import { VirtualPlant, type PlantFeedback } from "./garden/VirtualPlant";
import { WelcomeSpeaker } from "./WelcomeSpeaker";
import { Heading } from "./Heading";


/** Undo appears under the finger that just tapped, so a double tap must not trigger it. */
const DOUBLE_TAP_MS = 800;

type Props = { state: State; today: string; go: (tab: Screen) => void; history: () => void };

export function Today({ state, today, go, history }: Props) {
  const tr = copy(state.lang);
  const [manual, setManual] = useState(false);
  const [choose, setChoose] = useState(false);
  const r = rooted[state.lang];
  const [showYesterday, setShowYesterday] = useState(false);
  const [lastWeek, setLastWeek] = useState(false);
  const [feedback, setFeedback] = useState<PlantFeedback>(null);
  const feedbackId = useRef(0);
  const t = messages[state.lang];

  const active = activeDateSet(state.logs, today);
  const hasLoggedToday = active.has(today);
  const hasPriorActivity = active.size > (hasLoggedToday ? 1 : 0);

  function handleLogged(prevLogs: Log[], nextLogs: Log[], date: string) {
    if (date !== today && new Date(today).getUTCDay() === 1) setLastWeek(true);
    const prevActive = activeDateSet(prevLogs, today);
    const nextActive = activeDateSet(nextLogs, today);
    // Additional activities on the same date never trigger repeated growth rewards.
    if (prevActive.has(date) || !nextActive.has(date)) return;

    const prevTotal = totalActiveDays(prevLogs, today);
    const nextTotal = totalActiveDays(nextLogs, today);
    const newStage = getNewlyReachedStage(prevTotal, nextTotal);
    const id = ++feedbackId.current;

    if (newStage) {
      setFeedback({ kind: "stage", stage: newStage, id });
    } else if (date === today || date === addDays(today, -1)) {
      setFeedback({ kind: "watered", id });
    }
  }

  function handleRemoved(nextLogs: Log[], date: string) {
    if (date === today && !activeDateSet(nextLogs, today).has(today)) {
      setFeedback(null);
    }
  }

  if (showYesterday) {
    return (
      <main className="design grid gap-5">
        <button type="button" className={link+" justify-self-start"} onClick={() => setShowYesterday(false)}>
          {t.back}
        </button>
        <Heading className="font-display text-4xl font-semibold">{t.yesterdayTitle}</Heading>
        <ActivityButtons
          state={state}
          date={addDays(today, -1)}
          today={today}
          t={t}
          onLogged={handleLogged}
          onRemoved={handleRemoved}
        />
        {lastWeek && <p role="status">{rooted[state.lang].last}</p>}
        <button type="button" className={primary+" justify-self-start"} onClick={() => setShowYesterday(false)}>
          {t.save}
        </button>
      </main>
    );
  }

  return (
    <main className="design home-screen">
      <header className="relative isolate flex min-h-[272px] items-center overflow-hidden rounded-[25px] bg-[#183628] p-6 text-white sm:min-h-[290px] sm:p-9 lg:p-10">
        <img src="/kadam-park.webp" alt="" className="absolute inset-0 -z-20 h-full w-full object-cover object-[64%_48%] sm:object-[center_46%]"/>
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#10281ff2_0%,#10281fd4_50%,#10281f66_100%)] sm:bg-[linear-gradient(90deg,#0c2019eb_0%,#0c2019ad_40%,#0c201900_78%)]"/>
        <div className="min-w-0 max-w-[570px]">
          <time dateTime={today} className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#e6efbb]/35 bg-[#1f392c] px-3 py-1.5 text-xs font-bold tracking-[.105em] text-[#e6efbb] uppercase">
            <Glyph name="sun" size={15}/>{formatDate(today,state.lang,{weekday:"long",month:"long",day:"numeric"})}
          </time>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <Heading className="min-w-0 font-display text-[clamp(2rem,4vw,3.65rem)] leading-[1.08] font-semibold break-words tracking-[-.04em]">{t.greeting(state.name)}</Heading>
            <WelcomeSpeaker lang={state.lang} enabled={state.voiceGreeting === true} />
          </div>
          <p className="mt-3 max-w-[370px] text-base leading-relaxed text-[#f0f4e9]">
            {tr("Every little step counts. Let’s make today a good day to move.", "हर छोटा कदम मायने रखता है। आइए, आज थोड़ा चलें।", "ಪ್ರತಿ ಪುಟ್ಟ ಹೆಜ್ಜೆಯೂ ಮುಖ್ಯ. ಇಂದು ಸ್ವಲ್ಪ ಚಲಿಸೋಣ.", "প্রতিটি ছোট পদক্ষেপ গুরুত্বপূর্ণ। চলুন আজ একটু নড়াচড়া করি।")}
          </p>
          <button onClick={() => setManual(true)} aria-label={r.manual} className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#e4edb7] px-4 text-[15px] font-bold text-[#203725] hover:bg-[#f0f6cd]">
            <Glyph name="plus" size={18}/>{tr("Add activity","गतिविधि जोड़ें","ಚಟುವಟಿಕೆ ಸೇರಿಸಿ","কার্যকলাপ যোগ করুন")}
          </button>
        </div>
      </header>
      <DailyStreak lang={state.lang} logs={state.logs} today={today} t={t} feedback={null} onProgress={() => go("progress")} />
      <section className="mt-6 scroll-mt-4" id="activity-list" tabIndex={-1}>
        <Movement state={state} today={today} history={history}/>
        <SectionTitle title={tr("My activities","मेरी गतिविधियाँ","ನನ್ನ ಚಟುವಟಿಕೆಗಳು","আমার কার্যকলাপ")}>
          <div className="flex flex-wrap items-center gap-3">
            <button className={primary} onClick={() => state.timer ? document.getElementById("activity-list")?.scrollIntoView() : setChoose(true)}>
              <Glyph name="play" size={17}/>{state.timer ? tr("View timer","टाइमर देखें","ಟೈಮರ್ ನೋಡಿ","টাইমার দেখুন") : tr("Track activity","गतिविधि ट्रैक करें","ಚಟುವಟಿಕೆ ದಾಖಲಿಸಿ","কার্যকলাপ ট্র্যাক করুন")}
            </button>
            <Action onClick={() => go("settings")}>{tr("Edit activities","गतिविधियाँ बदलें","ಚಟುವಟಿಕೆಗಳನ್ನು ಬದಲಿಸಿ","কার্যকলাপ বদলান")}</Action>
          </div>
        </SectionTitle>
        {!hasLoggedToday && <p className="mb-3 text-sm text-muted">{tr("No activity recorded today. Start a timer or add something you’ve already done.","आज कोई गतिविधि दर्ज नहीं है। टाइमर शुरू करें या पूरी की गई गतिविधि जोड़ें।","ಇಂದು ಚಟುವಟಿಕೆ ದಾಖಲಾಗಿಲ್ಲ. ಟೈಮರ್ ಆರಂಭಿಸಿ ಅಥವಾ ಮುಗಿಸಿದ ಚಟುವಟಿಕೆಯನ್ನು ಸೇರಿಸಿ.","আজ কোনো কার্যকলাপ লেখা হয়নি। টাইমার চালু করুন বা যা করেছেন তা যোগ করুন।")}</p>}
        <ActivityButtons state={state} date={today} today={today} t={t} onLogged={handleLogged} onRemoved={handleRemoved} />
        <Diary history={history} state={state} today={today} yesterday={() => { setShowYesterday(true); window.scrollTo(0, 0); }} manual={manual} setManual={setManual} choose={choose} closeChoose={() => setChoose(false)} />
      </section>
      <section className="mt-6">
        <SectionTitle title={tr("More ways to grow","आगे बढ़ने के और तरीके","ಬೆಳೆಯಲು ಇನ್ನಷ್ಟು ಮಾರ್ಗಗಳು","এগিয়ে যাওয়ার আরও উপায়")}/>
        <div className="grid gap-4 md:grid-cols-2">
          <VirtualPlant logs={state.logs} today={today} plantName={state.plantName} t={t}
            lang={state.lang} visit={() => go("plant")} hasLoggedToday={hasLoggedToday} hasPriorActivity={hasPriorActivity} feedback={feedback}/>
          <article className="relative isolate min-h-[182px] overflow-hidden rounded-[23px] border border-black/5 bg-[#f8eee0] p-5 sm:p-6">
            <div className="max-w-[67%]">
              <p className="mb-1 text-xs font-bold tracking-[.1em] text-muted uppercase">{tr("Community","समुदाय","ಸಮುದಾಯ","সম্প্রদায়")}</p>
              <h3 className="font-display text-2xl leading-tight font-semibold">{r.together}</h3>
              <p className="mt-1 text-sm text-muted">{tr("Find friendly people to move with, at your pace.","अपनी गति से चलने वाले साथी खोजें।","ನಿಮ್ಮ ಗತಿಯಲ್ಲಿ ಚಲಿಸಲು ಸ್ನೇಹಿತರನ್ನು ಹುಡುಕಿ.","নিজের গতিতে চলার সঙ্গী খুঁজুন।")}</p>
              <button role="link" onClick={() => go("community")} className={link+" after:absolute after:inset-0"}>{tr("Explore groups","समूह देखें","ಗುಂಪುಗಳನ್ನು ನೋಡಿ","দল দেখুন")}<Glyph name="arrow" size={16}/></button>
            </div>
            <div className="pointer-events-none absolute inset-y-0 -right-4 -z-10 w-[47%]"><GroupArt/></div>
          </article>
        </div>
      </section>
    </main>
  );
}

type ButtonsProps = {
  state: State;
  date: string;
  today: string;
  t: Messages;
  onLogged: (prevLogs: Log[], nextLogs: Log[], date: string) => void;
  onRemoved: (nextLogs: Log[], date: string) => void;
};

function ActivityButtons({ state, date, today, t, onLogged, onRemoved }: ButtonsProps) {
  const loggedAt = useRef<Partial<Record<Activity, number>>>({});
  const selected =
    date === today
      ? state.activities
      : Array.from(
          new Set([
            ...state.activities,
            ...state.logs.filter((l) => l.date === date).map((l) => l.activity),
          ]),
        );
  const orderedActivities = sortActivitiesWalkFirst(selected);

  function log(activity: Activity) {
    if (Date.now() - (loggedAt.current[activity] ?? 0) < DOUBLE_TAP_MS) return;
    loggedAt.current[activity] = Date.now();
    let prevLogs: Log[] = [];
    let nextLogs: Log[] = [];
    update((s) => {
      prevLogs = s.logs;
      nextLogs = addLog(s.logs, activity, date, today);
      return { logs: nextLogs };
    });
    onLogged(prevLogs, nextLogs, date);
  }

  function undo(activity: Activity) {
    if (Date.now() - (loggedAt.current[activity] ?? 0) < DOUBLE_TAP_MS) return;
    loggedAt.current[activity] = Date.now();
    let nextLogs: Log[] = [];
    update((s) => {
      nextLogs = removeLatest(s.logs, activity, date);
      return { logs: nextLogs };
    });
    onRemoved(nextLogs, date);
  }

  return (
    <div className="design grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {orderedActivities.map((a) => {
        const done = state.logs.some((l) => l.activity === a && l.date === date);
        const name = t.activity[a];
        const minutes = minutesOn(state.logs, date, a);
        // One button in both states, so keyboard focus stays put.
        return (
          <div key={a} className={"activity-row "+panel+" p-4"}>
            <button
              type="button"
              className={"activity flex w-full flex-wrap items-center gap-3 text-left "+(done ? "done" : "")}
              aria-label={done ? `${name}, ${t.done}. ${t.undo}` : name}
              aria-description={!done && date === today ? rooted[state.lang].log : undefined}
              onClick={() => (done ? undo(a) : log(a))}
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#e8f1e1] text-green">
                <Glyph name={done ? "check" : a === "walk" ? "walk" : a === "other" ? "plant" : "target"}/>
              </span>
              <span className="min-w-0 flex-1">
                <strong id={"label-" + a}>{name}</strong>
                <span className="block text-sm text-muted">
                  {minutes > 0 ? <small className="text-sm">{formatNumber(minutes,state.lang)} {rooted[state.lang].min}</small> : done ? t.done : formatNumber(0,state.lang)+" "+rooted[state.lang].min}
                  {" "}{date === today ? t.today : rooted[state.lang].yesterday}
                </span>
              </span>
              <span className="text-sm font-bold text-green">{done ? t.undo : rooted[state.lang].log}</span>
            </button>
            {date === today && (
              <button
                className={"start-time mt-3 "+secondary}
                disabled={!!state.timer}
                title={rooted[state.lang].timer + " · " + name}
                aria-describedby={"label-" + a}
                onClick={() => {
                  update((s) =>
                    s.timer
                      ? {}
                      : { timer: { activity: a, date, elapsed: 0, started: Date.now(), paused: false } },
                  );
                  document.getElementById("activity-list")?.scrollIntoView({ block: "start" });
                }}
              >
                <Glyph name="play" size={16}/><span>{rooted[state.lang].start}</span>
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
