import type { ReactNode } from "react";
import type { Lang } from "@/lib/types";
import { Icon } from "./art";

export const panel = 'rounded-[23px] border border-line bg-white'
export const primary = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-green px-5 py-2.5 text-[15px] font-bold text-white transition hover:bg-[#173b2a] disabled:cursor-not-allowed disabled:bg-[#5e7164]'
export const secondary = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#ccd8c9] bg-white px-4 py-2.5 text-[15px] font-bold text-green transition hover:bg-[#edf4e9]'
export const link = 'inline-flex min-h-11 items-center gap-2 text-[15px] font-bold text-green hover:underline'
export const field = 'min-h-12 w-full rounded-xl border border-[#aab9aa] bg-white px-3 text-ink'

export function SectionTitle({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4"><h2 className="font-display text-[25px] font-semibold tracking-[-.025em]">{title}</h2>{children}</div>
}

export function Action({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return <button role="link" className={link} onClick={onClick}>{children}<Icon name="arrow" size={16}/></button>
}

export function copy(lang: Lang) {
  return (en: string, hi: string, kn: string, bn: string) => ({ en, hi, kn, bn })[lang];
}

export function BackToToday({lang,home}: {lang: Lang; home: () => void}) {
  return <Action onClick={home}>{copy(lang)("Back to Today","आज पर लौटें","ಇಂದಿಗೆ ಹಿಂತಿರುಗಿ","আজকের পাতায় ফিরুন")}</Action>
}
