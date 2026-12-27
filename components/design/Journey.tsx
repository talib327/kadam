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
import { BackToToday, designText } from "./ui";
import { rooted } from "@/messages/rooted";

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

export function Journey({state,today,view,go,openHistory}: Props & {view:"plant"|"progress"; go:(view: Screen) => void}) {
  const d = designText(state.lang);
  return <main className="design">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
      <Heading className="font-display text-4xl font-semibold tracking-[-.035em] sm:text-5xl">
        {view === "plant" ? d.navPlant : d.navProgress}
      </Heading>
      <BackToToday lang={state.lang} home={() => go("today")}/>
    </div>
    {view === "plant" ? <PlantJourney state={state} today={today}/> : <ProgressJourney openHistory={openHistory} state={state} today={today}/>}
  </main>
}

function PlantJourney({state, today}: Props) {
  const d = designText(state.lang);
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
        <p className="mb-2 flex items-center gap-2 text-sm font-bold text-green"><Icon name="plant" size={17}/>{d.stageOf(current + 1, 8)}</p>
        <h2 className="font-display text-4xl font-semibold break-words">{name}</h2>
        <p className="mt-1 font-display text-2xl">{names[current]}</p>
        <div className="mt-4 rounded-2xl bg-[#f8faf2] p-4"><p className="mb-2 text-sm font-bold text-green">{next ? `${number(days)} / ${number(next)} · ${names[current + 1]}` : d.fullyGrown}</p><progress className={meter} max={next ?? 100} value={Math.min(days, next ?? 100)} aria-label={d.growthProgress}/><p className="mt-2 text-sm text-muted">{next ? d.moreDaysToNext(next - days) : d.activeDays(days)}</p></div>
        <p className="mt-3 text-sm text-muted">{d.restDoesNotReset}</p>
      </div>
    </section>
    <section className={`${card} p-5 sm:p-7`}>
        <h2 className="font-display text-2xl font-semibold">{d.growthJourney}</h2><p className="mt-1 text-sm text-muted">{d.selectStageHint}</p>
      <div className="mt-4 flex min-h-36 flex-wrap items-center gap-x-4 rounded-2xl bg-[#eef3e4] px-3 py-2" aria-live="polite"><div className="h-32 w-32 shrink-0"><PlantArt stage={shown}/></div><div className="min-w-0"><p className="text-sm font-bold text-green">{shown === current ? d.currentStage : shown < current ? d.reached : d.upcoming}</p><h3 className="font-display text-2xl">{names[shown]}</h3><p className="text-sm text-muted">{d.activeDays(goals[shown])}</p></div></div>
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
  const d = designText(state.lang);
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
  const min = rooted[state.lang].min
  const metrics: [IconName, string, number | string][] = [
    ['flame', d.currentStreak, current],
    ['target', d.longestStreak, longest],
    ['walk', d.totalActiveDays, sortedDays.length],
    ['sun', d.activeDaysThisMonth, monthCount],
    ['check', d.weeklyConsistency, `${number(weekCount)} / ${number(4)}`],
    ['clock', d.totalActivityMinutes, logs.reduce((sum, item) => sum + item.minutes, 0)],
  ]
  const format = (d: Date, options: Intl.DateTimeFormatOptions) => d.toLocaleDateString(locale, options)
  const full = (date: string) => format(asDate(date), { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
  const navigate = (n: number, mode = view) => {
    setOffset(n); setView(mode)
    setSelected(n === 0 ? today : keyOf(mode === 'week' ? plus(week, n * 7) : new Date(base.getFullYear(), base.getMonth() + n, 1, 12)))
  }
  const history = [...logs].reverse().sort((a, b) => b.date.localeCompare(a.date))
  const entries = (items: Activity[], showDate = false) => items.length ? <ul className="divide-y divide-line">{items.map((item, i) => <li key={i} className="flex items-center justify-between gap-3 py-3"><div><p className="font-bold">{activities[item.kind]}</p>{showDate && <p className="text-sm text-muted">{full(item.date)}</p>}</div><span className="shrink-0 text-sm font-semibold text-green">{item.minutes ? number(item.minutes)+" "+min : labels.done}</span></li>)}</ul> : <p className="mt-2 text-sm text-muted">{d.noRecordedYet}</p>
  const stats = activities.map((label, i) => {
    const items = logs.filter(item => item.kind === i)
    return { label, sessions: items.length, minutes: items.reduce((sum, item) => sum + item.minutes, 0) }
  }).filter(item => item.sessions).sort((a, b) => b.minutes - a.minutes)
  return <div className="grid gap-5">
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">{metrics.map(([icon, label, value]) => <article key={label} className={`${card} p-3 sm:p-5`}><div className="mb-2 grid size-9 place-items-center rounded-xl bg-[#e8f0e0] text-green"><Icon name={icon} size={18}/></div><p className="font-display text-3xl font-semibold">{typeof value === "number" ? number(value) : value}</p>
        <h2 className="mt-1 text-sm font-bold text-muted">{label}</h2></article>)}</div>
    <div className="grid min-w-0 gap-4 lg:grid-cols-[1.15fr_.85fr]">
      <section className={`${card} p-3 sm:p-5`}><div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-2xl font-semibold">{d.activityCalendar}</h2><div className="flex gap-1">{(['week', 'month'] as const).map(mode => <button key={mode} className={`${button} ${view === mode ? '!bg-green !text-white' : ''}`} aria-pressed={view === mode} onClick={() => navigate(0, mode)}>{mode === 'week' ? d.week : d.month}</button>)}</div></div>
        <div className="my-3 flex items-center justify-between gap-2">
        <button className={button} aria-label={view === 'week' ? d.prevWeek : d.prevMonth} onClick={() => navigate(offset - 1)}><Icon name="back" size={17}/></button><p className="text-center text-sm font-bold text-green" aria-live="polite">{view === 'week' ? `${format(beginning, { day: 'numeric', month: 'short' })} – ${format(period[6], { day: 'numeric', month: 'short', year: 'numeric' })}` : format(beginning, { month: 'long', year: 'numeric' })}</p>
        <button className={button} disabled={offset === 0} aria-label={view === 'week' ? d.nextWeek : d.nextMonth} onClick={() => navigate(offset + 1)}><Icon name="arrow" size={17}/></button></div>
        <div className="grid grid-cols-7 gap-y-1">{Array.from({ length: 7 }, (_, i) => <span key={i} className="py-1 text-center text-xs font-bold text-muted">{format(plus(week, i), { weekday: 'narrow' })}</span>)}{view === 'month' && Array.from({ length: (beginning.getDay() + 6) % 7 }, (_, i) => <span key={`pad${i}`}/>)}{period.map(dt => {
          const key = keyOf(dt)
          const active = dates.has(key)
          return <button key={key} aria-label={`${full(key)}${active ? ` · ${d.active}` : ''}`} aria-pressed={selected === key} aria-current={today === key ? 'date' : undefined} disabled={key > today} onClick={() => setSelected(key)} className={`relative grid min-h-11 place-items-center rounded-lg text-sm font-bold disabled:text-muted ${selected === key ? 'bg-green text-white' : active ? 'bg-[#e8f0e0] text-green hover:bg-[#d7e6cd]' : 'hover:bg-paper'}`}>{format(dt, { day: 'numeric' })}{active && <span className="absolute bottom-1 size-1.5 rounded-full bg-current"/>}</button>
        })}</div><p className="mt-3 flex items-center gap-2 text-sm text-muted"><span className="size-2 rounded-full bg-green"/>{d.recordedActivity}</p>
      </section>
      <section className={`${card} p-5`} aria-live="polite"><p className="mb-1 text-sm font-bold text-green">{d.selectedDay}</p>
        <h2 className="font-display text-2xl">{full(selected)}</h2>{entries(dates.get(selected) ?? [])}</section>
    </div>
    <div className="grid gap-4 md:grid-cols-2">
      <section className={`${card} p-5`}>
        <h2 className="font-display text-2xl font-semibold">{d.byActivity}</h2>{!stats.length && entries([])}<ul className="mt-2 divide-y divide-line">{stats.map(item => <li key={item.label} className="flex items-center justify-between gap-2 py-3"><div><p className="font-bold">{item.label}</p><p className="text-sm text-muted">{d.sessionsCount(item.sessions)}</p></div><p className="shrink-0 text-sm font-bold text-green">{item.minutes ? number(item.minutes)+" "+min : labels.done}</p></li>)}</ul></section>
      <section className={`${card} p-5`}>
        <h2 className="font-display text-2xl font-semibold">{d.personalMilestones}</h2><ul className="mt-2 divide-y divide-line">{goals.slice(1).map(goal => <li key={goal} className="flex items-center gap-3 py-2"><span className={`grid size-8 shrink-0 place-items-center rounded-full ${goal <= sortedDays.length ? 'bg-[#e4eedc] text-green' : 'bg-paper text-muted'}`}><Icon name={goal <= sortedDays.length ? 'check' : 'target'} size={16}/></span><div><p className="text-sm font-bold">{d.activeDays(goal)}</p><p className="text-sm text-muted">{sortedDays[goal - 1] ? format(asDate(sortedDays[goal - 1]), { month: 'short', day: 'numeric', year: 'numeric' }) : d.aheadOfYou}</p></div></li>)}</ul></section></div>
    <section id="activity-history" tabIndex={-1} className={`${card} scroll-mt-4 p-5`}><div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-2xl font-semibold">{d.activityHistory}</h2>
        <button className={button} onClick={() => setManual(true)}>
          <Icon name="plus" size={17}/>{d.addActivity}
        </button>
      </div>
      {manual && <ManualEntry state={state} today={today} close={() => setManual(false)}/>}
      {entries(allHistory ? history : history.slice(0, 6), true)}{history.length > 6 && <button className={button} aria-expanded={allHistory} onClick={() => setAllHistory(!allHistory)}>{allHistory ? d.showRecentOnly : d.showAllEntries}</button>}</section>
  </div>
}
