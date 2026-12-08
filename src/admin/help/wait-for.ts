/** Poll DOM until selector matches or timeout. */

export function waitForSelector(
  selector: string,
  opts?: { signal?: AbortSignal; timeoutMs?: number; root?: ParentNode },
): Promise<Element | null> {
  const timeoutMs = opts?.timeoutMs ?? 8000
  const root = opts?.root ?? document
  const signal = opts?.signal

  return new Promise((resolve) => {
    const started = Date.now()
    const tick = () => {
      if (signal?.aborted) {
        resolve(null)
        return
      }
      const el = root.querySelector(selector)
      if (el) {
        resolve(el)
        return
      }
      if (Date.now() - started > timeoutMs) {
        resolve(null)
        return
      }
      window.setTimeout(tick, 80)
    }
    tick()
  })
}

export function waitForAnySelector(
  selectors: string[],
  opts?: { signal?: AbortSignal; timeoutMs?: number },
): Promise<Element | null> {
  const timeoutMs = opts?.timeoutMs ?? 8000
  const signal = opts?.signal

  return new Promise((resolve) => {
    const started = Date.now()
    const tick = () => {
      if (signal?.aborted) {
        resolve(null)
        return
      }
      for (const sel of selectors) {
        const el = document.querySelector(sel)
        if (el) {
          resolve(el)
          return
        }
      }
      if (Date.now() - started > timeoutMs) {
        resolve(null)
        return
      }
      window.setTimeout(tick, 80)
    }
    tick()
  })
}
