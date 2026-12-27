import { useId } from 'react'

const icons = {
  home: 'M3 10l9-7 9 7v10H3z M9 20v-7h6v7',
  groups: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-4 M16 3a4 4 0 0 1 0 8',
  book: 'M12 6C9 3 5 3 2 4v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-3-1-7-1-10 2z M12 6v15',
  chart: 'M4 4v16h16 M8 15l4-5 4 2 4-6 M17 6h3v3',
  plant: 'M12 22v-8 M12 15C5 15 2 11 2 6c6 0 10 3 10 9z M12 12c0-6 3-10 10-10 0 6-4 10-10 10z',
  settings: 'M9 3h6l.7 3 2 .9 2.7-.9 2 4.3-2.2 1.7v2l2.2 1.7-2 4.3-2.7-.9-2 .9L15 23H9l-.7-3-2-.9-2.7.9-2-4.3L4 14v-2l-2.4-1.7 2-4.3 2.7.9 2-.9z M15 13a3 3 0 1 0-6 0 3 3 0 0 0 6 0z',
  globe: 'M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0z M2 12h20 M12 2a16 16 0 0 1 0 20 16 16 0 0 1 0-20z',
  down: 'm6 9 6 6 6-6', arrow: 'M4 12h15m-6-6 6 6-6 6', back: 'M20 12H5m6-6-6 6 6 6',
  play: 'm8 5 12 7-12 7z', plus: 'M12 5v14M5 12h14',
  clock: 'M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0z M12 6v6l4 2',
  flame: 'M12 22c-5 0-8-3-8-7 0-3 2-6 4-7 0 3 1 4 2 4 3-4 3-7 2-10 5 4 8 8 8 13 0 4-3 7-8 7z M12 22c-3-1-3-4 0-7 3 3 3 6 0 7z',
  target: 'M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0z M18 12a6 6 0 1 0-12 0 6 6 0 0 0 12 0z M12 12h.01',
  mic: 'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0z M5 10v2a7 7 0 0 0 14 0v-2 M12 19v3 M9 22h6',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  close: 'm6 6 12 12M6 18 18 6', check: 'm5 12 4 4L19 6', walk: 'M14 4a2 2 0 1 0 0 .01 M8 22l3-6m5 6-3-6-1-5m-7 3 4-2 3-4 4 5h4',
  heart: 'M20 5a5 5 0 0 0-8 2 5 5 0 0 0-8-2c-5 5 4 12 8 15 4-3 13-10 8-15z',
  speaker: 'M3 9h4l5-4v14l-5-4H3z M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
}
export type IconName = keyof typeof icons
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={icons[name]} /></svg>
}
export function Brand() {
  return <span className="flex items-center gap-2.5"><span className="grid size-10 place-items-center rounded-[13px] bg-green text-[#e4edb7]"><svg aria-hidden="true" width="26" height="26" viewBox="0 0 30 30" fill="currentColor"><path d="M7 24C5 18 8 12 16 11c0 7-3 12-9 13ZM14 24c1-7 5-10 11-11-1 7-5 11-11 11Z"/><circle cx="20" cy="7" r="2.25"/></svg></span><span className="font-display text-[30px] font-semibold tracking-[-.05em]">Kadam<span className="text-[#668451]">.</span></span></span>
}
export function PlantArt({ stage = 0 }: { stage?: number }) {
  const id = useId()
  const height = [0, 27, 47, 65, 83, 101, 118, 134][stage]
  const ground = stage < 4 ? 135 : 159
  const top = ground - height
  return <svg aria-hidden="true" viewBox="0 0 230 190" className="h-full w-full">
    <defs><pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".55" fill="#496745" opacity=".24"/></pattern></defs>
    <circle cx="115" cy="91" r="75" fill="#e1eacb"/><circle cx="115" cy="91" r="75" fill={`url(#${id})`}/>
    <path d="M39 149q21-15 45 2m76-2q22-11 37-2" fill="none" stroke="#bdcda5" strokeWidth="2" strokeLinecap="round"/>
    <ellipse cx="115" cy="162" rx={stage >= 4 ? 65 : 48} ry="8" fill="#cbd8ae"/>
    {stage < 4 && <><ellipse cx="115" cy="134" rx="30" ry="6" fill="#79533d"/><path d="M86 135h58l-8 24q-1 5-7 5h-28q-5 0-7-5z" fill="#b96d51"/><path d="M121 137h23l-8 22q-1 5-7 5h-13z" fill="#a25541"/><rect x="84" y="133" width="62" height="7" rx="3" fill="#d68b69"/></>}
    {!stage ? <><ellipse cx="112" cy="128" rx="10" ry="6" transform="rotate(-22 112 128)" fill="#be8755"/><path d="M114 129q10-3 12-11" fill="none" stroke="#53734b" strokeWidth="2.4" strokeLinecap="round"/></> : <>
      <path d={`M115 ${ground}Q${stage >= 5 ? 107 : 113} ${top + 22} 116 ${top}`} fill="none" stroke={stage >= 4 ? '#72543c' : '#416545'} strokeWidth={stage >= 5 ? stage * 1.65 : stage + 1} strokeLinecap="round"/>
      {stage < 5 ? Array.from({ length: stage + 1 }, (_, i) => <path key={i} d="M0 0Q-23 3-30-19Q-9-23 0 0Z" transform={`translate(115 ${top + 6 + i * 11}) scale(${i % 2 ? -1 : 1} 1) rotate(${i === 0 ? 20 : 0})`} fill={['#698b51', '#3a7049', '#91a762'][i % 3]}/>) : <>
        <path d={`M113 ${ground - 29}L${stage === 7 ? 59 : 82} ${top + 36}M114 ${ground - 44}L${stage === 7 ? 167 : 151} ${top + 31}`} stroke="#72543c" strokeWidth={stage} fill="none" strokeLinecap="round"/>
        {(stage === 5 ? [[90, 78, 27], [138, 71, 29], [113, 52, 31]] : stage === 6 ? [[65, 80, 30], [153, 76, 34], [105, 70, 37], [108, 42, 33]] : [[56, 75, 33], [90, 58, 42], [144, 51, 41], [174, 78, 34], [117, 81, 40], [119, 39, 32]]).map(([x, y, r], i) => <path key={i} d={`M${x - r} ${y}c0 ${-r * .66} ${r * .54} ${-r} ${r} ${-r * .85} ${r * .61} ${-r * .38} ${r * 1.02} ${r * .36} ${r} ${r * .85} ${r * .12} ${r * .56} ${-r * .48} ${r * .88} ${-r} ${r * .8} ${-r * .8} ${r * .19} ${-r} ${-r * .3} ${-r} ${-r * .8}Z`} fill={['#779759', '#527c4e', '#659156', '#496e48', '#3f7049', '#88a563'][i]}/>)}
      </>}
    </>}
    <path d="M191 43h12m-6-6v12M31 99h10m-5-5v10" stroke="#849b68" strokeWidth="1.5" strokeLinecap="round"/>
  </svg>
}
export function GroupArt() {
  return <svg aria-hidden="true" viewBox="0 0 230 190" className="h-full w-full"><circle cx="127" cy="91" r="71" fill="#f4dfbb"/><path d="M59 149q63-15 140 0" fill="none" stroke="#e4c496" strokeWidth="4" strokeLinecap="round"/><path d="M59 146q0-42 35-43 30 0 37 43Z" fill="#6d8760"/><path d="M83 110v-17h20v17q-11 12-20 0" fill="#ad634e"/><path d="M74 70q3-20 23-18 24 1 20 26l-5 15H78Z" fill="#43483a"/><path d="M79 73q19 1 28-9l6 13q-1 23-17 25-15-1-17-29" fill="#c78163"/><path d="M114 147q4-45 38-46 31 0 40 46Z" fill="#b96856"/><path d="M143 105V90h18v15q-8 12-18 0" fill="#a76745"/><path d="M134 71q-10-23 12-29 23-6 30 18l-3 20Z" fill="#e8e2cf"/><path d="M137 64q12 2 24-7l10 13q-2 26-17 27-15 0-17-33" fill="#bc8056"/><path d="M88 87q6 6 12 0m48-6q5 6 11 0" fill="none" stroke="#643727" strokeWidth="1.8" strokeLinecap="round"/><path d="M58 64h12m-6-6v12m116 22h12m-6-6v12" stroke="#ba8858" strokeWidth="1.8" strokeLinecap="round"/></svg>
}
