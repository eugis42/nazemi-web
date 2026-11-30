'use client'

/**
 * Open-box / “space” mark with a binder — reads as non-breaking space in a 20×20 toolbar.
 */
export function NbspIcon() {
  return (
    <svg
      aria-hidden="true"
      className="icon"
      fill="none"
      focusable="false"
      height="20"
      viewBox="0 0 20 20"
      width="20"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Left / right ticks = word edges */}
      <path
        d="M5 5.5v9M15 5.5v9"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.75"
      />
      {/* Bottom binder = non-breaking tie */}
      <path
        d="M5 14.5h10"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.75"
      />
      {/* Mid dots = the space itself */}
      <circle cx="8.5" cy="10" fill="currentColor" r="1.1" />
      <circle cx="11.5" cy="10" fill="currentColor" r="1.1" />
    </svg>
  )
}
