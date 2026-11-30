import type { CSSProperties } from 'react'
import type { PlayerCustomizationSettings } from '@/types/settings'

function hexWithOpacity(hex: string, opacity: number): string {
  const red = Number.parseInt(hex.slice(1, 3), 16)
  const green = Number.parseInt(hex.slice(3, 5), 16)
  const blue = Number.parseInt(hex.slice(5, 7), 16)
  return `rgba(${red}, ${green}, ${blue}, ${Math.min(100, Math.max(0, opacity)) / 100})`
}

function fontStack(font: PlayerCustomizationSettings['fontFamily']): string {
  if (font === 'sans-serif') return 'Arial, Helvetica, sans-serif'
  if (font === 'cursive') return 'cursive'
  return "Georgia, 'Times New Roman', serif"
}

export function getPlayerAppearanceStyle(
  customization: PlayerCustomizationSettings,
): CSSProperties {
  const speed = customization.animationSpeed
  const transition = customization.animationStyle === 'fade'
    ? `opacity ${speed}ms ease, width ${speed}ms ease, border-radius ${speed}ms ease`
    : customization.animationStyle === 'scale'
      ? `transform ${speed}ms ease, width ${speed}ms ease, border-radius ${speed}ms ease`
      : `transform ${speed}ms cubic-bezier(0.23, 1, 0.32, 1), width ${speed}ms cubic-bezier(0.23, 1, 0.32, 1), border-radius ${speed}ms ease`

  return {
    '--player-bg': hexWithOpacity(customization.backgroundColor, customization.opacity),
    '--player-text': customization.textColor,
    '--player-accent': customization.accentColor,
    '--notification-bg': customization.notificationBackgroundColor,
    '--notification-text': customization.notificationTextColor,
    '--player-width': `${customization.playerWidth}px`,
    '--player-collapsed-width': `${customization.collapsedSize}px`,
    '--player-radius': `${customization.borderRadius}px`,
    '--player-shadow': `rgba(15, 8, 20, ${customization.shadowIntensity / 100})`,
    '--player-font': fontStack(customization.fontFamily),
    '--player-transition': transition,
  } as CSSProperties
}
