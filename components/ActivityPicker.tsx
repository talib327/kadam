import { ACTIVITIES, type Activity } from "@/lib/types";
import type { Messages } from "@/messages";
import { Icon } from "./Icon";

type Props = { t: Messages; selected: Activity[]; onChange: (selected: Activity[]) => void };

export function ActivityPicker({ t, selected, onChange }: Props) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {ACTIVITIES.map((a) => {
        const on = selected.includes(a);
        return (
          <button
            key={a}
            type="button"
            className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-line px-3 text-left text-sm font-semibold aria-pressed:border-green aria-pressed:bg-[#edf3e3]"
            aria-pressed={on}
            onClick={() => onChange(ACTIVITIES.filter((x) => (x === a ? !on : selected.includes(x))))}
          >
            <span className="grid size-4 shrink-0 place-items-center rounded border border-[#aab9aa] bg-white text-green">{on && <Icon name="check" size={14}/>}</span>
            {t.activity[a]}

          </button>
        );
      })}
    </div>
  );
}
