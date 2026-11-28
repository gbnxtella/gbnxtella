import 'server-only'

import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto'
import { supabaseServer } from '@/lib/supabase'
import type { SpotifyPlaylist } from '@/types'

export const SPOTIFY_OWNER_SESSION_COOKIE = 'ella_spotify_owner'
export const SPOTIFY_OAUTH_STATE_COOKIE = 'ella_spotify_oauth_state'

/** ~400 days — admin stays signed in; Spotify API access uses stored refresh tokens. */
export const SPOTIFY_OWNER_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 400

const TOKEN_ROW_ID = 'owner'
const TOKEN_TABLE = 'spotify_owner_tokens'
const SPOTIFY_REQUESTED_SCOPES = [
  'playlist-read-private',
  'playlist-read-collaborative',
  'user-read-private',
  'streaming',
  'user-read-playback-state',
  'user-modify-playback-state',
]
const SPOTIFY_SCOPES = SPOTIFY_REQUESTED_SCOPES.join(' ')

interface SpotifyConfiguration {
  clientId: string
  clientSecret: string
  redirectUri: string
  ownerUserId: string
}

interface SpotifyTokenResponse {
  access_token: string
  refresh_token?: string
  expires_in: number
  scope?: string
}

interface SpotifyTokenRow {
  owner_user_id: string
  access_token_encrypted: string
  refresh_token_encrypted: string
  expires_at: string
  scope: string
}

export class SpotifyConfigurationError extends Error {}

export class SpotifyDatabaseSchemaError extends SpotifyConfigurationError {}

export class SpotifyAuthenticationError extends Error {}

export class SpotifyScopeError extends Error {}

export class SpotifyApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

export function spotifyOAuthStateMatches(expected: string | undefined, received: string | undefined): boolean {
  if (!expected || !received) return false
  const expectedBuffer = Buffer.from(expected)
  const receivedBuffer = Buffer.from(received)
  return (
    expectedBuffer.length === receivedBuffer.length &&
    timingSafeEqual(expectedBuffer, receivedBuffer)
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isMissingSpotifyScopeColumn(error: unknown): boolean {
  if (!isRecord(error) || typeof error.message !== 'string') return false
  const message = error.message.toLowerCase()
  return (
    message.includes('scope') &&
    message.includes(TOKEN_TABLE) &&
    (message.includes('does not exist') || message.includes('could not find'))
  )
}

function missingSpotifyScopeColumnError(): SpotifyDatabaseSchemaError {
  return new SpotifyDatabaseSchemaError(
    'Supabase is missing the Spotify token scope column. Apply supabase/migrations/004_spotify_web_playback.sql, then reconnect Spotify.'
  )
}

function getSpotifyConfiguration(): SpotifyConfiguration {
  const clientId = process.env.SPOTIFY_CLIENT_ID
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET
  const redirectUri = process.env.SPOTIFY_REDIRECT_URI
  const ownerUserId = process.env.SPOTIFY_OWNER_USER_ID

  if (
    !clientId ||
    !clientSecret ||
    !redirectUri ||
    !ownerUserId ||
    clientId.startsWith('your-') ||
    clientSecret.startsWith('your-') ||
    ownerUserId.startsWith('your-')
  ) {
    throw new SpotifyConfigurationError(
      'Spotify setup is incomplete. Configure the server-side Spotify app, callback URL, and owner user ID.'
    )
  }

  let callback: URL
  try {
    callback = new URL(redirectUri)
  } catch {
    throw new SpotifyConfigurationError('SPOTIFY_REDIRECT_URI must be a valid absolute URL.')
  }

  const isLocalHttp =
    callback.protocol === 'http:' &&
    (callback.hostname === 'localhost' || callback.hostname === '127.0.0.1')

  if (callback.pathname !== '/api/spotify/callback' || (callback.protocol !== 'https:' && !isLocalHttp)) {
    throw new SpotifyConfigurationError(
      'SPOTIFY_REDIRECT_URI must end with /api/spotify/callback and use HTTPS, or HTTP on localhost/127.0.0.1 for local development.'
    )
  }

  return { clientId, clientSecret, redirectUri, ownerUserId }
}

function getOwnerSessionSecret(): string {
  const secret = process.env.SPOTIFY_OWNER_SESSION_SECRET
  if (!secret || secret.length < 32 || secret.startsWith('generate-')) {
    throw new SpotifyConfigurationError(
      'SPOTIFY_OWNER_SESSION_SECRET must contain at least 32 characters.'
    )
  }
  return secret
}

function getTokenEncryptionKey(): Buffer {
  const key = process.env.SPOTIFY_TOKEN_ENCRYPTION_KEY
  if (!key || !/^[\da-f]{64}$/i.test(key)) {
    throw new SpotifyConfigurationError(
      'SPOTIFY_TOKEN_ENCRYPTION_KEY must be a 64-character hexadecimal key.'
    )
  }
  return Buffer.from(key, 'hex')
}

function getTokenDatabase() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!supabaseUrl || /(?:placeholder|your-project)/i.test(supabaseUrl)) {
    throw new SpotifyConfigurationError('Supabase public configuration is missing.')
  }
  if (!serviceRoleKey || /^(?:your-|placeholder)/i.test(serviceRoleKey.trim())) {
    throw new SpotifyConfigurationError(
      'SUPABASE_SERVICE_ROLE_KEY is required for secure Spotify token storage.'
    )
  }
  return supabaseServer()
}

