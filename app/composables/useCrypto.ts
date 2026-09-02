/**
 * Client-side crypto (WebCrypto):
 * - HOTP/TOTP identical to server implementation (HMAC-SHA1)
 * - PIN-sealed vault: PBKDF2(10k) -> AES-256-GCM. The token secret never
 *   touches localStorage in plaintext — it lives only inside the sealed blob.
 */

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('')
}

export function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2)
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16)
  return out
}

async function importHmacKey(raw: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign'])
}

export async function hotp(secretHex: string, counter: number, digits = 6): Promise<string> {
  const key = await importHmacKey(hexToBytes(secretHex))
  const msg = new Uint8Array(8)
  const view = new DataView(msg.buffer)
  view.setUint32(0, Math.floor(counter / 0x100000000))
  view.setUint32(4, counter >>> 0)
  const digest = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg))
  const offset = digest[digest.length - 1] & 0x0f
  const code =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff)
  return String(code % 10 ** digits).padStart(digits, '0')
}

export async function totp(secretHex: string, forTime = Date.now(), step = 30, digits = 6): Promise<string> {
  return hotp(secretHex, Math.floor(forTime / 1000 / step), digits)
}

async function derivePinKey(pin: string, salt: Uint8Array): Promise<Uint8Array> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 10000, hash: 'SHA-256' }, base, 256)
  return new Uint8Array(bits)
}

export interface VaultData {
  serial: string
  secretHex: string
  pushId: string
  period: number
  digits: number
  activatedAt: number
}

/** Seal vault with PIN -> AES-GCM blob (hex). */
export async function sealVault(vault: VaultData, pin: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const keyBytes = await derivePinKey(pin, salt)
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'AES-GCM' }, false, ['encrypt'])
  const enc = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(vault)))
  )
  const out = new Uint8Array(16 + 12 + enc.length)
  out.set(salt, 0)
  out.set(iv, 16)
  out.set(enc, 28)
  return bytesToHex(out)
}

/** Open the sealed vault with the PIN. Throws if the PIN is wrong. */
export async function unsealVault(blob: string, pin: string): Promise<VaultData> {
  const raw = hexToBytes(blob)
  const salt = raw.slice(0, 16)
  const iv = raw.slice(16, 28)
  const enc = raw.slice(28)
  const keyBytes = await derivePinKey(pin, salt)
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'AES-GCM' }, false, ['decrypt'])
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, enc)
  return JSON.parse(new TextDecoder().decode(plain)) as VaultData
}

export function randomPushId(): string {
  return 'web-' + bytesToHex(crypto.getRandomValues(new Uint8Array(10)))
}

export function randomCrontoSalt(): string {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(16)))
}
