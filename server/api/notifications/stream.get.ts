import { defineEventHandler } from 'h3'
import { onPush } from '../../utils/store'

/** SSE stream: instant notification delivery (simulates FCM push). */
export default defineEventHandler((event) => {
  const pushId = String(getQuery(event).pushId || '')
  if (!pushId) {
    setResponseStatus(event, 400)
    return 'pushId required'
  }

  setResponseHeader(event, 'content-type', 'text/event-stream')
  setResponseHeader(event, 'cache-control', 'no-cache')
  setResponseHeader(event, 'connection', 'keep-alive')
  setResponseStatus(event, 200)

  let keepAlive: ReturnType<typeof setInterval> | null = null
  let unsubscribe: (() => void) | null = null

  event.node.res.on('close', () => {
    if (keepAlive) clearInterval(keepAlive)
    if (unsubscribe) unsubscribe()
  })

  return new Promise<void>((resolve) => {
    unsubscribe = onPush((evt) => {
      if (evt.pushId !== pushId) return
      event.node.res.write(`data: ${JSON.stringify(evt)}\n\n`)
    })
    keepAlive = setInterval(() => {
      event.node.res.write(': ping\n\n')
    }, 15000)
    resolve()
  })
})
