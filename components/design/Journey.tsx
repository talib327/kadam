"use client";

import { useEffect, useState } from 'react'
import { Icon, PlantArt } from './art'
import type { IconName } from './art'
import { getGardenProgress, PLANT_STAGES } from "@/lib/garden/growth";
import { activeDateSet, dailyStats } from "@/lib/dailyStreak";
import { getBrowserLocale } from "@/lib/i18n/languages";
import { messages } from "@/messages";
import { ACTIVITIES, type State } from "@/lib/types";
import type { Screen } from "../BottomNav";
import { ManualEntry } from "../Movement";
import { formatNumber } from "@/lib/i18n/formatting";
import { Heading } from "../Heading";
import { BackToToday, copy } from "./ui";

type Translate = ReturnType<typeof copy>;
const goals = PLANT_STAGES.map(stage => stage.minDays);
const card = 'min-w-0 rounded-[23px] border border-line bg-white'
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#c7d4c4] bg-white px-3 text-sm font-bold text-green hover:bg-[#edf4e9] disabled:opacity-50'
const meter = 'block h-2 w-full overflow-hidden rounded-full bg-[#dce6d5] [&::-moz-progress-bar]:bg-green [&::-webkit-progress-bar]:bg-[#dce6d5] [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-green'
const keyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const asDate = (key: string) => new Date(`${key}T12:00:00`)
const plus = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12)
const monday = (d: Date) => plus(d, -((d.getDay() + 6) % 7))
type Activity = { kind: number; minutes: number; date: string };
type Props = { state: State; today: string; openHistory?: boolean };
const dayCount = (t: Translate, n: number) => t(`${n} active ${n === 1 ? 'day' : 'days'}`, `${n} सक्रिय दिन`, `${n} ಸಕ್ರಿಯ ದಿನಗಳು`, `${formatNumber(n, "bn")} সক্রিয় দিন`);

export function Journey({state,today,view,go,openHistory}: Props & {view:"plant"|"progress"; go:(view: Screen) => void}) {
  const t = copy(state.lang);
  return <main className="design">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
      <Heading className="font-display text-4xl font-semibold tracking-[-.035em] sm:text-5xl">
        {view === "plant" ? t("My plant","मेरा पौधा","ನನ್ನ ಗಿಡ","আমার গাছ") : t("My progress","मेरी प्रगति","ನನ್ನ ಪ್ರಗತಿ","আমার অগ্রগতি")}
      </Heading>
      <BackToToday lang={state.lang} home={() => go("today")}/>
    </div>
    {view === "plant" ? <PlantJourney state={state} today={today}/> : <ProgressJourney openHistory={openHistory} state={state} today={today}/>}
  </main>
}

