"use client";

import { DEMO_LOCALITIES } from "@/lib/community/invitations";
import type { Messages } from "@/messages";
import { Icon } from "@/components/Icon";

type Props = {
  value: string;
  t: Messages;
  onChange: (locality: string) => void;
};

export function LocalitySelector({ value, t, onChange }: Props) {
  const c = t.community;

  return (
    <div className="locality-box">
      <label htmlFor="community-locality" className="locality-label">
        <Icon name="location" size={20} />
        <span>{c.localityLabel}</span>
      </label>

      <input
        id="community-locality"
        type="text"
        className="locality-input"
        placeholder={c.localityPlaceholder}
        value={value}
        maxLength={40}
        onChange={(e) => onChange(e.target.value)}
      />

      <div className="chip-row" role="group" aria-label={c.localityLabel}>
        {DEMO_LOCALITIES.map((loc) => (
          <button
            key={loc}
            type="button"
            className="chip"
            aria-pressed={value.trim().toLowerCase() === loc.toLowerCase()}
            onClick={() => onChange(loc)}
          >
            {loc}
          </button>
        ))}
      </div>

      <p className="locality-note">{c.localityNote}</p>
    </div>
  );
}
