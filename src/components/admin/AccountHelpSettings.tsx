'use client'

import { useCallback, useEffect, useState, type ChangeEvent } from 'react'
import { Button, CheckboxInput, usePreferences } from '@payloadcms/ui'

import {
  HELP_MOBILE_MQ,
  HELP_PREF_KEY,
  clearAllDone,
  hydrateHelpPrefs,
  isAdminHelpMobile,
  isHelpDisabledByUser,
  isHelpHydrated,
  setHelpDisabled,
  subscribeHelpPrefs,
} from '@/admin/help/storage'

/**
 * Účet only — disable tutorial + reset all tours/tips (account prefs).
 */
export function AccountHelpSettingsField() {
  const { getPreference, setPreference } = usePreferences()
  const [onAccount, setOnAccount] = useState(false)
  const [disabled, setDisabled] = useState(false)
  const [ready, setReady] = useState(false)
  const [mobileOff, setMobileOff] = useState(false)
  const [resetNote, setResetNote] = useState<string | null>(null)

  useEffect(() => {
    setOnAccount(/\/admin\/account\/?$/.test(window.location.pathname))
    const mq = window.matchMedia(HELP_MOBILE_MQ)
    const syncMobile = () => setMobileOff(mq.matches || isAdminHelpMobile())
    syncMobile()
    mq.addEventListener('change', syncMobile)
    return () => mq.removeEventListener('change', syncMobile)
  }, [])

  useEffect(() => {
    if (!onAccount || mobileOff) return

    let cancelled = false
    const unsub = subscribeHelpPrefs(() => {
      setDisabled(isHelpDisabledByUser())
    })

    void (async () => {
      if (!isHelpHydrated()) {
        try {
          const raw = await getPreference(HELP_PREF_KEY)
          if (cancelled) return
          hydrateHelpPrefs(raw, (prefs) => {
            void setPreference(HELP_PREF_KEY, prefs)
          })
        } catch {
          if (cancelled) return
          hydrateHelpPrefs(null, (prefs) => {
            void setPreference(HELP_PREF_KEY, prefs)
          })
        }
      }
      if (cancelled) return
      setDisabled(isHelpDisabledByUser())
      setReady(true)
    })()

    return () => {
      cancelled = true
      unsub()
    }
  }, [onAccount, mobileOff, getPreference, setPreference])

  const onToggleDisable = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const checked = event.target.checked
    setHelpDisabled(checked)
    setDisabled(checked)
    setResetNote(null)
  }, [])

  const resetTutorial = useCallback(() => {
    clearAllDone()
    setHelpDisabled(false)
    setDisabled(false)
    setResetNote('Tutorial se znovu nabídne při další návštěvě příslušných stránek.')
  }, [])

  if (!onAccount) return null

  if (mobileOff) {
    return (
      <section
        aria-labelledby="nazemi-account-help-heading"
        className="nazemi-account-tour"
        data-tour="account-tour-restart"
      >
        <h3 className="nazemi-account-tour__heading" id="nazemi-account-help-heading">
          Tutorial
        </h3>
        <p className="nazemi-account-tour__desc">
          Tutorial a tipy jsou na mobilu vypnuté. Zapnou se automaticky na větším displeji.
        </p>
      </section>
    )
  }

  return (
    <section
      aria-labelledby="nazemi-account-help-heading"
      className="nazemi-account-tour"
      data-tour="account-tour-restart"
    >
      <h3 className="nazemi-account-tour__heading" id="nazemi-account-help-heading">
        Tutorial
      </h3>
      <p className="nazemi-account-tour__desc">
        Průvodce administrací a tipy u ovládacích prvků. Na mobilu je tutorial vypnutý.
      </p>

      <div className="nazemi-account-tour__row">
        <CheckboxInput
          checked={disabled}
          id="nazemi-help-disabled"
          label="Vypnout tutorial"
          name="nazemi-help-disabled"
          onToggle={onToggleDisable}
          readOnly={!ready}
        />
      </div>

      <div className="nazemi-account-tour__actions">
        <Button
          buttonStyle="secondary"
          disabled={!ready}
          margin={false}
          onClick={resetTutorial}
          type="button"
        >
          Obnovit tutorial
        </Button>
      </div>

      {resetNote ? <p className="nazemi-account-tour__desc">{resetNote}</p> : null}
    </section>
  )
}

/** @deprecated */
export const AccountTourRestartField = AccountHelpSettingsField
export const AccountTourRestart = AccountHelpSettingsField
