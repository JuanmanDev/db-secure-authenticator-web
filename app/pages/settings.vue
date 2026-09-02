<script setup lang="ts">
import { useSessionStore } from '~/stores/session'
import { randomPushId } from '~/composables/useCrypto'

const session = useSessionStore()
const msg = ref('')
const busy = ref(false)

async function rotate() {
  busy.value = true
  msg.value = ''
  try {
    const newId = randomPushId()
    const oldId = session.pushId!
    await $fetch('/api/pushid', { method: 'POST', body: { currentPushId: oldId, newPushId: newId } })
    // Re-seal vault with the new pushId inside (PIN required) — simpler: store mapping server-side only
    session.setPushId(newId)
    msg.value = `Push identifier updated. Use this in the Banking Portal: ${newId}`
  } catch (e: any) {
    msg.value = e?.data?.statusMessage || 'Rotation failed'
  } finally {
    busy.value = false
  }
}

function wipe() {
  localStorage.removeItem('dbsa.vault')
  localStorage.removeItem('dbsa.session')
  session.lock()
  navigateTo('/start')
}
</script>

<template>
  <div class="container">
    <div class="toolbar">
      <button class="back" @click="navigateTo('/home')">&#8592;</button>
      <h1>Settings</h1>
    </div>

    <div class="card">
      <h2>Push notifications</h2>
      <p class="muted" style="font-size:13px;">
        This identifier links the Banking Portal to your device (simulates FCM token).
        Enter it in the Banking Portal to receive approval requests.
      </p>
      <div class="kv" style="margin-top:8px;"><span class="k">Current ID</span><span class="v">{{ session.pushId }}</span></div>
      <button class="btn secondary" style="margin-top:10px;" :disabled="busy" @click="rotate()">
        {{ busy ? 'Rotating…' : 'Rotate identifier' }}
      </button>
      <p v-if="msg" class="success">{{ msg }}</p>
    </div>

    <div class="card">
      <h2>Device</h2>
      <div class="kv"><span class="k">Serial</span><span class="v">{{ session.serial }}</span></div>
      <div class="kv"><span class="k">Token</span><span class="v">TOTP · SHA1 · 30s · 6 digits</span></div>
      <div class="kv"><span class="k">Vault</span><span class="v">AES-256-GCM · PIN-derived key</span></div>
    </div>

    <button class="btn danger" @click="wipe()">Delete this device token</button>
    <p class="muted center" style="font-size:11px; margin-top:10px;">
      Deleting requires a new activation code to re-register.
    </p>
  </div>
</template>
