import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

import { getPayloadClient } from '@/lib/frontend'
import {
  checkFormBotBasics,
  checkFormRateLimit,
  clientIpFromHeaders,
  FORM_BOT_GENERIC_ERROR,
} from '@/lib/form-bot-guard'

type SubmissionRow = { field: string; value: string }

const MAX_SUBMISSION_ROWS = 64
const MAX_FIELD_NAME_LEN = 120
const MAX_VALUE_LEN = 10_000

function allowedFieldNames(fields: unknown): Set<string> {
  const names = new Set<string>()
  if (!Array.isArray(fields)) return names
  for (const raw of fields) {
    if (!raw || typeof raw !== 'object') continue
    const name = (raw as { name?: unknown }).name
    if (typeof name === 'string' && name.trim()) names.add(name.trim())
  }
  return names
}

function asSubmissionData(
  raw: unknown,
  allowed: Set<string>,
): SubmissionRow[] | null {
  if (!Array.isArray(raw)) return null
  if (raw.length > MAX_SUBMISSION_ROWS) return null
  const rows: SubmissionRow[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null
    const field = (item as { field?: unknown }).field
    const value = (item as { value?: unknown }).value
    if (typeof field !== 'string' || !field.trim()) return null
    const name = field.trim()
    if (name.length > MAX_FIELD_NAME_LEN) return null
    if (allowed.size > 0 && !allowed.has(name)) return null
    if (value === null || value === undefined) continue
    const str = String(value)
    if (str.length > MAX_VALUE_LEN) return null
    rows.push({ field: name, value: str })
  }
  return rows
}

export async function POST(request: NextRequest) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: FORM_BOT_GENERIC_ERROR }, { status: 400 })
  }

  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: FORM_BOT_GENERIC_ERROR }, { status: 400 })
  }

  const data = body as {
    form?: unknown
    honeypot?: unknown
    openedAt?: unknown
    submissionData?: unknown
  }

  const bot = checkFormBotBasics({
    honeypot: typeof data.honeypot === 'string' ? data.honeypot : '',
    openedAt: typeof data.openedAt === 'number' ? data.openedAt : null,
  })
  if (!bot.ok) {
    if (bot.status === 204) return new NextResponse(null, { status: 204 })
    return NextResponse.json({ error: bot.message }, { status: bot.status })
  }

  const rate = checkFormRateLimit(clientIpFromHeaders(request.headers))
  if (!rate.ok) {
    return NextResponse.json({ error: rate.message }, { status: rate.status })
  }

  const formRaw =
    typeof data.form === 'number' || typeof data.form === 'string' ? data.form : null
  const formId =
    typeof formRaw === 'string' && /^\d+$/.test(formRaw) ? Number(formRaw) : formRaw
  if (formId == null || formId === '') {
    return NextResponse.json({ error: FORM_BOT_GENERIC_ERROR }, { status: 400 })
  }

  try {
    const payload = await getPayloadClient()
    const form = await payload.findByID({
      collection: 'forms',
      depth: 1,
      id: formId,
      overrideAccess: true,
    })

    const allowed = allowedFieldNames(form.fields)
    const submissionData = asSubmissionData(data.submissionData, allowed)
    if (!submissionData) {
      return NextResponse.json({ error: FORM_BOT_GENERIC_ERROR }, { status: 400 })
    }

    const doc = await payload.create({
      collection: 'form-submissions',
      data: {
        form: formId as number,
        submissionData,
      },
      overrideAccess: true,
    })

    return NextResponse.json({
      confirmationMessage: form.confirmationMessage ?? null,
      confirmationType: form.confirmationType ?? 'message',
      doc: { id: doc.id },
      redirect: form.redirect ?? null,
    })
  } catch (err) {
    console.error('[form-submit]', err)
    return NextResponse.json({ error: FORM_BOT_GENERIC_ERROR }, { status: 500 })
  }
}
