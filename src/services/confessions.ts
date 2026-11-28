import 'server-only'

import { supabaseBrowser, supabaseServer } from '@/lib/supabase'
import type { Confession } from '@/types'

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

function throwConfessionError(action: string, message: string): never {
  console.error(`Unable to ${action}: ${message}`)
  throw new Error(`Unable to ${action}.`)
}

export type ConfessionInput = Omit<Confession, 'id' | 'created_at' | 'updated_at'>

export async function getPublishedConfession(): Promise<Confession | null> {
  const { data, error } = await requireSupabasePublicConfiguration()
    .from('confessions')
    .select('*')
    .eq('is_published', true)
    .maybeSingle()

  if (error) throwConfessionError('load the published confession', error.message)
  return data
}

export async function getAllConfessions(): Promise<Confession[]> {
  const { data, error } = await requireSupabaseAdminConfiguration()
    .from('confessions')
    .select('*')
    .order('updated_at', { ascending: false })

  if (error) throwConfessionError('load confessions', error.message)
  return data ?? []
}

export async function createConfession(input: ConfessionInput): Promise<Confession> {
  const supabase = requireSupabaseAdminConfiguration()
  const { is_published, ...draft } = input
  const { data, error } = await supabase
    .from('confessions')
    .insert({ ...draft, is_published: false })
    .select()
    .single()

  if (error) throwConfessionError('create the confession', error.message)
  if (!data) throwConfessionError('create the confession', 'No row returned')

  if (is_published) await publishConfession(data.id)
  return is_published ? { ...data, is_published: true } : data
}

export async function updateConfession(
  id: string,
  updates: Partial<ConfessionInput>
): Promise<Confession> {
  const supabase = requireSupabaseAdminConfiguration()
  const { is_published, ...fields } = updates
  const { data, error } = await supabase
    .from('confessions')
    .update(fields)
    .eq('id', id)
    .select()
    .single()

  if (error) throwConfessionError('update the confession', error.message)
  if (!data) throwConfessionError('update the confession', 'No row returned')

  if (is_published === true) {
    await publishConfession(id)
    return { ...data, is_published: true }
  }

  if (is_published === false) {
    const { data: unpublished, error: unpublishError } = await supabase
      .from('confessions')
      .update({ is_published: false })
      .eq('id', id)
      .select()
      .single()

    if (unpublishError) throwConfessionError('unpublish the confession', unpublishError.message)
    if (!unpublished) throwConfessionError('unpublish the confession', 'No row returned')
    return unpublished
  }

  return data
}

async function publishConfession(id: string): Promise<void> {
  const { error } = await requireSupabaseAdminConfiguration()
    .rpc('publish_confession', { p_confession_id: id })

  if (error) throwConfessionError('publish the confession', error.message)
}
