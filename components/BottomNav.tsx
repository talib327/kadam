"use client";

import { useEffect, useRef } from "react";
import type { Messages } from "@/messages";
import type { Lang } from "@/lib/types";
import { Brand, Icon } from "./design/art";
import { designText } from "./design/ui";

export type AppTab = "today" | "exercise" | "community";
export type Screen = AppTab | "progress" | "plant" | "settings";

type Props = { active: Screen; t: Messages; lang: Lang; onChange: (tab: Screen) => void };

export function BottomNav({ active, t, lang, onChange }: Props) {
  const d = designText(lang);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = nav.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      document.documentElement.style.setProperty("--nav-height", element.offsetHeight + "px");
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty("--nav-height");
    };
  }, []);
  const items = [
    ["today", t.navToday, "home"],
    ["community", t.navCommunity, "groups"],
    ["exercise", t.navExercise, "book"],
    ["progress", d.navProgress, "chart"],
    ["plant", d.navPlant, "plant"],
    ["settings", t.settings, "settings"],
  ] as const;
  const renderItems = (personal: boolean) => items.slice(personal ? 3 : 0, personal ? 6 : 3).map(([id,label,icon]) => (
    <button key={id} aria-current={id === active ? "page" : undefined} onClick={() => onChange(id)}
      className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 text-sm font-bold lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-left lg:text-[15px] lg:font-semibold ${id === active ? "bg-[#e5efdf] text-green lg:font-bold" : "text-muted hover:bg-paper"}`}>
      <Icon name={icon}/><span>{label}</span>
    </button>
  ));
  return (
    <aside className="design fixed inset-x-0 bottom-0 z-20 flex flex-col border-line bg-[#fcfdf9] max-lg:border-t lg:inset-y-0 lg:right-auto lg:w-[234px] lg:overflow-auto lg:border-r lg:px-5 lg:py-7">
      <button onClick={() => onChange("today")} className="mb-10 hidden self-start pl-2 lg:block"><Brand/></button>
      <nav ref={nav} aria-label={t.navLabel} className="root-nav grid grid-cols-3 px-2 pt-1 pb-[max(5px,env(safe-area-inset-bottom))] lg:grid-cols-1 lg:gap-1 lg:p-0">
        {renderItems(false)}
      </nav>
      <nav className="mt-6 hidden gap-1 border-t border-line pt-5 lg:grid" aria-label={d.navPersonal}>
        <p className="mb-1 px-3 text-xs font-bold tracking-[.12em] text-muted uppercase">{d.yourSpace}</p>
        {renderItems(true)}
      </nav>
      <button onClick={() => onChange("settings")} className="mt-auto hidden rounded-2xl bg-[#edf2e5] p-4 text-left hover:bg-[#e5efdf] lg:block">
        <span className="flex justify-between gap-2"><Icon name="plant" size={17}/><Icon name="arrow" size={16}/></span>
        <span className="mt-2 block font-display text-[18px]">{d.setupHeadline}</span>
        <span className="text-sm text-muted">{d.reviewSetup}</span>
      </button>
    </aside>
  );
}
