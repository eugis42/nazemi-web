'use client'

type Props = {
  title: string
  body: string
  onAccept: () => void
  onDecline: () => void
  /** Unique ids when several prompts share the dock */
  titleId?: string
  descId?: string
}

/** Tabler `school` outline — https://tabler.io/icons?icon=school */
function SchoolIcon() {
  return (
    <svg
      aria-hidden="true"
      className="nazemi-tour-prompt__icon"
      fill="none"
      height="28"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      width="28"
    >
      <path d="M0 0h24v24H0z" fill="none" stroke="none" />
      <path d="M22 9l-10 -4l-10 4l10 4l10 -4v6" />
      <path d="M6 10.6v5.4a6 3 0 0 0 12 0v-5.4" />
    </svg>
  )
}

/** Bottom-right opt-in before a Driver.js tour — same chrome as tip / tour popovers. */
export function AdminTourPrompt({
  title,
  body,
  onAccept,
  onDecline,
  titleId = 'nazemi-tour-prompt-title',
  descId = 'nazemi-tour-prompt-desc',
}: Props) {
  return (
    <div
      aria-describedby={descId}
      aria-labelledby={titleId}
      className="nazemi-tour-prompt nazemi-help-popover"
      role="dialog"
    >
      <div className="nazemi-tour-prompt__head">
        <SchoolIcon />
        <p className="nazemi-help-popover__title" id={titleId}>
          {title}
        </p>
      </div>
      <p className="nazemi-help-popover__body" id={descId}>
        {body}
      </p>
      <div className="nazemi-help-popover__actions">
        <button className="nazemi-help-popover__btn" onClick={onDecline} type="button">
          Teď ne
        </button>
        <button className="nazemi-help-popover__btn" onClick={onAccept} type="button">
          Ano, ukázat
        </button>
      </div>
    </div>
  )
}
