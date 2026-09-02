import { defineEventHandler, createError, getQuery } from 'h3'
import { getDeviceByPushId, getTransaction, getChallenge, pendingForPushId, persist } from '../utils/store'

/** Portal result polling; also expires stale entries. */
export default defineEventHandler(async (event) => {
  const pushId = String(getQuery(event).pushId || '')
  const txId = String(getQuery(event).tx || '')
  const chId = String(getQuery(event).challenge || '')
  if (!pushId) throw createError({ statusCode: 400, statusMessage: 'pushId required' })
  const device = await getDeviceByPushId(pushId)
  if (!device) throw createError({ statusCode: 404, statusMessage: 'No device linked to this push ID' })

  if (txId) {
    const tx = await getTransaction(txId)
    if (!tx || tx.pushId !== pushId) throw createError({ statusCode: 404, statusMessage: 'Transaction not found' })
    if (tx.status === 'pending' && Date.now() > tx.expiresAt) {
      tx.status = 'expired'
      await persist()
    }
    return { kind: 'transaction', id: tx.id, status: tx.status, decidedAt: tx.decidedAt, otp: tx.otp }
  }
  if (chId) {
    const ch = await getChallenge(chId)
    if (!ch || ch.pushId !== pushId) throw createError({ statusCode: 404, statusMessage: 'Challenge not found' })
    return { kind: 'challenge', id: ch.id, status: ch.status, answeredAt: ch.answeredAt }
  }
  return { pending: (await pendingForPushId(pushId)).length }
})
