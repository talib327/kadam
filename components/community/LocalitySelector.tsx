"use client";

import { useRef, useState } from "react";
import { MapPin, Pencil } from "lucide-react";
import { DEMO_LOCALITIES } from "@/lib/community/invitations";
import type { Messages } from "@/messages";
import styles from "./GroupsHome.module.css";

type Props = {
  value: string;
  t: Messages;
  onChange: (locality: string) => void;
};

export function LocalitySelector({ value, t, onChange }: Props) {
  const c = t.community;
  const [expanded, setExpanded] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const change = useRef<HTMLButtonElement>(null);

  return (
    <div className={styles.locality}>
      <div className={styles.locationRow}>
        <MapPin size={28} aria-hidden />
        <div>
          <label htmlFor="community-locality">{c.localityLabel}</label>
          <input
            id="community-locality"
            ref={input}
            type="text"
            placeholder={c.localityPlaceholder}
            value={value}
            maxLength={40}
            aria-describedby="locality-note"
            onChange={(e) => onChange(e.target.value)}
          />
        </div>
        <button
          ref={change}
          className={styles.textAction}
          type="button"
          aria-controls="locality-options"
          aria-expanded={expanded}
          onClick={() => {
            setExpanded(!expanded);
            if (!expanded) {
              input.current?.focus();
              input.current?.select();
            }
          }}
        >
          <Pencil size={18} aria-hidden />
          {expanded ? t.done : c.changeLocality}
        </button>
      </div>
      <div id="locality-options" hidden={!expanded} role="group" aria-label={c.localityLabel}>
        <div className={styles.options}>
          {DEMO_LOCALITIES.map((loc) => (
            <button
              key={loc}
              type="button"
              aria-pressed={value.trim().toLowerCase() === loc.toLowerCase()}
              onClick={() => {
                onChange(loc);
                setExpanded(false);
                change.current?.focus();
              }}
            >
              {loc}
            </button>
          ))}
        </div>
      </div>
      <p id="locality-note">{c.localityNote}</p>
    </div>
  );
}
