import { defineEventHandler, readBody, createError } from 'h3'
import { createTransaction, getDeviceByPushId } from '../../utils/store'

interface Body {
  pushId: string
  type: string
  counterparty: string
  iban: string
  amount: number
  currency: string
  purpose?: string
}

/** Relying party (banking portal) pushes a transaction for approval. */
export default defineEventHandler(async (event) => {
  const body = await readBody<Body>(event)
  if (!body?.pushId) throw createError({ statusCode: 400, statusMessage: 'pushId required' })
  const device = await getDeviceByPushId(body.pushId)
  if (!device) throw createError({ statusCode: 404, statusMessage: 'No device linked to this push ID' })
  const tx = await createTransaction(device, {
    type: body.type || 'SEPA transfer',
    counterparty: body.counterparty || 'Unknown',
    iban: body.iban || '',
    amount: Number(body.amount) || 0,
    currency: body.currency || 'EUR',
    purpose: body.purpose
  })
  return { id: tx.id, status: tx.status, expiresAt: tx.expiresAt }
})
