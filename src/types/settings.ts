export interface SiteSettings {
  id: string
  setting_key: string
  setting_value: string
  updated_at: string
}

export interface PublicSiteSettings {
  title: string
  subtitle: string | null
  introduction: string | null
  background_color: string | null
  accent_color: string | null
}

export type PlayerPosition = 'bottom-left' | 'bottom-right'
export type PlayerTheme = 'dark' | 'light' | 'purple' | 'emerald' | 'custom'
export type PlayerAnimationStyle = 'fade' | 'slide' | 'scale'

export interface PlayerCustomizationSettings {
  displayName: string
  fontFamily: 'serif' | 'sans-serif' | 'cursive'
  position: PlayerPosition
  theme: PlayerTheme
  backgroundColor: string
  textColor: string
  accentColor: string
  borderRadius: number
  playerWidth: number
  artworkSize: number
  opacity: number
  shadowIntensity: number
  animationStyle: PlayerAnimationStyle
  animationSpeed: number
  notificationEnabled: boolean
  notificationDurationSeconds: number
  notificationShowArtwork: boolean
  notificationShowTitle: boolean
  notificationShowArtist: boolean
  notificationBackgroundColor: string
  notificationTextColor: string
  notificationEntranceAnimation: PlayerAnimationStyle
  notificationExitAnimation: PlayerAnimationStyle
  notificationPosition: PlayerPosition
  autoCollapseAfterNewTrack: boolean
  collapsedSize: number
  collapsedBackgroundColor: string
  collapsedAccentColor: string
  collapsedIconSize: number
  collapsedShowVolume: boolean
  collapsedShowPlayPause: boolean
  collapsedAnimation: PlayerAnimationStyle
  rememberVolume: boolean
  continueOnNavigation: boolean
  visitorCanHide: boolean
  showNextRandom: boolean
  avoidRepeatingTracks: boolean
  playbackStartState: 'manual' | 'first-interaction'
}

export interface OwnerSiteSettings {
  music_playlist_id: string | null
  intro_text: string | null
  confession_text: string | null
  site_title_override: string | null
  brand_color: string | null
  enable_privacy_mode: boolean
  password_hash: string | null
  enable_music: boolean
  automatic_random_playback: boolean
  random_selection_enabled: boolean
  auto_start_enabled: boolean
  change_on_new_session: boolean
  fallback_track_id: string | null
  default_volume: number
  auto_next: boolean
  default_visibility: 'expanded' | 'minimized' | 'hidden'
  player_customization: PlayerCustomizationSettings
}

export interface PublicPlayerSettings {
  enabled: boolean
  automaticRandomPlayback: boolean
  defaultVolume: number
  autoNext: boolean
  randomSelection: boolean
  defaultVisibility: 'expanded' | 'minimized' | 'hidden'
  customization: PlayerCustomizationSettings
}