function parseTokenResponse(payload: unknown): SpotifyTokenResponse {
  if (
    !isRecord(payload) ||
    typeof payload.access_token !== 'string' ||
    !payload.access_token ||
    typeof payload.expires_in !== 'number' ||
    !Number.isFinite(payload.expires_in) ||
    payload.expires_in <= 0
  ) {
    throw new SpotifyApiError('Spotify returned an invalid token response.', 502)
  }

  return {
    access_token: payload.access_token,
    expires_in: payload.expires_in,
    ...(typeof payload.refresh_token === 'string'
      ? { refresh_token: payload.refresh_token }
      : {}),
    ...(typeof payload.scope === 'string' ? { scope: payload.scope } : {}),
  }
}

function normalizeGrantedScopes(scope: string | undefined): string {
  const granted = new Set((scope ?? '').split(/\s+/).filter(Boolean))
  return SPOTIFY_REQUESTED_SCOPES.filter((requested) => granted.has(requested)).join(' ')
}

function encryptToken(token: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', getTokenEncryptionKey(), iv)
  cipher.setAAD(Buffer.from(TOKEN_ROW_ID))
  const encrypted = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()])
  return [iv, cipher.getAuthTag(), encrypted]
    .map((part) => part.toString('base64url'))
    .join('.')
}

function decryptToken(value: string): string {
  const [encodedIv, encodedTag, encodedData, extra] = value.split('.')
  if (!encodedIv || !encodedTag || !encodedData || extra) {
    throw new SpotifyAuthenticationError('Stored Spotify credentials are invalid.')
  }

  const key = getTokenEncryptionKey()
  try {
    const decipher = createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(encodedIv, 'base64url')
    )
    decipher.setAAD(Buffer.from(TOKEN_ROW_ID))
    decipher.setAuthTag(Buffer.from(encodedTag, 'base64url'))
    return Buffer.concat([
      decipher.update(Buffer.from(encodedData, 'base64url')),
      decipher.final(),
    ]).toString('utf8')
  } catch {
    throw new SpotifyAuthenticationError(
      'Stored Spotify credentials could not be decrypted. Reconnect the owner account.'
    )
  }
}

function isSpotifyTokenRow(value: unknown): value is SpotifyTokenRow {
  return (
    isRecord(value) &&
    typeof value.owner_user_id === 'string' &&
    typeof value.access_token_encrypted === 'string' &&
    typeof value.refresh_token_encrypted === 'string' &&
    typeof value.expires_at === 'string' &&
    typeof value.scope === 'string'
  )
}

async function requestToken(body: URLSearchParams): Promise<SpotifyTokenResponse> {
  const { clientId, clientSecret } = getSpotifyConfiguration()
  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
    cache: 'no-store',
  })

  if (!response.ok) {
    throw new SpotifyApiError('Spotify could not authorize this request.', response.status)
  }

  return parseTokenResponse(await response.json())
}

