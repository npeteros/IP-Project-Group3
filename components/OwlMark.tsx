/**
 * The Moodiary owl on its navy tile. Same artwork as `app/icon.svg` (the favicon); keep the two in
 * step. Fixed brand colours, so it looks the same in light and dark themes. Decorative by default,
 * since it sits next to the wordmark; pass `label` when it stands alone.
 */
export function OwlMark({ size = 32, label }: { size?: number; label?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className="flex-none"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <rect width="64" height="64" rx="15" fill="#284561" />
      <g transform="translate(0 -2)">
        <path d="M18 24l-.5-10.5 8.5 5.5zM46 24l.5-10.5-8.5 5.5z" fill="#a87b5d" />
        <path
          d="M32 16c10.5 0 17 7.5 17 18.5S42.5 55 32 55 15 45.5 15 34.5 21.5 16 32 16z"
          fill="#a87b5d"
        />
        <ellipse cx="32" cy="44" rx="10" ry="9" fill="#f4cbaf" />
        <path
          d="M28 41.5l2 1.6 2-1.6 2 1.6 2-1.6M29 46.5l2 1.6 2-1.6 2 1.6"
          fill="none"
          stroke="#a87b5d"
          strokeWidth="1.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="25" cy="29.5" r="7" fill="#fdfbf9" />
        <circle cx="39" cy="29.5" r="7" fill="#fdfbf9" />
        <circle cx="25.6" cy="30" r="3.2" fill="#1e1a14" />
        <circle cx="38.4" cy="30" r="3.2" fill="#1e1a14" />
        <circle cx="26.6" cy="29" r="1" fill="#fdfbf9" />
        <circle cx="39.4" cy="29" r="1" fill="#fdfbf9" />
        <path
          d="M29.6 35.5h4.8L32 39.2z"
          fill="#6e401e"
          stroke="#6e401e"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  )
}
