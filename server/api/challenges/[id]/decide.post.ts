import { defineEventHandler, readBody, createError } from 'h3'
import { ocraResponse } from '../../../utils/crypto'
import { getChallenge, getDeviceByPushId, emitPush, persist } from '../../../utils/store'

interface Body {
  pushId: string
  action: 'answered' | 'rejected'
}

/** Challenge answer with OCRA-style response. */
export default defineEventHandler(async (event) => {
  const id = event.context.params?.id
  const body = await readBody<Body>(event)
  const ch = await getChallenge(id!)
  if (!ch) throw createError({ statusCode: 404, statusMessage: 'Challenge not found' })
  const device = await getDeviceByPushId(body.pushId)
  if (!device || device.serial !== ch.serial) {
    throw createError({ statusCode: 403, statusMessage: 'Not your challenge' })
  }
  if (ch.status !== 'pending' || Date.now() > ch.expiresAt) {
    throw createError({ statusCode: 409, statusMessage: 'Challenge no longer pending' })
  }

  ch.status = body.action
  ch.answeredAt = Date.now()
  await persist()

  const response =
    body.action === 'answered'
      ? ocraResponse('ocra-demo-salt', ch.challengeCode, Buffer.from(device.deviceKey, 'hex'))
      : undefined

  emitPush(device.pushId, 'challenge', ch.id)
  return { id: ch.id, status: ch.status, response }
})
