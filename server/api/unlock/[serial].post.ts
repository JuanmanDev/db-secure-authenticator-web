import { defineEventHandler, createError, readBody } from 'h3'
import { getDeviceBySerial, getMasterSeed, hashPin, persist } from '../../utils/store'
import { deriveTokenSecret } from '../../utils/crypto'

/**
 * PIN-gated unlock (mirrors the original app's hashPin check):
 * returns the token seed only when the supplied PIN matches the stored hash.
 * The client immediately seals it into its AES-GCM vault.
 */
export default defineEventHandler(async (event) => {
  const serial = event.context.params?.serial
  const body = await readBody<{ pin?: string }>(event).catch(() => ({}) as { pin?: string })
  if (!serial || !body?.pin) throw createError({ statusCode: 400, statusMessage: 'serial and pin required' })

  const device = await getDeviceBySerial(serial)
  if (!device) throw createError({ statusCode: 404, statusMessage: 'Device not registered' })
  if (device.pinHash !== hashPin(body.pin, device.pinSalt)) {
    throw createError({ statusCode: 403, statusMessage: 'Incorrect PIN' })
  }

  device.lastAuthAt = Date.now()
  await persist()
  const seed = await getMasterSeed()
  const secret = deriveTokenSecret(seed, device.serial)
  return { secretHex: secret.toString('hex'), period: 30, digits: 6 }
})
