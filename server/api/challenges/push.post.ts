import { defineEventHandler, readBody, createError } from 'h3'
import { createChallenge, getDeviceByPushId, emitPush } from '../../utils/store'

/** Relying party issues a sign-in challenge. */
export default defineEventHandler(async (event) => {
  const { pushId, message } = await readBody<{ pushId: string; message?: string }>(event)
  if (!pushId) throw createError({ statusCode: 400, statusMessage: 'pushId required' })
  const device = await getDeviceByPushId(pushId)
  if (!device) throw createError({ statusCode: 404, statusMessage: 'No device linked to this push ID' })
  const ch = await createChallenge(device, message || 'Are you trying to sign in?')
  emitPush(device.pushId, 'challenge', ch.id)
  return { id: ch.id, expiresAt: ch.expiresAt }
})
