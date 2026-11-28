import { NextRequest, NextResponse } from 'next/server'
import { isAdminAuthenticated } from '@/lib/admin-auth'
import {
  createLetter,
  deleteLetter,
  getAllLetters,
  reorderLetters,
  updateLetter,
  type LetterInput,
} from '@/services/letters'
import type { ContentTheme } from '@/types'

const uuidPattern = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i
const themes = new Set<ContentTheme>(['garden', 'rose', 'emerald', 'ivory'])
const editableFields = new Set([
  'title',
  'subtitle',
  'display_date',
  'preview',
  'content',
  'cover_image',
  'theme',
  'is_featured',
  'is_pinned',
  'is_published',
  'display_order',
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
  console.error('Admin letter request failed:', error)
  return NextResponse.json({ error: 'The letter change could not be completed.' }, { status: 500 })
}

function validImageUrl(value: string): boolean {
  if (value.startsWith('/') && !value.startsWith('//')) return true
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

function parseLetterFields(
  body: Record<string, unknown>,
  partial: boolean
): { fields?: Partial<LetterInput>; error?: string } {
  if (Object.keys(body).some((key) => !editableFields.has(key))) {
    return { error: 'The letter contains unsupported fields.' }
  }

  const fields: Partial<LetterInput> = {}
  const requiredTextFields = ['title', 'content'] as const
  for (const field of requiredTextFields) {
    if (!partial && typeof body[field] !== 'string') {
      return { error: `${field === 'title' ? 'Title' : 'Content'} is required.` }
    }
    if (field in body) {
      const value = body[field]
      const maximum = field === 'title' ? 120 : 50000
      if (typeof value !== 'string' || !value.trim() || value.length > maximum) {
        return { error: `${field === 'title' ? 'Title' : 'Content'} must contain 1–${maximum} characters.` }
      }
      fields[field] = value.trim()
    }
  }

  const optionalTextLimits = {
    subtitle: 300,
    display_date: 100,
  } as const
  for (const [field, maximum] of Object.entries(optionalTextLimits) as Array<[keyof typeof optionalTextLimits, number]>) {
    if (!(field in body)) continue
    const value = body[field]
    if (value !== null && (typeof value !== 'string' || value.length > maximum)) {
      return { error: `${field.replace('_', ' ')} must be text of at most ${maximum} characters.` }
    }
    fields[field] = typeof value === 'string' ? value.trim() || null : null
  }

  if ('preview' in body) {
    if (typeof body.preview !== 'string' || body.preview.length > 300) {
      return { error: 'Preview must be text of at most 300 characters.' }
    }
    fields.preview = body.preview.trim()
  }

  if ('cover_image' in body) {
    const value = body.cover_image
    if (value !== null && (typeof value !== 'string' || value.length > 2048 || !validImageUrl(value))) {
      return { error: 'The featured image must be an HTTP(S) URL or a site-relative path.' }
    }
    fields.cover_image = typeof value === 'string' ? value.trim() || null : null
  }

  if ('theme' in body) {
    if (typeof body.theme !== 'string' || !themes.has(body.theme as ContentTheme)) {
      return { error: 'Choose a supported letter theme.' }
    }
    fields.theme = body.theme as ContentTheme
  } else if (!partial) {
    fields.theme = 'garden'
  }

  for (const field of ['is_featured', 'is_pinned', 'is_published'] as const) {
    if (!(field in body)) {
      if (!partial) fields[field] = false
      continue
    }
    if (typeof body[field] !== 'boolean') return { error: `${field.replaceAll('_', ' ')} must be true or false.` }
    fields[field] = body[field]
  }

  if ('display_order' in body) {
    if (
      typeof body.display_order !== 'number' ||
      !Number.isInteger(body.display_order) ||
      body.display_order < 0
    ) {
      return { error: 'Display order must be a non-negative whole number.' }
    }
    fields.display_order = body.display_order
  }

  if (typeof fields.content === 'string' && !fields.preview) {
    fields.preview = fields.content.replace(/\s+/g, ' ').trim().slice(0, 180)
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
    return NextResponse.json({ letters: await getAllLetters() })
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
  if (!isRecord(body)) return NextResponse.json({ error: 'A letter object is required.' }, { status: 400 })
  const parsed = parseLetterFields(body, false)
  if (parsed.error || !parsed.fields) {
    return NextResponse.json({ error: parsed.error ?? 'Letter details are invalid.' }, { status: 400 })
  }

  try {
    const existing = await getAllLetters()
    const title = parsed.fields.title
    const content = parsed.fields.content
    if (typeof title !== 'string' || typeof content !== 'string') {
      return NextResponse.json({ error: 'Title and letter text are required.' }, { status: 400 })
    }
    const letter = await createLetter({
      title,
      subtitle: parsed.fields.subtitle ?? null,
      display_date: parsed.fields.display_date ?? null,
      preview: parsed.fields.preview ?? '',
      content,
      cover_image: parsed.fields.cover_image ?? null,
      theme: parsed.fields.theme ?? 'garden',
      is_featured: parsed.fields.is_featured ?? false,
      is_pinned: parsed.fields.is_pinned ?? false,
      is_published: parsed.fields.is_published ?? false,
      display_order: parsed.fields.display_order ?? existing.length,
    })
    return NextResponse.json({ letter }, { status: 201 })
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
  if (!isRecord(body)) return NextResponse.json({ error: 'A letter update is required.' }, { status: 400 })

  if (Array.isArray(body.orderedIds)) {
    if (!body.orderedIds.every((id) => typeof id === 'string' && uuidPattern.test(id))) {
      return NextResponse.json({ error: 'The letter order contains an invalid ID.' }, { status: 400 })
    }
    try {
      const current = await getAllLetters()
      const requestedIds = body.orderedIds.filter((id): id is string => typeof id === 'string')
      if (
        new Set(requestedIds).size !== requestedIds.length ||
        requestedIds.length !== current.length ||
        current.some((letter) => !requestedIds.includes(letter.id))
      ) {
        return NextResponse.json({ error: 'Refresh the letters before changing their order.' }, { status: 409 })
      }
      await reorderLetters(requestedIds)
      return NextResponse.json({ letters: await getAllLetters() })
    } catch (error) {
      return errorResponse(error)
    }
  }

  if (typeof body.id !== 'string' || !uuidPattern.test(body.id)) {
    return NextResponse.json({ error: 'A valid letter ID is required.' }, { status: 400 })
  }
  const { id, ...updatesBody } = body
  const parsed = parseLetterFields(updatesBody, true)
  if (parsed.error || !parsed.fields || Object.keys(parsed.fields).length === 0) {
    return NextResponse.json({ error: parsed.error ?? 'Choose at least one letter field to update.' }, { status: 400 })
  }
  if (typeof parsed.fields.content === 'string' && !('preview' in parsed.fields)) {
    parsed.fields.preview = parsed.fields.content.replace(/\s+/g, ' ').trim().slice(0, 180)
  }

  try {
    const letter = await updateLetter(id, parsed.fields)
    if (!letter) return NextResponse.json({ error: 'Letter was not found.' }, { status: 404 })
    return NextResponse.json({ letter })
  } catch (error) {
    return errorResponse(error)
  }
}

export async function DELETE(request: NextRequest) {
  if (!(await isAdminAuthenticated(request))) {
    return NextResponse.json({ error: 'Admin authentication is required.' }, { status: 401 })
  }

  const body = await readBody(request)
  if (body instanceof NextResponse) return body
  if (!isRecord(body) || typeof body.id !== 'string' || !uuidPattern.test(body.id)) {
    return NextResponse.json({ error: 'A valid letter ID is required.' }, { status: 400 })
  }

  try {
    const deleted = await deleteLetter(body.id)
    if (!deleted) return NextResponse.json({ error: 'Letter was not found.' }, { status: 404 })
    return NextResponse.json({ success: true })
  } catch (error) {
    return errorResponse(error)
  }
}
