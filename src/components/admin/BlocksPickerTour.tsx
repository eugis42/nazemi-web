'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import {
  BLOCKS_PICKER_STEPS,
  type BlocksPickerStep,
} from '@/admin/help/blocks-picker-copy'
import {
  TOUR_IDS,
  isDone,
  isHelpDisabled,
  isPromptDeclined,
  markDone,
  markPromptDeclined,
} from '@/admin/help/storage'
import { TOUR_PROMPTS } from '@/admin/help/registry'
import { AdminTourPrompt } from '@/components/admin/AdminTourPrompt'

const HIGHLIGHT_CLASS = 'nazemi-blocks-tour-highlight'

function findDrawerRoot(): HTMLElement | null {
  const blocks = document.querySelector('.blocks-drawer__blocks')
  if (blocks instanceof HTMLElement) {
    return blocks.closest('.drawer__content, .drawer, dialog, [role="dialog"]') as HTMLElement | null
      ?? blocks
  }
  return document.querySelector('.blocks-drawer') as HTMLElement | null
}

function findBlockCard(label: string): HTMLElement | null {
  const needle = label.trim().toLowerCase()
  for (const li of document.querySelectorAll('.blocks-drawer__block')) {
    if (!(li instanceof HTMLElement)) continue
    const text = li.textContent?.trim().toLowerCase() ?? ''
    if (text === needle || text.includes(needle)) return li
  }
  return null
}

/** Walk drawer cards top→bottom so tour follows selector order (no group jumping). */
function stepsForOpenDrawer(): BlocksPickerStep[] {
  const byLabel = new Map(
    BLOCKS_PICKER_STEPS.map((step) => [step.label.trim().toLowerCase(), step]),
  )
  const ordered: BlocksPickerStep[] = []
  const seen = new Set<string>()

  for (const li of document.querySelectorAll('.blocks-drawer__block')) {
    if (!(li instanceof HTMLElement)) continue
    const text = li.textContent?.trim().toLowerCase() ?? ''
    if (!text) continue

    let matched: BlocksPickerStep | undefined
    for (const [label, step] of byLabel) {
      if (seen.has(step.slug)) continue
      if (text === label || text.includes(label)) {
        matched = step
        break
      }
    }
    if (!matched) continue
    seen.add(matched.slug)
    ordered.push(matched)
  }

  return ordered
}

function clearHighlight() {
  document.querySelectorAll(`.${HIGHLIGHT_CLASS}`).forEach((el) => {
    el.classList.remove(HIGHLIGHT_CLASS)
  })
}

function highlightCard(label: string) {
  clearHighlight()
  const card = findBlockCard(label)
  if (!card) return
  card.classList.add(HIGHLIGHT_CLASS)
  card.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}

type Phase = 'idle' | 'prompt' | 'tour'

/**
 * First time Payload blocks drawer (big Add Block picker) opens → opt-in
 * then step through each visible block with production screenshot.
 */
export function BlocksPickerTour() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [steps, setSteps] = useState<BlocksPickerStep[]>([])
  const [index, setIndex] = useState(0)
  const armedRef = useRef(false)

  const finish = useCallback(() => {
    markDone(TOUR_IDS.blocksPicker)
    clearHighlight()
    setPhase('idle')
    setSteps([])
    setIndex(0)
    armedRef.current = false
  }, [])

  const tryArm = useCallback(() => {
    if (isHelpDisabled()) return
    if (isDone(TOUR_IDS.blocksPicker) || isPromptDeclined(TOUR_IDS.blocksPicker)) return
    if (!findDrawerRoot()) return
    const available = stepsForOpenDrawer()
    if (available.length < 3) return
    setSteps(available)
    setIndex(0)
    setPhase('prompt')
    armedRef.current = true
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return

    const tick = () => {
      const open = Boolean(findDrawerRoot())
      if (!open) {
        if (armedRef.current) {
          // Drawer closed mid-flow — pause; offer again next open until done/declined.
          clearHighlight()
          setPhase('idle')
          setSteps([])
          setIndex(0)
          armedRef.current = false
        }
        return
      }
      if (!armedRef.current && phase === 'idle') tryArm()
    }

    tick()
    const mo = new MutationObserver(tick)
    mo.observe(document.body, { childList: true, subtree: true })
    const poll = window.setInterval(tick, 600)
    return () => {
      mo.disconnect()
      window.clearInterval(poll)
      clearHighlight()
    }
  }, [finish, phase, tryArm])

  useEffect(() => {
    if (phase !== 'tour' || !steps[index]) return
    highlightCard(steps[index].label)
  }, [phase, steps, index])

  if (phase === 'idle' || steps.length === 0) return null

  const prompt = TOUR_PROMPTS[TOUR_IDS.blocksPicker]
  if (phase === 'prompt' && prompt) {
    const card = (
      <AdminTourPrompt
        body={prompt.body}
        descId="nazemi-tour-prompt-desc-blocksPicker"
        onAccept={() => {
          setPhase('tour')
          setIndex(0)
        }}
        onDecline={() => {
          markPromptDeclined(TOUR_IDS.blocksPicker)
          markDone(TOUR_IDS.blocksPicker)
          setPhase('idle')
          armedRef.current = false
        }}
        title={prompt.title}
        titleId="nazemi-tour-prompt-title-blocksPicker"
      />
    )
    const dock =
      typeof document !== 'undefined'
        ? document.getElementById('nazemi-tour-prompt-dock')
        : null
    return dock ? createPortal(card, dock) : <div className="nazemi-tour-prompts">{card}</div>
  }

  const step = steps[index]
  if (!step) return null
  const isLast = index >= steps.length - 1

  return (
    <div
      aria-labelledby="nazemi-blocks-tour-title"
      className="nazemi-blocks-tour nazemi-help-popover"
      role="dialog"
    >
      <p className="nazemi-help-popover__title" id="nazemi-blocks-tour-title">
        {step.title}
      </p>
      <p className="nazemi-help-popover__body">{step.body}</p>
      <div className="nazemi-blocks-tour__shot">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt={`Ukázka: ${step.title}`} src={step.image} />
      </div>
      <p className="nazemi-blocks-tour__progress">
        {index + 1} / {steps.length}
      </p>
      <div className="nazemi-help-popover__actions">
        <button
          className="nazemi-help-popover__btn"
          disabled={index === 0}
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          type="button"
        >
          Zpět
        </button>
        <button
          className="nazemi-help-popover__btn"
          onClick={() => {
            if (isLast) finish()
            else setIndex((i) => i + 1)
          }}
          type="button"
        >
          {isLast ? 'Hotovo' : 'Další'}
        </button>
      </div>
    </div>
  )
}
