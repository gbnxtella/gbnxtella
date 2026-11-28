const ENTRANCE_SEEN_KEY = 'ella-entrance-seen'

let seenInCurrentDocument = false

export function hasSeenEntrance(): boolean {
  if (seenInCurrentDocument) return true

  try {
    if (window.sessionStorage.getItem(ENTRANCE_SEEN_KEY) === 'true') {
      seenInCurrentDocument = true
      return true
    }
  } catch {
    return false
  }

  return false
}

export function markEntranceSeen(): void {
  seenInCurrentDocument = true

  try {
    window.sessionStorage.setItem(ENTRANCE_SEEN_KEY, 'true')
  } catch {
    // Keep route changes in this document usable if browser storage is disabled.
  }
}
