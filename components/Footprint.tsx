export function Footprint({ size = 29, right = false }: { size?: number; right?: boolean }) {
  return (
    <svg width={size * 0.72} height={size} viewBox="0 0 22 32" aria-hidden="true" fill="currentColor">
      <g transform={right ? "translate(22 0) scale(-1 1)" : undefined}>
        <path d="M4 16C2 12 6 8 13 8C20 8 22 13 17 18C12 23 16 28 12 30C7 33 5 27 5 23Z" />
        <circle cx="17.7" cy="3.9" r="3.1" />
        <circle cx="11.7" cy="3.5" r="2.1" />
        <circle cx="7.3" cy="5.1" r="1.7" />
        <circle cx="4.1" cy="7.5" r="1.45" />
        <circle cx="2" cy="10.4" r="1.2" />
      </g>
    </svg>
  );
}
