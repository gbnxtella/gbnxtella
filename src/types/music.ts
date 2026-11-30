export interface LocalTrack {
  filename: string
  publicUrl: string
  type: string
}

export interface LocalTrackList {
  id: string
  tracks: LocalTrack[]
}

export type MusicPlayerStatus = 'playing' | 'paused' | 'buffering' | 'error'