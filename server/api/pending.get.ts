import { defineEventHandler, createError, getQuery } from 'h3'
import { pendingForPushId, pendingChallengesForPushId, transactionTtl } from '../utils/store'

/** Authenticator pull: everything pending for my pushId. */
export default defineEventHandler(async (event) => {
  const pushId = String(getQuery(event).pushId || '')
  if (!pushId) throw createError({ statusCode: 400, statusMessage: 'pushId required' })
  const transactions = await pendingForPushId(pushId)
  const challenges = await pendingChallengesForPushId(pushId)
  return {
    transactions: transactions.map((t) => ({
      id: t.id,
      details: t.details,
      createdAt: t.createdAt,
      expiresAt: t.expiresAt
    })),
    challenges: challenges.map((c) => ({
      id: c.id,
      message: c.message,
      createdAt: c.createdAt,
      expiresAt: c.expiresAt
    })),
    serverTime: Date.now(),
    transactionTtl
  }
})
