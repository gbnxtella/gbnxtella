import type { ContentTheme } from './letter'

export interface Confession {
  id: string
  title: string
  recipient_name: string
  subtitle: string | null
  content: string
  display_date: string | null
  theme: ContentTheme
  signature: string | null
  closing_message: string | null
  is_published: boolean
  created_at: string
  updated_at: string
}
