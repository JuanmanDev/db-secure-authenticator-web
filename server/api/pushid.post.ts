import { defineEventHandler, readBody, createError } from 'h3'
import { updatePushId } from '../utils/store'

/** Rotate push identifier. */
export default defineEventHandler(async (event) => {
  const { currentPushId, newPushId } = await readBody<{ currentPushId: string; newPushId: string }>(event)
  if (!currentPushId || !newPushId) throw createError({ statusCode: 400, statusMessage: 'Missing push IDs' })
  const ok = await updatePushId(currentPushId, newPushId)
  if (!ok) throw createError({ statusCode: 404, statusMessage: 'No device registered for this push ID' })
  return { updated: true }
})
