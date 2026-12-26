// Single, decorative activity symbols for browsing. Instruction artwork belongs to the guide player.
const chair = <path d="M16 85V38m0 24h34v23" stroke="#78816c" strokeWidth="4" />;

const figures = {
  "neck-stretch": (
    <>
      {chair}
      <path d="M30 29Q24 40 29 57L57 58V84M30 29L39 43L51 46M32 58H44V84" />
      <circle cx="37" cy="15" r="10" />
      <path d="M51 6Q63 14 55 27" strokeWidth="3" />
    </>
  ),
  "shoulder-rolls": (
    <>
      <path d="M18 85V57H70V85" stroke="#78816c" strokeWidth="4" />
      <circle cx="44" cy="14" r="10" />
      <path d="M44 31V54M24 51Q24 30 37 30H51Q64 30 64 51M32 84V61Q44 53 56 61V84" />
      <path d="M13 33C4 21 21 13 25 24M63 24C68 12 85 23 75 33" strokeWidth="3" />
    </>
  ),
  "gentle-twist": (
    <>
      {chair}
      <circle cx="29" cy="14" r="10" />
      <path d="M31 30Q25 44 33 57H57L61 84M30 32L43 42L59 39M32 57H45V84" />
      <path d="M51 51Q85 49 73 35M73 35L72 41M73 35L79 38" strokeWidth="3" />
    </>
  ),
  "standing-tall": (
    <>
      <path d="M53 85V43H67V63H80V85M53 63H67" stroke="#78816c" strokeWidth="4" />
      <circle cx="28" cy="12" r="9" />
      <path d="M28 27V52M12 55Q11 27 26 27H31L43 40L57 41M20 84V54L28 49L36 54V84" />
    </>
  ),
  "chair-stand": (
    <>
      <path d="M10 85V39M10 62H39V85" stroke="#78816c" strokeWidth="4" />
      <circle cx="52" cy="12" r="9" />
      <path d="M46 26L30 49L55 58L50 84H65M44 29L57 41H76" />
    </>
  ),
};

export function GuideFigure({ slug }: { slug: string }) {
  if (!Object.hasOwn(figures, slug)) return null;
  return (
    <svg aria-hidden="true" viewBox="0 0 88 92" width="88" height="92"
      fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round">
      {figures[slug as keyof typeof figures]}
    </svg>
  );
}
