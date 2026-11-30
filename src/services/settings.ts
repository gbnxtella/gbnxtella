import { supabaseServer } from '@/lib/supabase'
import { playerCustomizationFromStoredValue } from '@/lib/player-customization'
import type { PublicPlayerSettings, PublicSiteSettings, OwnerSiteSettings } from '@/types'

/**
 * Get all site settings as key-value pairs
 */
export async function getAllSettings(): Promise<Map<string, string>> {
  const supabase = supabaseServer()
  const { data, error } = await supabase
    .from('site_settings')
    .select('*')

  if (error) {
    console.error('Error fetching all settings:', error)
    return new Map()
  }

  return new Map(data?.map(s => [s.setting_key, s.setting_value]) || [])
}

/**
 * Get a specific setting by key
 */
export async function getSetting(key: string): Promise<string | null> {
  const supabase = supabaseServer()

  const { data, error } = await supabase
    .from('site_settings')
    .select('setting_value')
    .eq('setting_key', key)
    .single()

  if (error || !data) {
    if (error && error.code !== 'PGRST116') {
      console.error(`Error fetching setting ${key}:`, error)
    }
    return null
  }

  return data.setting_value
}

/**
 * Get public-facing settings for visitors
 * These settings are safe to expose on the frontend
 */
export async function getPublicSettings(): Promise<PublicSiteSettings> {
  const allSettings = await getAllSettings()

  const title = allSettings.get('site_title')
  const subtitle = allSettings.get('site_subtitle')
  const intro = allSettings.get('intro_text')
  const brandColor = allSettings.get('brand_color')

  return {
    title: title || 'Romantic Confessions',
    subtitle: subtitle || null,
    introduction: intro || null,
    background_color: null, // TODO: Add if needed
    accent_color: brandColor || null,
  }
}

/**
 * Get owner-only settings for admin interface
 */
export async function getOwnerSettings(): Promise<OwnerSiteSettings> {
  const allSettings = await getAllSettings()

  const musicPlaylistId = allSettings.get('music_playlist_id')
  const introText = allSettings.get('intro_text')
  const confessionText = allSettings.get('confession_text')
  const siteTitleOverride = allSettings.get('site_title_override')
  const brandColor = allSettings.get('brand_color')
  const enablePrivacyMode = allSettings.get('enable_privacy_mode') === 'true'
  const passwordHash = allSettings.get('password_hash')
  const enableMusic = allSettings.get('enable_music') !== 'false' // Default: true
  const automaticRandomPlayback = allSettings.get('automatic_random_playback') !== 'false'
  const randomSelectionEnabled = allSettings.get('random_selection_enabled') !== 'false' // Default: true
  const autoStartEnabled = allSettings.get('auto_start_enabled') !== 'false' // Default: true
  const changeOnNewSession = allSettings.get('change_on_new_session') === 'true' // Default: true
  const fallbackTrackId = allSettings.get('fallback_track_id') || null
  const storedDefaultVolume = Number(allSettings.get('default_volume'))
  const defaultVolume = Number.isInteger(storedDefaultVolume) && storedDefaultVolume >= 0 && storedDefaultVolume <= 100
    ? storedDefaultVolume
    : 50
  const autoNext = allSettings.get('auto_next') !== 'false'
  const storedDefaultVisibility = allSettings.get('default_visibility')
  const defaultVisibility =
    storedDefaultVisibility === 'minimized' || storedDefaultVisibility === 'hidden'
      ? storedDefaultVisibility
      : 'expanded'
  const playerCustomization = playerCustomizationFromStoredValue(
    allSettings.get('player_customization')
  )

  return {
    music_playlist_id: musicPlaylistId || null,
    intro_text: introText || null,
    confession_text: confessionText || null,
    site_title_override: siteTitleOverride || null,
    brand_color: brandColor || '#7c3aed',
    enable_privacy_mode: enablePrivacyMode,
    password_hash: passwordHash || null,
    enable_music: enableMusic,
    automatic_random_playback: automaticRandomPlayback,
    random_selection_enabled: randomSelectionEnabled,
    auto_start_enabled: autoStartEnabled,
    change_on_new_session: changeOnNewSession,
    fallback_track_id: fallbackTrackId,
    default_volume: defaultVolume,
    auto_next: autoNext,
    default_visibility: defaultVisibility,
    player_customization: playerCustomization,
  }
}

/**
 * Get the public playback settings used to initialize the music player.
 */
export async function getPublicPlayerSettings(): Promise<PublicPlayerSettings> {
  const settings = await getOwnerSettings()

  return {
    enabled: settings.enable_music,
    automaticRandomPlayback: settings.automatic_random_playback,
    defaultVolume: settings.default_volume,
    autoNext: settings.auto_next,
    randomSelection: settings.random_selection_enabled,
    defaultVisibility: settings.default_visibility,
    customization: settings.player_customization,
  }
}

/**
 * Update a single setting
 */
export async function updateSetting(
  key: string,
  value: string | boolean
): Promise<boolean> {
  const supabase = supabaseServer()

  // Ensure value is string for storage
  const stringValue = String(value)

  const { error } = await supabase
    .from('site_settings')
    .upsert({
      setting_key: key,
      setting_value: stringValue,
    }, { onConflict: 'setting_key' })

  if (error) {
    console.error(`Error updating setting ${key}:`, error)
    return false
  }

  return true
}

/**
 * Bulk update multiple settings
 */
export async function updateSettings(updates: Record<string, string>): Promise<boolean> {
  const supabase = supabaseServer()

  const { error } = await supabase
    .from('site_settings')
    .upsert(
      Object.entries(updates).map(([key, value]) => ({
        setting_key: key,
        setting_value: value,
      })),
      { onConflict: 'setting_key' }
    )

  if (error) {
    console.error('Error bulk updating settings:', error)
    return false
  }

  return true
}

/**
 * Check if privacy mode is enabled and verify password
 */
export async function verifyPassword(
  _password: string,
  _siteHash: string
): Promise<boolean> {
  // TODO: Implement proper password hashing and verification
  // For now, return false to enforce secure implementation
  console.warn('Password verification not implemented securely yet')
  return false
}

/**
 * Get site configuration for different contexts
 */
export async function getSiteConfig(context: 'public' | 'owner') {
  if (context === 'public') {
    return getPublicSettings()
  }
  return getOwnerSettings()
}