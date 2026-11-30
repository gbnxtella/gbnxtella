import type { PlayerCustomizationSettings } from '@/types/settings'

export const DEFAULT_PLAYER_CUSTOMIZATION: PlayerCustomizationSettings = {
  displayName: 'A little music for you',
  fontFamily: 'serif',
  position: 'bottom-right',
  theme: 'purple',
  backgroundColor: '#24152F',
  textColor: '#FFF7ED',
  accentColor: '#56A981',
  borderRadius: 22,
  playerWidth: 320,
  artworkSize: 56,
  opacity: 96,
  shadowIntensity: 42,
  animationStyle: 'slide',
  animationSpeed: 200,
  notificationEnabled: true,
  notificationDurationSeconds: 3,
  notificationShowArtwork: true,
  notificationShowTitle: true,
  notificationShowArtist: true,
  notificationBackgroundColor: '#24152F',
  notificationTextColor: '#FFF7ED',
  notificationEntranceAnimation: 'slide',
  notificationExitAnimation: 'fade',
  notificationPosition: 'bottom-right',
  autoCollapseAfterNewTrack: true,
  collapsedSize: 210,
  collapsedBackgroundColor: '#24152F',
  collapsedAccentColor: '#56A981',
  collapsedIconSize: 18,
  collapsedShowVolume: true,
  collapsedShowPlayPause: true,
  collapsedAnimation: 'fade',
  rememberVolume: true,
  continueOnNavigation: true,
  visitorCanHide: true,
  showNextRandom: true,
  avoidRepeatingTracks: true,
  playbackStartState: 'manual',
}

const colorPattern = /^#[\da-f]{6}$/i

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isOneOf<T extends string>(value: unknown, options: readonly T[]): value is T {
  return options.some((option) => option === value)
}

function isIntegerInRange(value: unknown, minimum: number, maximum: number): value is number {
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= minimum &&
    value <= maximum
}

function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && colorPattern.test(value)
}

export function isPlayerCustomizationSettings(value: unknown): value is PlayerCustomizationSettings {
  if (!isRecord(value)) return false
  if (Object.keys(value).some((key) => !(key in DEFAULT_PLAYER_CUSTOMIZATION))) return false
  if (
    typeof value.displayName !== 'string' ||
    value.displayName.trim().length < 1 ||
    value.displayName.length > 60 ||
    !isOneOf(value.fontFamily, ['serif', 'sans-serif', 'cursive'])
  ) return false

  const booleanKeys = [
    'notificationEnabled',
    'notificationShowArtwork',
    'notificationShowTitle',
    'notificationShowArtist',
    'autoCollapseAfterNewTrack',
    'collapsedShowVolume',
    'collapsedShowPlayPause',
    'rememberVolume',
    'continueOnNavigation',
    'visitorCanHide',
    'showNextRandom',
    'avoidRepeatingTracks',
  ] as const
  if (booleanKeys.some((key) => typeof value[key] !== 'boolean')) return false

  const numericRanges = {
    borderRadius: [8, 36],
    playerWidth: [240, 420],
    artworkSize: [32, 72],
    opacity: [50, 100],
    shadowIntensity: [0, 100],
    animationSpeed: [100, 500],
    notificationDurationSeconds: [1, 10],
    collapsedSize: [150, 300],
    collapsedIconSize: [14, 32],
  } as const
  for (const [key, [minimum, maximum]] of Object.entries(numericRanges) as Array<
    [keyof typeof numericRanges, readonly [number, number]]
  >) {
    if (!isIntegerInRange(value[key], minimum, maximum)) return false
  }

  const colorKeys = [
    'backgroundColor',
    'textColor',
    'accentColor',
    'notificationBackgroundColor',
    'notificationTextColor',
    'collapsedBackgroundColor',
    'collapsedAccentColor',
  ] as const
  if (colorKeys.some((key) => !isHexColor(value[key]))) return false

  const animationKeys = [
    'animationStyle',
    'notificationEntranceAnimation',
    'notificationExitAnimation',
    'collapsedAnimation',
  ] as const
  if (animationKeys.some((key) => !isOneOf(value[key], ['fade', 'slide', 'scale']))) return false
  if (
    !isOneOf(value.position, ['bottom-left', 'bottom-right']) ||
    !isOneOf(value.notificationPosition, ['bottom-left', 'bottom-right'])
  ) return false
  if (!isOneOf(value.theme, ['dark', 'light', 'purple', 'emerald', 'custom'])) return false
  if (!isOneOf(value.playbackStartState, ['manual', 'first-interaction'])) return false
  if (value.collapsedShowVolume === false && value.collapsedShowPlayPause === false) return false

  return true
}

export function parsePlayerCustomizationSettings(
  value: unknown
): PlayerCustomizationSettings | null {
  if (!isRecord(value)) return null
  const merged = { ...DEFAULT_PLAYER_CUSTOMIZATION, ...value }
  return isPlayerCustomizationSettings(merged) ? merged : null
}

export function playerCustomizationFromStoredValue(
  value: string | undefined
): PlayerCustomizationSettings {
  if (value === undefined) return { ...DEFAULT_PLAYER_CUSTOMIZATION }

  let decoded: unknown
  try {
    decoded = JSON.parse(value)
  } catch {
    throw new Error('Stored player customization settings are not valid JSON.')
  }
  const parsed = parsePlayerCustomizationSettings(decoded)
  if (!parsed) throw new Error('Stored player customization settings are invalid.')
  return parsed
}
