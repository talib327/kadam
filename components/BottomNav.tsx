"use client";

import type { Messages } from "@/messages";
import { Icon } from "./Icon";

export type AppTab = "today" | "exercise" | "community" | "progress";

type Props = {
  active: AppTab;
  t: Messages;
  onChange: (tab: AppTab) => void;
};

export function BottomNav({ active, t, onChange }: Props) {
  const items: { id: AppTab; label: string; icon: "footprint" | "yoga" | "group" | "stats" }[] = [
    { id: "today", label: t.navToday, icon: "footprint" },
    { id: "exercise", label: t.navExercise, icon: "yoga" },
    { id: "community", label: t.navCommunity, icon: "group" },
    { id: "progress", label: t.navProgress, icon: "stats" },
  ];

  return (
    <nav className="bottom-nav bottom-nav-4" aria-label={t.navLabel}>
      {items.map((item) => {
        const isCurrent = active === item.id;
        return (
          <button
            key={item.id}
            type="button"
            className={isCurrent ? "nav-item active" : "nav-item"}
            aria-current={isCurrent ? "page" : undefined}
            onClick={() => onChange(item.id)}
          >
            <Icon name={item.icon} size={24} />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
