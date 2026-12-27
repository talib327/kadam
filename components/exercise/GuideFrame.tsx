import type { Lang } from "@/lib/types";
import { copy } from "../design/ui";

const colors = ["#e7efdc", "#f4e8d8", "#e1eeea", "#ede7f1", "#f3e4da"];

// Figma placeholder for unreviewed previews. Approved steps use their own drawings.
export function GuideFrame({variant,step=0,lang}: {variant:number; step?:number; lang:Lang}) {
  const color = colors[variant % colors.length];
  const t = copy(lang);
  return <div className="relative grid min-h-32 place-items-center overflow-hidden" style={{ backgroundColor: color }}>
    <svg aria-hidden="true" viewBox="0 0 310 165" className="h-full max-h-64 w-full max-w-[440px]">
      <circle cx="155" cy="78" r="63" fill="#fff" opacity=".46"/>
      <path d="M57 127h190M75 139h157" stroke="#68856b" strokeOpacity=".4" strokeWidth="1.5" strokeLinecap="round"/>
      <path d="M76 46h12m-6-6v12m143 38h12m-6-6v12" stroke="#557553" strokeWidth="1.5" strokeLinecap="round"/>
      {variant === 3 ? <path d="M132 33v94m0-79h72l-20 76m-52-76-23 76" fill="none" stroke="#648268" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/> : <path d="M125 92V58q0-9 9-9h24q8 0 8 9v34m-44 31 6-29h62l8 29m-37-29-4 29" fill="none" stroke="#648268" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/>}
      <rect x={step === 0 ? 68 : step === 1 ? 124 : 177} y={step === 1 ? 36 : 61} width="61" height="56" rx="12" fill="#fcfdf9" stroke="#24513b" strokeWidth="2"/>
      {step === 1 ? <path d="m149 50 15 14-15 14z" fill="#24513b" transform="translate(0 1)"/> : step === 2 ? <path d="m194 90 9 8 17-20" fill="none" stroke="#24513b" strokeWidth="3" strokeLinecap="round"/> : <path d="M84 78h28m-28 10h22m-22 10h16" stroke="#24513b" strokeWidth="2.5" strokeLinecap="round"/>}
      {[0, 1, 2].map(i => <circle key={i} cx={144 + i * 12} cy="150" r={step === i ? 4 : 2.5} fill={step === i ? '#24513b' : '#7d9479'}/>)}
    </svg>
    <span className="absolute top-2 left-2 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-green">{t('Demo preview', 'डेमो झलक', 'ಮಾದರಿ ಮುನ್ನೋಟ','নমুনা প্রিভিউ')}</span>
  </div>
}
