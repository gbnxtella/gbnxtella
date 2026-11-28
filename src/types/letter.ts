export type ContentTheme = 'garden' | 'rose' | 'emerald' | 'ivory'

export interface Letter {
  id: string
  title: string
  subtitle: string | null
  display_date: string | null
  preview: string
  content: string
  cover_image: string | null
  theme: ContentTheme
  is_featured: boolean
  is_pinned: boolean
  is_published: boolean
  display_order: number
  created_at: string
  updated_at: string
}