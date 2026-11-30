// The chain-link icon from the brand logo, drawn in the site colours.
// Colours come from CSS variables so it follows light and dark mode:
// --logo-a (first link), --logo-b (second link and first spark).
export const MARK_VIEWBOX = '11 0 89 89';

const LogoMark = ({ size = 32, title, className = '' }) => (
  <svg
    viewBox={MARK_VIEWBOX}
    width={size}
    height={size}
    className={`shrink-0 ${className}`}
    role={title ? 'img' : undefined}
    aria-hidden={title ? undefined : true}
    aria-label={title}
  >
    <g transform="rotate(-45 50 50)" fill="none" strokeLinecap="round" strokeWidth="9">
      <path stroke="var(--logo-a)" d="M36 38H22a12 12 0 0 0 0 24h24a12 12 0 0 0 12-12" />
      <path stroke="var(--logo-b)" d="M64 62h14a12 12 0 0 0 0-24H54a12 12 0 0 0-12 12" />
      <g strokeWidth="5.5">
        <path stroke="var(--logo-b)" d="M91.4 36.6l5-5" />
        <path stroke="var(--logo-a)" d="M96.7 46.7l6.9-1.2" />
        <path stroke="var(--logo-a)" d="M95.2 58l6.4 3" />
      </g>
    </g>
  </svg>
);

export default LogoMark;
