import { driver, type DriveStep } from 'driver.js'

import type { HelpId } from '@/admin/help/storage'
import { markDone } from '@/admin/help/storage'

type StartTourOpts = {
  id: HelpId
  steps: DriveStep[]
  minSteps?: number
  onEnd?: () => void
}

/** Shared Driver.js starter — Czech chrome, marks help id done on close. */
export function startHelpTour({ id, steps, minSteps = 2, onEnd }: StartTourOpts): boolean {
  if (steps.length < minSteps) return false

  const tour = driver({
    animate: true,
    allowClose: true,
    // Opacity 1 — real dim lives in CSS `--nazemi-help-overlay-fill` (same as tips).
    overlayOpacity: 1,
    smoothScroll: true,
    stagePadding: 8,
    stageRadius: 6,
    popoverOffset: 14,
    showProgress: true,
    progressText: '{{current}} / {{total}}',
    nextBtnText: 'Další',
    prevBtnText: 'Zpět',
    doneBtnText: 'Hotovo',
    popoverClass: 'nazemi-driver-popover',
    steps,
    onDestroyStarted: (_el, _step, { driver: d }) => {
      markDone(id)
      d.destroy()
    },
    onDestroyed: () => {
      markDone(id)
      // Tips stay hidden until tour fully gone (body.driver-active cleared).
      onEnd?.()
    },
  })

  tour.drive()
  return true
}
