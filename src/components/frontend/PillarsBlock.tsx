import type { CSSProperties, ReactNode } from 'react'

import type { ContentBlock } from '@/components/frontend/BlockRenderers'

import { FileTextIcon } from '@/components/frontend/icons'
import { PillarFormCardClient } from '@/components/frontend/PillarFormCard'
import { FormOrLinkButton } from '@/components/frontend/FormOrLinkButton'
import { PillarsVenn } from '@/components/frontend/PillarsVenn'
import { BlockHeader, Button } from '@/components/frontend/ui'
import { resolveBlockActions, type BlockActionInput } from '@/lib/block-actions'
import { resolveColor } from '@/lib/colors'
import { isDocumentHref } from '@/lib/links'
import { resolvePillarLink } from '@/lib/pillar-link'

/** Document downloads (the Manifest PDF in the design) carry a file icon. */
function isDocumentAction({ href, label }: { href?: string; label?: string }) {
  return Boolean(isDocumentHref(href) || label?.includes('Manifest'))
}

const CARD_CLASS = 'flex flex-col justify-between gap-grid p-card lg:min-h-[482px]'

function PillarInner({
  body,
  buttons,
  color,
  title,
}: {
  body?: string
  buttons?: ReactNode
  color: string
  title?: string
}) {
  return (
    <>
      <div className="flex flex-col gap-grid">
        <span
          aria-hidden="true"
          className="size-[30px] shrink-0 rounded-full"
          style={{ backgroundColor: color }}
        />
        <h3 className="text-display">{title}</h3>
        <p className="text-body-inter">{body}</p>
      </div>
      {buttons}
    </>
  )
}

/** Server component — the Venn SVG is read from disk, so keep it out of client bundles. */
export async function PillarsBlock({
  block,
  siteSlug,
}: {
  block: ContentBlock
  siteSlug: string
}) {
  const pillars =
    (block.pillars as {
      actions?: BlockActionInput[] | null
      body?: string
      buttonLabel?: string
      color?: string
      href?: string
      linkType?: 'internal' | 'external' | null
      reference?: unknown
      title?: string
    }[]) || []
  const actions = resolveBlockActions({
    actions: block.actions as never,
    siteSlug,
  }).map((action) => {
    const doc = isDocumentAction({ href: action.href || undefined, label: action.label || undefined })
    if (!doc) return action
    return {
      ...action,
      external: false,
      icon: <FileTextIcon />,
      newTab: true,
    }
  })

  return (
    <section data-block="pillars">
      <div className="flex min-w-0 flex-col gap-card" data-component="pillars-block">
        <BlockHeader
          actions={actions}
          title={(block.title as string) || 'O co nám jde'}
        />
        <PillarsVenn />
        <div className="grid grid-cols-1 gap-grid lg:grid-cols-3">
          {pillars.map((pillar, index) => {
            const color = resolveColor(pillar.color) || 'var(--color-violet)'
            const cardStyle = { ['--pillar-dot' as string]: color } as CSSProperties
            const key = `${pillar.title}-${index}`
            const link = resolvePillarLink(pillar, siteSlug)
            const inner = (buttons?: ReactNode) => (
              <PillarInner
                body={pillar.body}
                buttons={buttons}
                color={color}
                title={pillar.title}
              />
            )

            // Several links: the card is not clickable, so nothing interactive is nested.
            if (link.kind === 'buttons') {
              return (
                <div className={CARD_CLASS} data-component="pillar-column" key={key} style={cardStyle}>
                  {inner(
                    <div className="flex flex-wrap gap-3">
                      {link.actions.map((action, actionIndex) => (
                        <FormOrLinkButton
                          backgroundColor={action.backgroundColor}
                          external={action.external}
                          formId={action.formId}
                          formTitle={action.formTitle}
                          href={action.href || '#'}
                          key={`${action.label}-${actionIndex}`}
                          newTab={action.newTab}
                          variant={action.variant || 'outline'}
                        >
                          {action.label}
                        </FormOrLinkButton>
                      ))}
                    </div>,
                  )}
                </div>
              )
            }

            if (link.kind === 'none') {
              return (
                <div
                  className={`card-tile ${CARD_CLASS}`}
                  data-component="pillar-column"
                  key={key}
                  style={cardStyle}
                >
                  {inner(
                    link.label ? (
                      <Button tag="span" variant="outline">
                        {link.label}
                      </Button>
                    ) : null,
                  )}
                </div>
              )
            }

            const button = (
              <Button backgroundColor={link.backgroundColor} tag="span" variant={link.variant}>
                {link.label}
              </Button>
            )

            if (link.kind === 'form') {
              return (
                <PillarFormCardClient
                  ariaLabel={`${pillar.title}. ${link.label}`}
                  formId={link.formId}
                  formTitle={link.formTitle}
                  key={key}
                  style={cardStyle}
                >
                  {inner(button)}
                </PillarFormCardClient>
              )
            }

            return (
              <a
                aria-label={`${pillar.title}. ${link.label}`}
                className={`card-tile ${CARD_CLASS}`}
                data-component="pillar-column"
                href={link.href}
                key={key}
                rel={link.newTab ? 'noopener noreferrer' : undefined}
                style={cardStyle}
                target={link.newTab ? '_blank' : undefined}
              >
                {inner(button)}
              </a>
            )
          })}
        </div>
      </div>
    </section>
  )
}
