const textEncoder = new TextEncoder()
const SESSION_IDLE_SECONDS = 8 * 60 * 60
const SESSION_MAX_LIFETIME_SECONDS = 7 * 24 * 60 * 60
const MIN_SECRET_BYTES = 32

export const ADMIN_SESSION_COOKIE = 'ella_admin_session'

export type AdminSession = {
  token: string
  maxAge: number
}

type SessionClaims = {
  v: 1
  sub: 'admin'
  iat: number
  exp: number
}

function getSecret(): string | undefined {
  return process.env.ADMIN_SESSION_SECRET || undefined
}

export function isAdminSessionConfigured(): boolean {
  const secret = getSecret()
  return Boolean(secret && textEncoder.encode(secret).byteLength >= MIN_SECRET_BYTES)
}

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function decodeBase64Url(value: string): Uint8Array<ArrayBuffer> | null {
  if (!value || !/^[A-Za-z0-9_-]+$/.test(value) || value.length % 4 === 1) return null
  try {
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
    const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4))
    const bytes = new Uint8Array(new ArrayBuffer(binary.length))
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index)
    }
    return bytes
  } catch {
    return null
  }
}

async function getSigningKey(): Promise<CryptoKey> {
  const secret = getSecret()
  if (!secret || !isAdminSessionConfigured()) {
    throw new Error('Admin session signing is not configured.')
  }
  return crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  )
}

async function signClaims(claims: SessionClaims): Promise<string> {
  const payload = encodeBase64Url(textEncoder.encode(JSON.stringify(claims)))
  const signature = await crypto.subtle.sign(
    'HMAC',
    await getSigningKey(),
    textEncoder.encode(payload),
  )
  return `${payload}.${encodeBase64Url(new Uint8Array(signature))}`
}

function decodeClaims(payload: Uint8Array): SessionClaims | null {
  try {
    const parsed: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(payload))
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      !('v' in parsed) ||
      parsed.v !== 1 ||
      !('sub' in parsed) ||
      parsed.sub !== 'admin' ||
      !('iat' in parsed) ||
      typeof parsed.iat !== 'number' ||
      !Number.isSafeInteger(parsed.iat) ||
      !('exp' in parsed) ||
      typeof parsed.exp !== 'number' ||
      !Number.isSafeInteger(parsed.exp)
    ) {
      return null
    }

    return parsed as SessionClaims
  } catch {
    return null
  }
}

async function getVerifiedClaims(token: string | null | undefined): Promise<SessionClaims | null> {
  if (!token || token.length > 2048 || !isAdminSessionConfigured()) return null
  const separator = token.indexOf('.')
  if (separator <= 0 || separator !== token.lastIndexOf('.')) return null

  const payloadPart = token.slice(0, separator)
  const signature = decodeBase64Url(token.slice(separator + 1))
  const payloadBytes = decodeBase64Url(payloadPart)
  if (!signature || signature.byteLength !== 32 || !payloadBytes) return null

  try {
    const validSignature = await crypto.subtle.verify(
      'HMAC',
      await getSigningKey(),
      signature,
      textEncoder.encode(payloadPart),
    )
    if (!validSignature) return null

    const claims = decodeClaims(payloadBytes)
    if (!claims) return null
    const now = Math.floor(Date.now() / 1000)
    const absoluteExpiry = claims.iat + SESSION_MAX_LIFETIME_SECONDS
    if (
      claims.iat > now + 60 ||
      claims.exp <= now ||
      claims.exp <= claims.iat ||
      claims.exp > absoluteExpiry ||
      claims.exp > now + SESSION_IDLE_SECONDS
    ) {
      return null
    }
    return claims
  } catch {
    return null
  }
}

export async function verifyAdminSession(token: string | null | undefined): Promise<boolean> {
  return Boolean(await getVerifiedClaims(token))
}

export async function createAdminSession(): Promise<AdminSession> {
  const issuedAt = Math.floor(Date.now() / 1000)
  const expiresAt = issuedAt + SESSION_IDLE_SECONDS
  const claims: SessionClaims = { v: 1, sub: 'admin', iat: issuedAt, exp: expiresAt }
  return { token: await signClaims(claims), maxAge: SESSION_IDLE_SECONDS }
}

export async function refreshAdminSession(
  token: string | null | undefined,
): Promise<AdminSession | null> {
  const claims = await getVerifiedClaims(token)
  if (!claims) return null

  const now = Math.floor(Date.now() / 1000)
  const expiresAt = Math.min(now + SESSION_IDLE_SECONDS, claims.iat + SESSION_MAX_LIFETIME_SECONDS)
  const maxAge = expiresAt - now
  if (maxAge <= 0) return null

  return {
    token: await signClaims({ ...claims, exp: expiresAt }),
    maxAge,
  }
}

export function getSafeAdminReturnTo(value: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return '/admin'
  }

  try {
    const destination = new URL(value, 'https://admin.invalid')
    const isAdminPath =
      destination.pathname === '/admin' || destination.pathname.startsWith('/admin/')
    const isLoginPath =
      destination.pathname === '/admin/login' || destination.pathname.startsWith('/admin/login/')
    if (destination.origin !== 'https://admin.invalid' || !isAdminPath || isLoginPath) {
      return '/admin'
    }
    return `${destination.pathname}${destination.search}`
  } catch {
    return '/admin'
  }
}
