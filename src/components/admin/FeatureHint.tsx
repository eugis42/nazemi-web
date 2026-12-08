'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'

type Side = 'top' | 'bottom' | 'left' | 'right'

type Props = {
  anchor: Element
  title: string
  body: string
  side?: Side
  onDismiss: () => void
}

type Pos = { top: number; left: number }
type Hole = { x: number; y: number; w: number; h: number; r: number }

const STAGE_PADDING = 8
const STAGE_RADIUS = 6

function markerPos(anchor: Element): Pos {
  const rect = anchor.getBoundingClientRect()
  return {
    top: Math.max(4, rect.top - 6),
    left: Math.min(window.innerWidth - 28, rect.right - 10),
  }
}

function tipPos(anchor: Element, tip: HTMLElement | null, side: Side): Pos {
  const rect = anchor.getBoundingClientRect()
  const tipW = tip?.offsetWidth ?? 280
  const tipH = tip?.offsetHeight ?? 120
  const gap = 14

  let top = rect.bottom + gap
  let left = rect.left

  if (side === 'top') {
    top = rect.top - tipH - gap
    left = rect.left
  } else if (side === 'left') {
    top = rect.top
    left = rect.left - tipW - gap
  } else if (side === 'right') {
    top = rect.top
    left = rect.right + gap
  } else {
    top = rect.bottom + gap
    left = Math.min(rect.left, window.innerWidth - tipW - 12)
  }

  left = Math.max(12, Math.min(left, window.innerWidth - tipW - 12))
  top = Math.max(12, Math.min(top, window.innerHeight - tipH - 12))
  return { top, left }
}

function holeFromAnchor(anchor: Element): Hole {
  const rect = anchor.getBoundingClientRect()
  return {
    x: Math.max(0, rect.left - STAGE_PADDING),
    y: Math.max(0, rect.top - STAGE_PADDING),
    w: rect.width + STAGE_PADDING * 2,
    h: rect.height + STAGE_PADDING * 2,
    r: STAGE_RADIUS,
  }
}

/** True when any part of the anchor intersects the visual viewport. */
function isAnchorInViewport(anchor: Element): boolean {
  const rect = anchor.getBoundingClientRect()
  return (
    rect.bottom > 0 &&
    rect.right > 0 &&
    rect.top < window.innerHeight &&
    rect.left < window.innerWidth
  )
}

/** Rounded-rect path for SVG evenodd cutout (driver-style stage). */
function roundedRectPath(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.min(r, w / 2, h / 2)
  return [
    `M${x + rr},${y}`,
    `H${x + w - rr}`,
    `A${rr},${rr} 0 0 1 ${x + w},${y + rr}`,
    `V${y + h - rr}`,
    `A${rr},${rr} 0 0 1 ${x + w - rr},${y + h}`,
    `H${x + rr}`,
    `A${rr},${rr} 0 0 1 ${x},${y + h - rr}`,
    `V${y + rr}`,
    `A${rr},${rr} 0 0 1 ${x + rr},${y}`,
    'Z',
  ].join(' ')
}

/**
 * Quiet marker on the control. Tip opens only after click — never auto.
 * Spotlight matches Driver.js (dim + undarkened stage around the control).
 */
export function FeatureHint({ anchor, title, body, side = 'bottom', onDismiss }: Props) {
  const tipRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [inView, setInView] = useState(() => isAnchorInViewport(anchor))
  const [mPos, setMPos] = useState<Pos>(() => markerPos(anchor))
  const [tPos, setTPos] = useState<Pos>({ top: 0, left: 0 })
  const [hole, setHole] = useState<Hole>(() => holeFromAnchor(anchor))
  const [viewport, setViewport] = useState({ w: 0, h: 0 })

  useLayoutEffect(() => {
    const visible = isAnchorInViewport(anchor)
    setInView(visible)
    setMPos(markerPos(anchor))
    setHole(holeFromAnchor(anchor))
    setViewport({ w: window.innerWidth, h: window.innerHeight })
    if (open && visible) setTPos(tipPos(anchor, tipRef.current, side))
    if (open && !visible) setOpen(false)
  }, [anchor, open, side])

  useEffect(() => {
    const update = () => {
      const visible = isAnchorInViewport(anchor)
      setInView(visible)
      if (!visible) {
        setOpen(false)
        return
      }
      setMPos(markerPos(anchor))
      setHole(holeFromAnchor(anchor))
      setViewport({ w: window.innerWidth, h: window.innerHeight })
      if (open) setTPos(tipPos(anchor, tipRef.current, side))
    }
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
    }
  }, [anchor, open, side])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const overlayPath =
    viewport.w > 0
      ? `M0,0H${viewport.w}V${viewport.h}H0Z ${roundedRectPath(hole.x, hole.y, hole.w, hole.h, hole.r)}`
      : ''

  if (!inView && !open) return null

  return (
    <>
      {inView ? (
        <button
          aria-expanded={open}
          aria-label={`Tutorial tip: ${title}`}
          className="nazemi-feature-hint-marker"
          onClick={() => setOpen((v) => !v)}
          style={{ top: mPos.top, left: mPos.left }}
          type="button"
        >
          <span className="nazemi-feature-hint-marker__pulse" aria-hidden="true" />
          i
        </button>
      ) : null}

      {open ? (
        <>
          <svg
            aria-hidden="true"
            className="nazemi-feature-hint-overlay"
            height={viewport.h}
            onClick={() => setOpen(false)}
            width={viewport.w}
          >
            <path d={overlayPath} fillRule="evenodd" />
          </svg>
          <div
            ref={tipRef}
            aria-live="polite"
            className="nazemi-feature-hint nazemi-help-popover"
            role="dialog"
            style={{ top: tPos.top, left: tPos.left }}
          >
            <button
              aria-label="Minimalizovat"
              className="nazemi-feature-hint__minimise"
              onClick={() => setOpen(false)}
              type="button"
            >
              <svg aria-hidden="true" height="12" viewBox="0 0 12 12" width="12">
                <path d="M2 9h8" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.75" />
              </svg>
            </button>
            <p className="nazemi-help-popover__title">{title}</p>
            <p className="nazemi-help-popover__body">{body}</p>
            <div className="nazemi-help-popover__actions">
              <button className="nazemi-help-popover__btn" onClick={onDismiss} type="button">
                Rozumím (zavřít)
              </button>
            </div>
          </div>
        </>
      ) : null}
    </>
  )
}
