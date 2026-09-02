<script setup lang="ts">
import { useSessionStore } from '~/stores/session'

const session = useSessionStore()
const pin = ref('')
const error = ref('')
const busy = ref(false)

onMounted(() => {
  if (!localStorage.getItem('dbsa.vault')) navigateTo('/start')
  session.refreshFlags()
})

async function unlock() {
  error.value = ''
  busy.value = true
  try {
    // 1. Open the sealed vault locally (AES-GCM, PIN-derived key)
    const sealed = localStorage.getItem('dbsa.vault') || ''
    const local = await unsealVaultLocal(sealed, pin.value)
    // 2. Verify the PIN against the server and re-fetch the token seed
    const res: any = await $fetch(`/api/unlock/${local.serial}`, {
      method: 'POST',
      body: { pin: pin.value }
    })
    if (res.secretHex !== local.secretHex) throw new Error('seed mismatch')
    // 3. Session unlock — secret held in memory only
    session.unlock({ serial: local.serial, secretHex: res.secretHex, pushId: local.pushId })
    navigateTo('/home')
  } catch (e: any) {
    error.value = 'Incorrect PIN — please try again.'
  } finally {
    busy.value = false
  }
}

async function unsealVaultLocal(blob: string, pin: string) {
  const { unsealVault } = await import('~/composables/useCrypto')
  return unsealVault(blob, pin)
}
</script>

<template>
  <div class="container" style="justify-content:center;">
    <div class="card center fade-up">
      <div class="big-icon">&#128274;</div>
      <h2 style="font-size:20px;">Unlock</h2>
      <p class="muted">Enter your PIN to open the vault</p>
    </div>
    <input v-model="pin" type="password" inputmode="numeric" class="pin-input" placeholder="•••••"
      @keyup.enter="unlock()" />
    <button class="btn" style="margin-top:16px;" :disabled="busy" @click="unlock()">
      {{ busy ? 'Verifying…' : 'Unlock' }}
    </button>
    <p v-if="error" class="error">{{ error }}</p>
    <p class="muted center" style="font-size:11px; margin-top:14px;">
      The PIN is verified locally against your encrypted vault <em>and</em> against the
      server. If you lost the PIN, delete the device (start screen) and re-activate.
    </p>
  </div>
</template>
