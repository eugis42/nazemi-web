import type { BlockHeaderAction } from '@/components/frontend/BlockHeader'
import { resolveBlockActions, type BlockActionInput } from '@/lib/block-actions'
import { withSiteQuery } from '@/lib/content'
import { resolveNavTarget } from '@/lib/nav-target'

export type PillarLinkInput = {
  actions?: BlockActionInput[] | null
  /** Former single link — used while `actions` is empty. */
  buttonLabel?: string | null
  href?: string | null
  linkType?: 'internal' | 'external' | null
  reference?: unknown
}

type CardButton = { backgroundColor?: string | null; label: string; variant: string }

export type PillarLink =
  | { kind: 'none'; label?: string }
  | { kind: 'buttons'; actions: BlockHeaderAction[] }
  | (CardButton & { kind: 'form'; formId: number | string; formTitle: string })
  | (CardButton & { kind: 'link'; href: string; newTab: boolean })

/** One link → the whole card is the trigger; two or more → separate buttons. */
export function resolvePillarLink(pillar: PillarLinkInput, siteSlug: string): PillarLink {
  const actions = resolveBlockActions({ actions: pillar.actions, siteSlug }).filter(
    (action) => action.label,
  )
  if (actions.length > 1) return { kind: 'buttons', actions }

  const [action] = actions
  if (action) {
    const button = {
      backgroundColor: action.backgroundColor,
      label: action.label || '',
      variant: action.variant || 'outline',
    }
    if (action.formId != null) {
      return { ...button, kind: 'form', formId: action.formId, formTitle: action.formTitle || button.label }
    }
    return { ...button, kind: 'link', href: action.href || '#', newTab: Boolean(action.newTab) }
  }

  const target = resolveNavTarget({
    href: pillar.href,
    label: pillar.buttonLabel,
    linkType: pillar.linkType,
    reference: pillar.reference,
  })
  if (!target) return { kind: 'none', label: pillar.buttonLabel || undefined }
  const button = { label: target.label, variant: 'outline' }
  if (target.kind === 'form') {
    return { ...button, kind: 'form', formId: target.formId, formTitle: target.formTitle }
  }
  return { ...button, kind: 'link', href: withSiteQuery(target.href, siteSlug), newTab: false }
}
