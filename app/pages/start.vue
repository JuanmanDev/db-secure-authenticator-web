<script setup lang="ts">
import { useSessionStore } from '~/stores/session'

const session = useSessionStore()
onMounted(() => {
  session.refreshFlags()
  if (session.hasVault) navigateTo('/lock')
})
</script>

<template>
  <div class="container" style="justify-content:center;">
    <div class="card center fade-up">
      <div class="big-icon">&#128273;</div>
      <h2 style="font-size:22px;">Secure Authenticator</h2>
      <p class="muted" style="margin-top:8px;">
        Approve your banking transactions or generate one-time passwords.
      </p>
    </div>
    <NuxtLink to="/activation" class="btn" style="text-align:center; text-decoration:none;">
      Add a device token
    </NuxtLink>
    <p class="muted center" style="margin-top:16px; font-size:12px;">
      You will need your <strong>8-digit activation code</strong> from your bank.
    </p>
  </div>
</template>
