import 'server-only'

import { supabaseServer } from '@/lib/supabase'
import { supabaseBrowser } from '@/lib/supabase'
import type { Letter } from '@/types'

function requireSupabasePublicConfiguration() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || /(?:placeholder|your-project)/i.test(url) || !anonKey || /^(?:placeholder|your-)/i.test(anonKey)) {
    throw new Error('Supabase public configuration is missing.')
  }
  return supabaseBrowser()
}

function requireSupabaseAdminConfiguration() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || /(?:placeholder|your-project)/i.test(url) || !serviceRoleKey || /^(?:placeholder|your-)/i.test(serviceRoleKey)) {
    throw new Error('Supabase service-role configuration is missing.')
  }
  return supabaseServer()
}

function throwContentError(action: string, message: string): never {
  console.error(`Unable to ${action}: ${message}`)
  throw new Error(`Unable to ${action}.`)
}

export async function getPublishedLetters(): Promise<Letter[]> {
  const { data, error } = await requireSupabasePublicConfiguration()
    .from('letters')
    .select('*')
    .eq('is_published', true)
    .order('is_pinned', { ascending: false })
    .order('display_order', { ascending: true })

  if (error) throwContentError('load published letters', error.message)
  return data ?? []
}

export async function getAllLetters(): Promise<Letter[]> {
  const { data, error } = await requireSupabaseAdminConfiguration()
    .from('letters')
    .select('*')
    .order('is_pinned', { ascending: false })
    .order('display_order', { ascending: true })

  if (error) throwContentError('load letters', error.message)
  return data ?? []
}

export async function getLetterById(id: string): Promise<Letter | null> {
  const { data, error } = await requireSupabaseAdminConfiguration()
    .from('letters')
    .select('*')
    .eq('id', id)
    .single()

  if (error?.code === 'PGRST116') return null
  if (error) throwContentError('load the letter', error.message)
  if (!data) return null

  return data
}

export type LetterInput = Omit<Letter, 'id' | 'created_at' | 'updated_at'>

export async function createLetter(letter: LetterInput): Promise<Letter> {
  const { data, error } = await requireSupabaseAdminConfiguration()
    .from('letters')
    .insert(letter)
    .select()
    .single()

  if (error) throwContentError('create the letter', error.message)
  if (!data) throwContentError('create the letter', 'No row returned')

  return data
}

export async function updateLetter(
  id: string,
  updates: Partial<Omit<Letter, 'id' | 'created_at' | 'updated_at'>>
): Promise<Letter | null> {
  const { data, error } = await requireSupabaseAdminConfiguration()
    .from('letters')
    .update(updates)
    .eq('id', id)
    .select()
    .single()

  if (error?.code === 'PGRST116') return null
  if (error) throwContentError('update the letter', error.message)
  if (!data) throwContentError('update the letter', 'No row returned')

  return data
}

export async function deleteLetter(id: string): Promise<boolean> {
  const { data, error } = await requireSupabaseAdminConfiguration()
    .from('letters')
    .delete()
    .eq('id', id)
    .select('id')
    .single()

  if (error?.code === 'PGRST116') return false
  if (error) throwContentError('delete the letter', error.message)
  if (!data) throwContentError('delete the letter', 'No row returned')
  return true
}

export async function reorderLetters(ids: string[]): Promise<void> {
  const { error } = await requireSupabaseAdminConfiguration()
    .rpc('reorder_letters', { p_ordered_ids: ids })

  if (error) throwContentError('reorder letters', error.message)
}