async function saveTokens(
  ownerUserId: string,
  tokens: SpotifyTokenResponse,
  existingRefreshToken?: string,
  existingScope?: string
): Promise<void> {
  const { ownerUserId: configuredOwner } = getSpotifyConfiguration()
  if (ownerUserId !== configuredOwner) {
    throw new SpotifyAuthenticationError('The connected Spotify account is not the configured owner.')
  }

  const refreshToken = tokens.refresh_token ?? existingRefreshToken
  if (!refreshToken) {
    throw new SpotifyAuthenticationError('Spotify did not provide a refresh token. Reconnect the owner account.')
  }

  const { error } = await getTokenDatabase()
    .from(TOKEN_TABLE)
    .upsert(
      {
        id: TOKEN_ROW_ID,
        owner_user_id: ownerUserId,
        access_token_encrypted: encryptToken(tokens.access_token),
        refresh_token_encrypted: encryptToken(refreshToken),
        expires_at: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
        scope: normalizeGrantedScopes(tokens.scope ?? existingScope),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    )

  if (error) {
    if (isMissingSpotifyScopeColumn(error)) {
      console.error('Unable to store Spotify owner tokens: the scope column is missing.')
      throw missingSpotifyScopeColumnError()
    }
    console.error('Unable to store Spotify owner tokens:', error.message)
    throw new Error('Spotify credentials could not be stored securely.')
  }
}

async function clearStoredTokens(): Promise<void> {
  const { error } = await getTokenDatabase()
    .from(TOKEN_TABLE)
    .delete()
    .eq('id', TOKEN_ROW_ID)

  if (error) {
    console.error('Unable to clear revoked Spotify tokens:', error.message)
  }
}

export function createSpotifyAuthorizationUrl(state: string): string {
  const { clientId, redirectUri } = getSpotifyConfiguration()
  getOwnerSessionSecret()
  const url = new URL('https://accounts.spotify.com/authorize')
  url.searchParams.set('client_id', clientId)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('redirect_uri', redirectUri)
  url.searchParams.set('scope', SPOTIFY_SCOPES)
  url.searchParams.set('state', state)
  // Force consent so reconnect always returns a refresh token.
  url.searchParams.set('show_dialog', 'true')
  return url.toString()
}

export function createSpotifyOwnerSession(ownerUserId: string): string {
  const { ownerUserId: configuredOwner } = getSpotifyConfiguration()
  if (ownerUserId !== configuredOwner) {
    throw new SpotifyAuthenticationError('The connected Spotify account is not the configured owner.')
  }

  const payload = Buffer.from(
    JSON.stringify({
      ownerUserId,
      expiresAt: Date.now() + SPOTIFY_OWNER_SESSION_MAX_AGE_SECONDS * 1000,
    })
  ).toString('base64url')
  const signature = createHmac('sha256', getOwnerSessionSecret())
    .update(payload)
    .digest('base64url')
  return `${payload}.${signature}`
}

export function verifySpotifyOwnerSession(token: string | undefined): boolean {
  if (!token) return false

  const [payload, signature, extra] = token.split('.')
  if (!payload || !signature || extra) return false

  let expectedSignature: Buffer
  let suppliedSignature: Buffer
  try {
    expectedSignature = createHmac('sha256', getOwnerSessionSecret())
      .update(payload)
      .digest()
    suppliedSignature = Buffer.from(signature, 'base64url')
  } catch {
    return false
  }

  if (
    suppliedSignature.length !== expectedSignature.length ||
    !timingSafeEqual(suppliedSignature, expectedSignature)
  ) {
    return false
  }

  try {
    const decoded: unknown = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    return (
      isRecord(decoded) &&
      decoded.ownerUserId === process.env.SPOTIFY_OWNER_USER_ID &&
      typeof decoded.expiresAt === 'number' &&
      decoded.expiresAt > Date.now()
    )
  } catch {
    return false
  }
}

export async function exchangeSpotifyAuthorizationCode(code: string): Promise<string> {
  const { redirectUri, ownerUserId } = getSpotifyConfiguration()
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
  })
  const tokens = await requestToken(body)

  if (!tokens.refresh_token) {
    throw new SpotifyAuthenticationError('Spotify did not return a refresh token.')
  }

  const profileResponse = await fetch('https://api.spotify.com/v1/me', {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
    cache: 'no-store',
  })

  if (!profileResponse.ok) {
    throw new SpotifyApiError('Spotify could not verify the connected account.', profileResponse.status)
  }

  const profile: unknown = await profileResponse.json()
  if (!isRecord(profile) || typeof profile.id !== 'string' || profile.id !== ownerUserId) {
    throw new SpotifyAuthenticationError('This Spotify account is not authorized to manage the site.')
  }

  await saveTokens(profile.id, tokens)
  return profile.id
}

interface ValidSpotifyToken {
  accessToken: string
  expiresAt: number
  scope: string
}

