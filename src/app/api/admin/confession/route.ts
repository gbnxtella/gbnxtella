import { NextRequest, NextResponse } from 'next/server'
import { isAdminAuthenticated } from '@/lib/admin-auth'
import {
  createConfession,
  getAllConfessions,
  updateConfession,
  type ConfessionInput,
} from '@/services/confessions'
import type { ContentTheme } from '@/types'

const uuidPattern = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i
const themes = new Set<ContentTheme>(['garden', 'rose', 'emerald', 'ivory'])
const editableFields = new Set([
  'title',
  'recipient_name',
  'subtitle',
  'content',
  'display_date',
  'theme',
  'signature',
  'closing_message',
  'is_published',
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function configurationError(error: unknown): boolean {
  return error instanceof Error &&
    (error.message.includes('Supabase public configuration') ||
      error.message.includes('Supabase service-role configuration'))
}

function errorResponse(error: unknown) {
  if (configurationError(error)) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Supabase is not configured.' }, { status: 503 })
  }
  console.error('Admin confession request failed:', error)
  return NextResponse.json({ error: 'The confession change could not be completed.' }, { status: 500 })
}

function parseConfessionFields(
  body: Record<string, unknown>,
  partial: boolean
): { fields?: Partial<ConfessionInput>; error?: string } {
  if (Object.keys(body).some((key) => !editableFields.has(key))) {
    return { error: 'The confession contains unsupported fields.' }
  }

  const fields: Partial<ConfessionInput> = {}
  for (const field of ['title', 'recipient_name', 'content'] as const) {
    if (!partial && typeof body[field] !== 'string') {
      return { error: `${field.replace('_', ' ')} is required.` }
    }
    if (field in body) {
      const value = body[field]
      const maximum = field === 'content' ? 50000 : 160
      if (typeof value !== 'string' || !value.trim() || value.length > maximum) {
        return { error: `${field.replace('_', ' ')} must contain 1–${maximum} characters.` }
      }
      fields[field] = value.trim()
    }
  }

  for (const field of ['subtitle', 'display_date', 'signature', 'closing_message'] as const) {
    if (!(field in body)) {
      if (!partial) fields[field] = null
      continue
    }
    const value = body[field]
    const maximum = field === 'closing_message' ? 1000 : 300
    if (value !== null && (typeof value !== 'string' || value.length > maximum)) {
      return { error: `${field.replaceAll('_', ' ')} must be text of at most ${maximum} characters.` }
    }
    fields[field] = typeof value === 'string' ? value.trim() || null : null
  }

  if ('theme' in body) {
    if (typeof body.theme !== 'string' || !themes.has(body.theme as ContentTheme)) {
      return { error: 'Choose a supported confession theme.' }
    }
    fields.theme = body.theme as ContentTheme
  } else if (!partial) {
    fields.theme = 'garden'
  }

  if ('is_published' in body) {
    if (typeof body.is_published !== 'boolean') {
      return { error: 'Publication status must be true or false.' }
    }
    fields.is_published = body.is_published
  } else if (!partial) {
    fields.is_published = false
  }

  return { fields }
}

async function readBody(request: NextRequest): Promise<unknown | NextResponse> {
  try {
    return await request.json()
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 })
  }
}

export async function GET(request: NextRequest) {
  if (!(await isAdminAuthenticated(request))) {
    return NextResponse.json({ error: 'Admin authentication is required.' }, { status: 401 })
  }

  try {
    return NextResponse.json({ confessions: await getAllConfessions() })
  } catch (error) {
    return errorResponse(error)
  }
}

export async function POST(request: NextRequest) {
  if (!(await isAdminAuthenticated(request))) {
    return NextResponse.json({ error: 'Admin authentication is required.' }, { status: 401 })
  }

  const body = await readBody(request)
  if (body instanceof NextResponse) return body
  if (!isRecord(body)) return NextResponse.json({ error: 'A confession object is required.' }, { status: 400 })
  const parsed = parseConfessionFields(body, false)
  if (parsed.error || !parsed.fields) {
    return NextResponse.json({ error: parsed.error ?? 'Confession details are invalid.' }, { status: 400 })
  }

  try {
    const fields = parsed.fields
    if (
      typeof fields.title !== 'string' ||
      typeof fields.recipient_name !== 'string' ||
      typeof fields.content !== 'string'
    ) {
      return NextResponse.json({ error: 'Title, recipient, and message are required.' }, { status: 400 })
    }
    const input: ConfessionInput = {
      title: fields.title,
      recipient_name: fields.recipient_name,
      subtitle: fields.subtitle ?? null,
      content: fields.content,
      display_date: fields.display_date ?? null,
      theme: fields.theme ?? 'garden',
      signature: fields.signature ?? null,
      closing_message: fields.closing_message ?? null,
      is_published: fields.is_published ?? false,
    }
    return NextResponse.json({ confession: await createConfession(input) }, { status: 201 })
  } catch (error) {
    return errorResponse(error)
  }
}

export async function PATCH(request: NextRequest) {
  if (!(await isAdminAuthenticated(request))) {
    return NextResponse.json({ error: 'Admin authentication is required.' }, { status: 401 })
  }

  const body = await readBody(request)
  if (body instanceof NextResponse) return body
  if (!isRecord(body) || typeof body.id !== 'string' || !uuidPattern.test(body.id)) {
    return NextResponse.json({ error: 'A valid confession ID is required.' }, { status: 400 })
  }

  const { id, ...updatesBody } = body
  const parsed = parseConfessionFields(updatesBody, true)
  if (parsed.error || !parsed.fields || Object.keys(parsed.fields).length === 0) {
    return NextResponse.json({ error: parsed.error ?? 'Choose at least one confession field to update.' }, { status: 400 })
  }

  try {
    return NextResponse.json({ confession: await updateConfession(id, parsed.fields) })
  } catch (error) {
    return errorResponse(error)
  }
}
