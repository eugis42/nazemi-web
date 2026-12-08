/**
 * Prefer a tighter marker target than the raw matched field wrapper.
 * - Tabs → last visible tab button (not end of whole tabs block)
 * - Checkbox → label text (not the input square)
 */
export function resolveHintAnchor(el: Element): Element {
  const tabsRoot =
    el.closest('.tabs-field') ??
    (el.classList.contains('tabs-field__tabs') ? el.closest('.tabs-field') : null) ??
    (el.matches('.tabs-field__tabs, .tabs-field') ? el : null)

  if (tabsRoot) {
    const buttons = [
      ...tabsRoot.querySelectorAll('.tabs-field__tab-button:not(.tabs-field__tab-button--hidden)'),
    ].filter((btn) => btn instanceof HTMLElement && btn.offsetParent !== null)
    if (buttons.length > 0) return buttons[buttons.length - 1]!
  }

  const fieldRoot =
    el.closest('.field-type.checkbox, .checkbox-input') ??
    (el.querySelector('.checkbox-input') ? el : null)

  if (fieldRoot) {
    const scope = fieldRoot.closest('.field-type') ?? fieldRoot
    const label =
      scope.querySelector('label.field-label') ??
      scope.querySelector('.checkbox-input label') ??
      scope.querySelector('label')
    if (label) return label
  }

  return el
}
