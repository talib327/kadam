type Props = {
  active: boolean;
  viewBox?: string;
  isTree?: boolean;
};

/**
 * Lightweight, non-blocking falling water droplets and splash ripples.
 * Triggered when the user logs their first activity of the day or replays in dev preview.
 */
export function WateringAnimation({ active, viewBox = "0 0 360 250" }: Props) {
  if (!active) return null;
  const targetY = 214;
  const viewportTop = Number(viewBox.split(" ")[1]) || 0;
  const waterOffset = Math.max(0, viewportTop - 38);

  return (
    <svg className="watering-overlay" viewBox={viewBox} aria-hidden="true">
      {/* Gentle brass lota / watering arc */}
      <g transform={`translate(0 ${waterOffset})`}>
      <g className="water-can">
        <path
          d="M238 66 Q220 74 206 96"
          fill="none"
          stroke="#4BA3C7"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray="6 6"
          opacity="0.7"
        />
        <ellipse cx="250" cy="60" rx="16" ry="12" fill="#C98A3A" transform="rotate(-24 250 60)" />
        <path d="M238 63 L228 74 L232 76 L243 67 Z" fill="#A86D24" />
        <ellipse cx="256" cy="54" rx="8" ry="4" fill="#E3AC5C" transform="rotate(-24 256 54)" />
      </g>

      {/* Falling water droplets */}
      <g className="water-drops">
        <path className="drop drop-1" d="M174 96 C171 102 171 108 174 108 C177 108 177 102 174 96 Z" fill="#4FAAD1" />
        <path className="drop drop-2" d="M186 90 C183 96 183 102 186 102 C189 102 189 96 186 90 Z" fill="#6EC2E3" />
        <path className="drop drop-3" d="M166 108 C163 114 163 120 166 120 C169 120 169 114 166 108 Z" fill="#4FAAD1" />
        <path className="drop drop-4" d="M194 104 C191 110 191 116 194 116 C197 116 197 110 194 104 Z" fill="#6EC2E3" />
        <path className="drop drop-5" d="M180 112 C177 118 177 124 180 124 C183 124 183 118 180 112 Z" fill="#3B93B8" />
      </g>

      </g>

      {/* Soft soil splash ripples */}
      <g className="soil-ripples">
        <ellipse className="ripple ripple-1" cx="180" cy={targetY} rx="14" ry="3.5" fill="none" stroke="#6EC2E3" strokeWidth="2" />
        <ellipse className="ripple ripple-2" cx="180" cy={targetY} rx="24" ry="5" fill="none" stroke="#4FAAD1" strokeWidth="1.6" />
      </g>
    </svg>
  );
}