function PlantJourney({state, today}: Props) {
  const t = copy(state.lang);
  const number = (value: number) => formatNumber(value, state.lang);
  const garden = messages[state.lang].garden;
  const names = PLANT_STAGES.map(stage => garden.stages[stage.id]);
  const progress = getGardenProgress(state.logs,today);
  const current = progress.stage.order;
  const days = progress.totalActiveDays;
  const name = state.plantName?.trim() || garden.defaultPlantName;
  const next = goals[current + 1]
  const [preview, setPreview] = useState<number | null>(null)
  const shown = preview ?? current
  return <div className="grid gap-5">
    <section className="grid min-w-0 overflow-hidden rounded-[26px] border border-line bg-[#eef3e4] md:grid-cols-[1fr_1.05fr]">
      <div className="grid min-h-52 place-items-center bg-[#e9f0dc] px-5 py-4 sm:min-h-72"><div className="h-52 w-full max-w-[330px] sm:h-68"><PlantArt stage={current}/></div></div>
      <div className="min-w-0 p-5 sm:p-8">
        <p className="mb-2 flex items-center gap-2 text-sm font-bold text-green"><Icon name="plant" size={17}/>{t(`Stage ${current + 1} of 8`, `चरण ${current + 1} / 8`, `ಹಂತ ${current + 1} / 8`, `ধাপ ${number(current + 1)} / ৮`)}</p>
        <h2 className="font-display text-4xl font-semibold break-words">{name}</h2>
        <p className="mt-1 font-display text-2xl">{names[current]}</p>
        <div className="mt-4 rounded-2xl bg-[#f8faf2] p-4"><p className="mb-2 text-sm font-bold text-green">{next ? `${number(days)} / ${number(next)} · ${names[current + 1]}` : t('Fully grown · 100-day milestone reached', 'पूरा विकसित · 100 दिनों की उपलब्धि', 'ಸಂಪೂರ್ಣ ಬೆಳೆದಿದೆ · 100 ದಿನಗಳ ಸಾಧನೆ', `পূর্ণ বৃদ্ধি · ১০০ দিনের মাইলফলক`)}</p><progress className={meter} max={next ?? 100} value={Math.min(days, next ?? 100)} aria-label={t('Growth progress', 'बढ़ने की प्रगति', 'ಬೆಳವಣಿಗೆಯ ಪ್ರಗತಿ', `বৃদ্ধির অগ্রগতি`)}/><p className="mt-2 text-sm text-muted">{next ? t(`${next - days} more active ${next - days === 1 ? 'day' : 'days'} until the next stage.`, `अगले चरण के लिए ${next - days} सक्रिय दिन बाकी हैं।`, `ಮುಂದಿನ ಹಂತಕ್ಕೆ ${next - days} ಸಕ್ರಿಯ ದಿನಗಳು ಉಳಿದಿವೆ.`, `পরের ধাপের জন্য আরও ${number(next - days)} সক্রিয় দিন বাকি।`) : dayCount(t, days)}</p></div>
        <p className="mt-3 text-sm text-muted">{t('Each active day counts once. Rest days never set your plant back.', 'हर सक्रिय दिन एक बार गिना जाता है। आराम से पौधे की बढ़त कम नहीं होती।', 'ಪ್ರತಿ ಸಕ್ರಿಯ ದಿನವನ್ನು ಒಮ್ಮೆ ಎಣಿಸಲಾಗುತ್ತದೆ. ವಿಶ್ರಾಂತಿಯಿಂದ ಗಿಡದ ಬೆಳವಣಿಗೆ ಕಡಿಮೆಯಾಗುವುದಿಲ್ಲ.', `প্রতিটি সক্রিয় দিন একবারই গণনা হয়। বিশ্রাম নিলে গাছের বৃদ্ধি কমে না।`)}</p>
      </div>
    </section>
    <section className={`${card} p-5 sm:p-7`}>
        <h2 className="font-display text-2xl font-semibold">{t('The growth journey', 'बढ़ने की यात्रा', 'ಬೆಳವಣಿಗೆಯ ಪಯಣ', `বেড়ে ওঠার যাত্রা`)}</h2><p className="mt-1 text-sm text-muted">{t('Select a stage to see how the plant changes.', 'पौधे में बदलाव देखने के लिए कोई चरण चुनें।', 'ಗಿಡದ ಬದಲಾವಣೆ ನೋಡಲು ಒಂದು ಹಂತ ಆರಿಸಿ.', `গাছের পরিবর্তন দেখতে একটি ধাপ বাছুন।`)}</p>
      <div className="mt-4 flex min-h-36 flex-wrap items-center gap-x-4 rounded-2xl bg-[#eef3e4] px-3 py-2" aria-live="polite"><div className="h-32 w-32 shrink-0"><PlantArt stage={shown}/></div><div className="min-w-0"><p className="text-sm font-bold text-green">{shown === current ? t('Current stage', 'वर्तमान चरण', 'ಪ್ರಸ್ತುತ ಹಂತ', `বর্তমান ধাপ`) : shown < current ? t('Reached', 'पूरा हुआ', 'ತಲುಪಿದೆ', `অর্জিত`) : t('Upcoming', 'आगामी', 'ಮುಂಬರುವ', `আগামী`)}</p><h3 className="font-display text-2xl">{names[shown]}</h3><p className="text-sm text-muted">{dayCount(t, goals[shown])}</p></div></div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{names.map((label, i) => <button key={i} onClick={() => setPreview(i)} aria-pressed={shown === i} className={`flex min-h-16 items-center gap-2 rounded-xl border p-2.5 text-left text-sm font-bold ${shown === i ? 'border-green bg-[#e7efde] text-green' : 'border-line hover:bg-paper'}`}><span className="grid size-6 shrink-0 place-items-center rounded-full bg-paper text-xs text-green">{i < current ? <Icon name="check" size={14}/> : number(i + 1)}</span>{label}</button>)}</div>
    </section>
  </div>
}