async function getValidSpotifyToken(requiredScope?: string): Promise<ValidSpotifyToken> {
  const { data, error } = await getTokenDatabase()
    .from(TOKEN_TABLE)
    .select('owner_user_id, access_token_encrypted, refresh_token_encrypted, expires_at, scope')
    .eq('id', TOKEN_ROW_ID)
    .maybeSingle()

  if (error) {
    if (isMissingSpotifyScopeColumn(error)) {
      console.error('Unable to read Spotify owner tokens: the scope column is missing.')
      throw missingSpotifyScopeColumnError()
    }
    console.error('Unable to read Spotify owner tokens:', error.message)
    throw new Error('Spotify connection could not be loaded.')
  }
  if (!isSpotifyTokenRow(data)) {
    throw new SpotifyAuthenticationError('Connect the owner Spotify account before managing playlists.')
  }

  const { ownerUserId } = getSpotifyConfiguration()
  if (data.owner_user_id !== ownerUserId) {
    throw new SpotifyAuthenticationError('The stored Spotify account does not match the configured owner.')
  }

  if (
    requiredScope &&
    !normalizeGrantedScopes(data.scope).split(/\s+/).includes(requiredScope)
  ) {
    throw new SpotifyScopeError('Reconnect Spotify and grant the streaming permission.')
  }

  if (Date.parse(data.expires_at) > Date.now() + 60_000) {
    return {
      accessToken: decryptToken(data.access_token_encrypted),
      expiresAt: Date.parse(data.expires_at),
      scope: normalizeGrantedScopes(data.scope),
    }
  }

  const refreshToken = decryptToken(data.refresh_token_encrypted)
  let refreshedTokens: SpotifyTokenResponse
  try {
    refreshedTokens = await requestToken(
      new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      })
    )
  } catch (error) {
    if (error instanceof SpotifyApiError && [400, 401].includes(error.status)) {
      await clearStoredTokens()
      throw new SpotifyAuthenticationError('Reconnect the owner Spotify account to continue.')
    }
    throw error
  }
  await saveTokens(data.owner_user_id, refreshedTokens, refreshToken, data.scope)
  return {
    accessToken: refreshedTokens.access_token,
    expiresAt: Date.now() + refreshedTokens.expires_in * 1000,
    scope: normalizeGrantedScopes(refreshedTokens.scope ?? data.scope),
  }
}

export async function getValidAccessToken(): Promise<string> {
  return (await getValidSpotifyToken()).accessToken
}

export async function getSpotifyPlaybackToken(): Promise<{
  access_token: string
  expires_in: number
}> {
  const token = await getValidSpotifyToken('streaming')
  if (!token.scope.split(/\s+/).includes('streaming')) {
    throw new SpotifyScopeError('Reconnect Spotify and grant the streaming permission.')
  }

  return {
    access_token: token.accessToken,
    expires_in: Math.max(1, Math.ceil((token.expiresAt - Date.now()) / 1000)),
  }
}

function mapSpotifyPlaylist(value: unknown): SpotifyPlaylist | null {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.name !== 'string') {
    return null
  }

  const rawImages = Array.isArray(value.images) ? value.images : []
  const images = rawImages.flatMap((image) => {
    if (!isRecord(image) || typeof image.url !== 'string') return []
    return [{
      url: image.url,
      height: typeof image.height === 'number' ? image.height : 0,
      width: typeof image.width === 'number' ? image.width : 0,
    }]
  })
  const externalUrls = isRecord(value.external_urls) ? value.external_urls : {}
  const playlistTracks = isRecord(value.tracks)
    ? value.tracks
    : isRecord(value.items)
      ? value.items
      : {}

  return {
    id: value.id,
    name: value.name,
    description: typeof value.description === 'string' ? value.description : null,
    images,
    external_urls: {
      spotify:
        typeof externalUrls.spotify === 'string'
          ? externalUrls.spotify
          : `https://open.spotify.com/playlist/${value.id}`,
    },
    tracks: { total: typeof playlistTracks.total === 'number' ? playlistTracks.total : 0 },
  }
}

export async function getSpotifyOwnerPlaylists(): Promise<SpotifyPlaylist[]> {
  const accessToken = await getValidAccessToken()
  const playlists: SpotifyPlaylist[] = []
  let offset = 0

  while (true) {
    const url = new URL('https://api.spotify.com/v1/me/playlists')
    url.searchParams.set('limit', '50')
    url.searchParams.set('offset', String(offset))

    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    })

    if (!response.ok) {
      if (response.status === 401) {
        await clearStoredTokens()
        throw new SpotifyAuthenticationError('Reconnect the owner Spotify account to continue.')
      }
      throw new SpotifyApiError('Spotify could not load the owner playlists.', response.status)
    }

    const result: unknown = await response.json()
    if (!isRecord(result) || !Array.isArray(result.items)) {
      throw new SpotifyApiError('Spotify returned an invalid playlist response.', 502)
    }

    const page = result.items.flatMap((item) => {
      const playlist = mapSpotifyPlaylist(item)
      return playlist ? [playlist] : []
    })
    playlists.push(...page)

    if (typeof result.next !== 'string' || page.length === 0) break
    offset += page.length
  }

  return playlists
}
