import { createHmac, pbkdf2Sync } from 'node:crypto'

export function hmacSha256(key: Buffer, msg: Buffer): Buffer {
  return createHmac('sha256', key).update(msg).digest()
}

export function hotp(secret: Buffer, counter: number, digits = 6): string {
  const buf = Buffer.alloc(8)
  buf.writeUInt32BE(Math.floor(counter / 0x100000000), 0)
  buf.writeUInt32BE(counter >>> 0, 4)
  const digest = createHmac('sha1', secret).update(buf).digest()
  const offset = digest[digest.length - 1] & 0x0f
  const code =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff)
  return String(code % 10 ** digits).padStart(digits, '0')
}

export function totp(secret: Buffer, forTime = Date.now(), step = 30, digits = 6): string {
  return hotp(secret, Math.floor(forTime / 1000 / step), digits)
}

export function deriveTokenSecret(masterSeed: string, serial: string): Buffer {
  return pbkdf2Sync(masterSeed, `token:${serial}`, 1000, 20, 'sha256')
}

export function crontoPattern(data: string, salt: string): { grid: number[][]; number: string } {
  const h = hmacSha256(Buffer.from(salt), Buffer.from(data))
  const grid: number[][] = []
  for (let row = 0; row < 4; row++) {
    const r: number[] = []
    for (let col = 0; col < 4; col++) r.push(h[row * 4 + col] % 4)
    grid.push(r)
  }
  const number = String((h.readUInt32BE(16) % 9000) + 1000)
  return { grid, number }
}

export function ocraResponse(salt: string, challenge: string, deviceKey: Buffer): string {
  return (
    hmacSha256(Buffer.from(salt), Buffer.from(challenge)).subarray(0, 4).toString('hex') +
    hmacSha256(deviceKey, Buffer.from(challenge)).subarray(0, 4).toString('hex')
  )
}
