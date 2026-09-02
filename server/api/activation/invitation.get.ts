import { defineEventHandler } from 'h3'
import { createInvitation, activationWaitMs } from '../../utils/store'

/** Server issues the invitation: serial + sequence for this activation code. */
export default defineEventHandler(async () => {
  const invitation = await createInvitation()
  const waitMs = await activationWaitMs()
  return {
    serial: invitation.serial,
    sequenceNumber: invitation.sequenceNumber,
    rateLimited: waitMs > 0,
    retryInMinutes: waitMs > 0 ? Math.ceil(waitMs / 60000) : 0
  }
})
