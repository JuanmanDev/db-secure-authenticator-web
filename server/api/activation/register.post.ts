import { defineEventHandler, readBody, createError } from 'h3'
import { registerActivation, activationWaitMs } from '../../utils/store'

interface RegisterBody {
  code: string
  serial: string
  sequenceNumber: string
  pushId: string
  pin: string
  deviceModel: string
  osVersion: string
  appVersion: string
  language: string
}

/**
 * Real registration:
 * - server-assigned serial + sequence must match the issued invitation
 * - activation code is single-use (consumed only on success)
 * - a wrong code triggers a persisted 15-minute lockout
 * - PIN hash is stored (sha256(salt:pin)) so unlock can be verified server-side
 */
export default defineEventHandler(async (event) => {
  const body = await readBody<RegisterBody>(event)
  if (!body?.code || !body?.serial || !body?.sequenceNumber || !body?.pushId || !body?.pin) {
    throw createError({ statusCode: 400, statusMessage: 'Missing registration data' })
  }
  if (body.pin.length < 5) {
    throw createError({ statusCode: 400, statusMessage: 'PIN must be at least 5 digits' })
  }
  const waitMs = await activationWaitMs()
  if (waitMs > 0) {
    throw createError({
      statusCode: 429,
      statusMessage: `Too many attempts — next registration allowed in ${Math.ceil(waitMs / 60000)} minutes`
    })
  }
  try {
    const { device } = await registerActivation({
      code: body.code.trim(),
      serial: body.serial,
      sequenceNumber: body.sequenceNumber,
      pushId: body.pushId,
      pin: body.pin,
      deviceModel: body.deviceModel || 'WebDevice',
      osVersion: body.osVersion || 'Web',
      appVersion: body.appVersion || '1.0.0',
      language: body.language || 'en'
    })
    return { serial: device.serial, activatedAt: device.createdAt, period: 30, digits: 6 }
  } catch (e: any) {
    throw createError({
      statusCode: e?.statusCode || 500,
      statusMessage: e?.statusMessage || 'Registration failed'
    })
  }
})
