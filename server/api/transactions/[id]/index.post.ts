import { defineEventHandler, readBody, createError } from 'h3'
import { crontoPattern } from '../../../utils/crypto'
import { getTransaction } from '../../../utils/store'

/** Transaction detail with CRONTO pattern for visual verification. */
export default defineEventHandler(async (event) => {
  const id = event.context.params?.id
  const body = await readBody<{ pushId?: string }>(event).catch(() => ({}) as { pushId?: string })
  const pushId = body?.pushId || ''
  const tx = await getTransaction(id!)
  if (!tx) throw createError({ statusCode: 404, statusMessage: 'Transaction not found' })
  if (tx.pushId !== pushId) throw createError({ statusCode: 403, statusMessage: 'Not your transaction' })
  if (tx.status === 'expired' || Date.now() > tx.expiresAt) {
    tx.status = 'expired'
    throw createError({ statusCode: 410, statusMessage: 'Transaction expired' })
  }
  const cronto = crontoPattern(`${tx.id}:${tx.details.amount}:${tx.details.iban}`, tx.crontoSalt)
  return { id: tx.id, details: tx.details, status: tx.status, expiresAt: tx.expiresAt, cronto }
})
