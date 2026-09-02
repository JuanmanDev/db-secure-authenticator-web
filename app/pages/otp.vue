<script setup lang="ts">
import { totp } from '~/composables/useCrypto'
import { useSessionStore } from '~/stores/session'

const session = useSessionStore()
const otp = ref('------')
const secondsLeft = ref(30)

onMounted(async () => {
  if (!session.unlocked) return navigateTo('/lock')
  const tick = async () => {
    if (!session.secretHex) return
    otp.value = await totp(session.secretHex)
    secondsLeft.value = Math.ceil((30000 - (Date.now() % 30000)) / 1000)
  }
  await tick()
  setInterval(tick, 500)
})
</script>

<template>
  <div class="container">
    <div class="toolbar">
      <button class="back" @click="navigateTo('/home')">&#8592;</button>
      <h1>One-time password</h1>
    </div>
    <div class="card center fade-up">
      <div class="otp-code">{{ otp }}</div>
      <p class="muted">valid for {{ secondsLeft }}s</p>
      <p class="muted" style="font-size:11px; margin-top:8px;">
        Use this code in your bank's login form when asked for your token.
      </p>
    </div>
  </div>
</template>
