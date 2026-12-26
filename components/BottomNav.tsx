"use client";

import { BookOpen, House, UsersRound } from "lucide-react";
import type { Messages } from "@/messages";

export type AppTab = "today" | "exercise" | "community";

type Props = { active: AppTab; t: Messages; onChange: (tab: AppTab) => void };

export function BottomNav({ active, t, onChange }: Props) {
  const items = [
    ["today", t.navToday, House],
    ["community", t.navCommunity, UsersRound],
    ["exercise", t.navExercise, BookOpen],
  ] as const;
  return (
    <nav className="root-nav" aria-label={t.navLabel}>
      {items.map(([id, label, Symbol]) => (
        <button
          key={id}
          aria-current={id === active ? "page" : undefined}
          onClick={() => {
            onChange(id);
            window.scrollTo(0, 0);
          }}
        >
          <Symbol aria-hidden size={25} />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
