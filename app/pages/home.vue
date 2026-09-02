<script setup lang="ts">
import { totp } from '~/composables/useCrypto'
import { useSessionStore } from '~/stores/session'
import { usePendingStore } from '~/stores/pending'

const session = useSessionStore()
const pending = usePendingStore()
const otp = ref('------')
const secondsLeft = ref(30)
const progress = ref(100)
let timer: ReturnType<typeof setInterval> | undefined
let poller: ReturnType<typeof setInterval> | undefined

async function tick() {
  if (!session.secretHex) return
  otp.value = await totp(session.secretHex)
  const ms = Date.now() % 30000
  secondsLeft.value = Math.ceil((30000 - ms) / 1000)
  progress.value = (ms / 30000) * 100
}

async function refresh() {
  if (!session.pushId) return
  try {
    const res: any = await $fetch('/api/pending', { params: { pushId: session.pushId } })
    pending.setAll(res.transactions, res.challenges)
  } catch { /* offline */ }
}

onMounted(async () => {
  session.refreshFlags()
  // Session marker exists but the secret is memory-only -> re-lock on reload
  if (!session.unlocked || !session.secretHex) return navigateTo('/lock')
  await tick()
  timer = setInterval(tick, 500)
  await refresh()
  poller = setInterval(refresh, 4000)
  try {
    const es = new EventSource(`/api/notifications/stream?pushId=${session.pushId}`)
    es.onmessage = refresh
  } catch { /* SSE unsupported — polling covers it */ }
})

onUnmounted(() => {
  if (timer) clearInterval(timer)
  if (poller) clearInterval(poller)
})

function lock() {
  session.lock()
  navigateTo('/lock')
}
</script>

<template>
  <div class="container">
    <div class="toolbar">
      <h1>My tokens</h1>
      <button class="back" style="margin-left:auto;" title="Lock" @click="lock()">&#128274;</button>
      <NuxtLink to="/settings" class="back" title="Settings" style="text-decoration:none;">&#9881;</NuxtLink>
    </div>

    <div class="card center fade-up">
      <h2 class="muted" style="font-size:12px; letter-spacing:2px; text-transform:uppercase;">One-time password</h2>
      <div class="otp-code">{{ otp }}</div>
      <div class="progress-ring">
        <svg width="52" height="52">
          <circle cx="26" cy="26" r="22" stroke="rgba(255,255,255,0.12)" stroke-width="4" fill="none" />
          <circle cx="26" cy="26" r="22" stroke="#ff5070" stroke-width="4" fill="none" stroke-dasharray="138"
            :stroke-dashoffset="138 - (138 * progress / 100)" />
        </svg>
        <div class="value">{{ secondsLeft }}</div>
      </div>
      <p class="muted" style="font-size:12px;">valid {{ secondsLeft }}s · serial {{ session.serial }}</p>
    </div>

    <NuxtLink v-if="pending.transactions.length || pending.challenges.length" to="/transaction" class="btn"
      style="text-align:center; text-decoration:none;">
      Pending approvals ({{ pending.transactions.length + pending.challenges.length }})
    </NuxtLink>
    <p v-else class="muted center" style="margin-top:14px; font-size:13px;">
      No pending approvals. Send a transfer from the
      <NuxtLink to="/banking" style="color:var(--db-pink);">Banking Portal</NuxtLink>.
    </p>
  </div>
</template>