function ProgressJourney({state, today, openHistory}: Props) {
  const [manual, setManual] = useState(false);
  const number = (value: number) => formatNumber(value, state.lang);
  useEffect(() => {
    if (!openHistory) return;
    const section = document.getElementById("activity-history");
    section?.focus({ preventScroll: true });
    section?.scrollIntoView({ block: "start" });
  }, [openHistory]);
  const t = copy(state.lang);
  const locale = getBrowserLocale(state.lang);
  const labels = messages[state.lang];
  const activities = ACTIVITIES.map(id => labels.activity[id]);
  const active = activeDateSet(state.logs,today);
  const logs = state.logs.filter(l => active.has(l.date)).map(l => ({
    date: l.date, kind: ACTIVITIES.indexOf(l.activity), minutes: l.minutes ?? 0
  }));
  const {currentStreak:current, longestStreak:longest, monthDays:monthCount} = dailyStats(state.logs,today);
  const [view, setView] = useState<'week' | 'month'>('month')
  const [offset, setOffset] = useState(0)
  const [selected, setSelected] = useState(today)
  useEffect(() => { setSelected(today); setOffset(0); }, [today]);
  const [allHistory, setAllHistory] = useState(false)
  const base = asDate(today)
  const week = monday(base)
  const beginning = view === 'week' ? plus(week, offset * 7) : new Date(base.getFullYear(), base.getMonth() + offset, 1, 12)
  const length = view === 'week' ? 7 : new Date(beginning.getFullYear(), beginning.getMonth() + 1, 0).getDate()
  const period = Array.from({ length }, (_, i) => plus(beginning, i))
  const dates = new Map<string, Activity[]>()
  for (const item of logs) {
    if (!dates.has(item.date)) dates.set(item.date, []);
    dates.get(item.date)!.push(item);
  }
  const sortedDays = [...dates.keys()].sort()
  const weekCount = sortedDays.filter(day => day >= keyOf(week) && day <= today).length
  const min = t('min', 'मिनट', 'ನಿಮಿಷ', `মিনিট`)
  const metrics: [IconName, string, number | string][] = [
    ['flame', t('Current streak', 'वर्तमान क्रम', 'ಪ್ರಸ್ತುತ ಸರಣಿ', `বর্তমান ধারা`), current],
    ['target', t('Longest streak', 'सबसे लंबा क्रम', 'ದೀರ್ಘ ಸರಣಿ', `দীর্ঘতম ধারা`), longest],
    ['walk', t('Total active days', 'कुल सक्रिय दिन', 'ಒಟ್ಟು ಸಕ್ರಿಯ ದಿನಗಳು', `মোট সক্রিয় দিন`), sortedDays.length],
    ['sun', t('Active days this month', 'इस महीने सक्रिय दिन', 'ಈ ತಿಂಗಳ ಸಕ್ರಿಯ ದಿನಗಳು', `এই মাসের সক্রিয় দিন`), monthCount],
    ['check', t('Weekly consistency', 'साप्ताहिक नियमितता', 'ವಾರದ ನಿಯಮಿತತೆ', `সাপ্তাহিক নিয়মিততা`), `${number(weekCount)} / ${number(4)}`],
    ['clock', t('Total activity minutes', 'कुल गतिविधि मिनट', 'ಒಟ್ಟು ಚಟುವಟಿಕೆ ನಿಮಿಷಗಳು', `মোট সক্রিয় মিনিট`), logs.reduce((sum, item) => sum + item.minutes, 0)],
  ]
  const format = (d: Date, options: Intl.DateTimeFormatOptions) => d.toLocaleDateString(locale, options)
  const full = (date: string) => format(asDate(date), { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
  const navigate = (n: number, mode = view) => {
    setOffset(n); setView(mode)
    setSelected(n === 0 ? today : keyOf(mode === 'week' ? plus(week, n * 7) : new Date(base.getFullYear(), base.getMonth() + n, 1, 12)))
  }
  const history = [...logs].reverse().sort((a, b) => b.date.localeCompare(a.date))
  const entries = (items: Activity[], showDate = false) => items.length ? <ul className="divide-y divide-line">{items.map((item, i) => <li key={i} className="flex items-center justify-between gap-3 py-3"><div><p className="font-bold">{activities[item.kind]}</p>{showDate && <p className="text-sm text-muted">{full(item.date)}</p>}</div><span className="shrink-0 text-sm font-semibold text-green">{item.minutes ? number(item.minutes)+" "+min : labels.done}</span></li>)}</ul> : <p className="mt-2 text-sm text-muted">{t('No recorded activities yet.', 'अभी कोई गतिविधि दर्ज नहीं है।', 'ಇನ್ನೂ ಯಾವುದೇ ಚಟುವಟಿಕೆ ದಾಖಲಾಗಿಲ್ಲ.', `এখনও কোনো কার্যকলাপ নেই।`)}</p>
  const stats = activities.map((label, i) => {
    const items = logs.filter(item => item.kind === i)
    return { label, sessions: items.length, minutes: items.reduce((sum, item) => sum + item.minutes, 0) }
  }).filter(item => item.sessions).sort((a, b) => b.minutes - a.minutes)
  return <div className="grid gap-5">
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">{metrics.map(([icon, label, value]) => <article key={label} className={`${card} p-3 sm:p-5`}><div className="mb-2 grid size-9 place-items-center rounded-xl bg-[#e8f0e0] text-green"><Icon name={icon} size={18}/></div><p className="font-display text-3xl font-semibold">{typeof value === "number" ? number(value) : value}</p>
        <h2 className="mt-1 text-sm font-bold text-muted">{label}</h2></article>)}</div>
    <div className="grid min-w-0 gap-4 lg:grid-cols-[1.15fr_.85fr]">
      <section className={`${card} p-3 sm:p-5`}><div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-2xl font-semibold">{t('Activity calendar', 'गतिविधि कैलेंडर', 'ಚಟುವಟಿಕೆ ಕ್ಯಾಲೆಂಡರ್', `কার্যকলাপের ক্যালেন্ডার`)}</h2><div className="flex gap-1">{(['week', 'month'] as const).map(mode => <button key={mode} className={`${button} ${view === mode ? '!bg-green !text-white' : ''}`} aria-pressed={view === mode} onClick={() => navigate(0, mode)}>{mode === 'week' ? t('Week', 'सप्ताह', 'ವಾರ', `সপ্তাহ`) : t('Month', 'महीना', 'ತಿಂಗಳು', `মাস`)}</button>)}</div></div>
        <div className="my-3 flex items-center justify-between gap-2">
        <button className={button} aria-label={view === 'week' ? t('Previous week', 'पिछला सप्ताह', 'ಹಿಂದಿನ ವಾರ', `আগের সপ্তাহ`) : t('Previous month', 'पिछला महीना', 'ಹಿಂದಿನ ತಿಂಗಳು', `আগের মাস`)} onClick={() => navigate(offset - 1)}><Icon name="back" size={17}/></button><p className="text-center text-sm font-bold text-green" aria-live="polite">{view === 'week' ? `${format(beginning, { day: 'numeric', month: 'short' })} – ${format(period[6], { day: 'numeric', month: 'short', year: 'numeric' })}` : format(beginning, { month: 'long', year: 'numeric' })}</p>
        <button className={button} disabled={offset === 0} aria-label={view === 'week' ? t('Next week', 'अगला सप्ताह', 'ಮುಂದಿನ ವಾರ', `পরের সপ্তাহ`) : t('Next month', 'अगला महीना', 'ಮುಂದಿನ ತಿಂಗಳು', `পরের মাস`)} onClick={() => navigate(offset + 1)}><Icon name="arrow" size={17}/></button></div>
        <div className="grid grid-cols-7 gap-y-1">{Array.from({ length: 7 }, (_, i) => <span key={i} className="py-1 text-center text-xs font-bold text-muted">{format(plus(week, i), { weekday: 'narrow' })}</span>)}{view === 'month' && Array.from({ length: (beginning.getDay() + 6) % 7 }, (_, i) => <span key={`pad${i}`}/>)}{period.map(d => {
          const key = keyOf(d)
          const active = dates.has(key)
          return <button key={key} aria-label={`${full(key)}${active ? ` · ${t('Active', 'सक्रिय', 'ಸಕ್ರಿಯ', `সক্রিয়`)}` : ''}`} aria-pressed={selected === key} aria-current={today === key ? 'date' : undefined} disabled={key > today} onClick={() => setSelected(key)} className={`relative grid min-h-11 place-items-center rounded-lg text-sm font-bold disabled:text-muted ${selected === key ? 'bg-green text-white' : active ? 'bg-[#e8f0e0] text-green hover:bg-[#d7e6cd]' : 'hover:bg-paper'}`}>{format(d, { day: 'numeric' })}{active && <span className="absolute bottom-1 size-1.5 rounded-full bg-current"/>}</button>
        })}</div><p className="mt-3 flex items-center gap-2 text-sm text-muted"><span className="size-2 rounded-full bg-green"/>{t('Recorded activity', 'दर्ज गतिविधि', 'ದಾಖಲಾದ ಚಟುವಟಿಕೆ', `নথিভুক্ত কার্যকলাপ`)}</p>
      </section>
      <section className={`${card} p-5`} aria-live="polite"><p className="mb-1 text-sm font-bold text-green">{t('Selected day', 'चुना हुआ दिन', 'ಆಯ್ದ ದಿನ', `নির্বাচিত দিন`)}</p>
        <h2 className="font-display text-2xl">{full(selected)}</h2>{entries(dates.get(selected) ?? [])}</section>
    </div>
    <div className="grid gap-4 md:grid-cols-2">
      <section className={`${card} p-5`}>
        <h2 className="font-display text-2xl font-semibold">{t('By activity', 'गतिविधि के अनुसार', 'ಚಟುವಟಿಕೆಯ ಪ್ರಕಾರ', `কার্যকলাপ অনুযায়ী`)}</h2>{!stats.length && entries([])}<ul className="mt-2 divide-y divide-line">{stats.map(item => <li key={item.label} className="flex items-center justify-between gap-2 py-3"><div><p className="font-bold">{item.label}</p><p className="text-sm text-muted">{t(`${item.sessions} ${item.sessions === 1 ? 'session' : 'sessions'}`, `${item.sessions} सत्र`, `${item.sessions} ಅವಧಿಗಳು`, `${number(item.sessions)} সেশন`)}</p></div><p className="shrink-0 text-sm font-bold text-green">{item.minutes ? number(item.minutes)+" "+min : labels.done}</p></li>)}</ul></section>
      <section className={`${card} p-5`}>
        <h2 className="font-display text-2xl font-semibold">{t('Personal milestones', 'व्यक्तिगत उपलब्धियाँ', 'ವೈಯಕ್ತಿಕ ಮೈಲಿಗಲ್ಲುಗಳು', `ব্যক্তিগত মাইলফলক`)}</h2><ul className="mt-2 divide-y divide-line">{goals.slice(1).map(goal => <li key={goal} className="flex items-center gap-3 py-2"><span className={`grid size-8 shrink-0 place-items-center rounded-full ${goal <= sortedDays.length ? 'bg-[#e4eedc] text-green' : 'bg-paper text-muted'}`}><Icon name={goal <= sortedDays.length ? 'check' : 'target'} size={16}/></span><div><p className="text-sm font-bold">{dayCount(t, goal)}</p><p className="text-sm text-muted">{sortedDays[goal - 1] ? format(asDate(sortedDays[goal - 1]), { month: 'short', day: 'numeric', year: 'numeric' }) : t('Ahead of you', 'अभी बाकी', 'ಮುಂದಿದೆ', `সামনে আছে`)}</p></div></li>)}</ul></section></div>
    <section id="activity-history" tabIndex={-1} className={`${card} scroll-mt-4 p-5`}><div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-2xl font-semibold">{t('Activity history', 'गतिविधि का इतिहास', 'ಚಟುವಟಿಕೆಯ ಇತಿಹಾಸ', `কার্যকলাপের ইতিহাস`)}</h2>
        <button className={button} onClick={() => setManual(true)}>
          <Icon name="plus" size={17}/>{t("Add activity","गतिविधि जोड़ें","ಚಟುವಟಿಕೆ ಸೇರಿಸಿ","কার্যকলাপ যোগ করুন")}
        </button>
      </div>
      {manual && <ManualEntry state={state} today={today} close={() => setManual(false)}/>}
      {entries(allHistory ? history : history.slice(0, 6), true)}{history.length > 6 && <button className={button} aria-expanded={allHistory} onClick={() => setAllHistory(!allHistory)}>{allHistory ? t('Show recent only', 'केवल हाल की दिखाएँ', 'ಇತ್ತೀಚಿನವುಗಳನ್ನು ಮಾತ್ರ ತೋರಿಸಿ', `শুধু সাম্প্রতিক দেখুন`) : t('Show all entries', 'सभी रिकॉर्ड दिखाएँ', 'ಎಲ್ಲಾ ದಾಖಲೆಗಳನ್ನು ತೋರಿಸಿ', `সব দেখুন`)}</button>}</section>
  </div>
}
