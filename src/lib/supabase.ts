import { getBrowserClient, getServerClient } from './env'

export const supabaseBrowser = () => getBrowserClient()
export const supabaseServer = () => getServerClient()