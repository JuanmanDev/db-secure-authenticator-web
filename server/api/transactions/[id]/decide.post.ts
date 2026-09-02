import { defineEventHandler, readBody, createError } from 'h3'
import { crontoPattern, totp, deriveTokenSecret } from '../../../utils/crypto'
import { getTransaction, getDeviceByPushId, emitPush, getMasterSeed, persist } from '../../../utils/store'

interface Body {
  pushId: string
  decision: 'approved' | 'rejected'
  crontoNumber?: string
}

/** Decision: approve requires the matching CRONTO number; approval is signed with a TOTP. */
export default defineEventHandler(async (event) => {
  const id = event.context.params?.id
  const body = await readBody<Body>(event)
  const tx = await getTransaction(id!)
  if (!tx) throw createError({ statusCode: 404, statusMessage: 'Transaction not found' })
  const device = await getDeviceByPushId(body.pushId)
  if (!device || device.serial !== tx.serial) {
    throw createError({ statusCode: 403, statusMessage: 'Not your transaction' })
  }
  if (tx.status !== 'pending' || Date.now() > tx.expiresAt) {
    throw createError({ statusCode: 409, statusMessage: 'Transaction no longer pending' })
  }

  if (body.decision === 'approved') {
    const expected = crontoPattern(`${tx.id}:${tx.details.amount}:${tx.details.iban}`, tx.crontoSalt)
    if (body.crontoNumber !== expected.number) {
      throw createError({ statusCode: 400, statusMessage: 'CRONTO number mismatch' })
    }
    const seed = await getMasterSeed()
    const secret = deriveTokenSecret(seed, device.serial)
    tx.otp = totp(secret)
  }

  tx.status = body.decision
  tx.decidedAt = Date.now()
  await persist()

  emitPush(tx.pushId, 'transaction', tx.id)
  return { id: tx.id, status: tx.status, decidedAt: tx.decidedAt, otp: tx.otp }
})
