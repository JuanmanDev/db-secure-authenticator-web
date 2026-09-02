<script setup lang="ts">
import { randomPushId } from '~/composables/useCrypto'

interface Invitation {
  serial: string
  sequenceNumber: string
  rateLimited: boolean
  retryInMinutes: number
}

const step = ref<1 | 2 | 3>(1)
const invitation = ref<Invitation | null>(null)
const code = ref('')
const pin = ref('')
const pin2 = ref('')
const error = ref('')
const busy = ref(false)
const lockCountdown = ref(0)
let lockTimer: ReturnType<typeof setInterval> | undefined

const codeDigits = computed(() => code.value.replace(/\D/g, ''))

async function loadInvitation() {
  try {
    invitation.value = await $fetch<Invitation>('/api/activation/invitation')
    if (invitation.value.rateLimited) startLockCountdown()
  } catch {
    error.value = 'Could not reach the server — is it running?'
  }
}

function startLockCountdown() {
  if (lockTimer) clearInterval(lockTimer)
  lockTimer = setInterval(() => {
    lockCountdown.value = Math.max(0, invitation.value?.retryInMinutes || 0)
    if (lockCountdown.value <= 0 && lockTimer) {
      clearInterval(lockTimer)
      loadInvitation()
    }
  }, 5000)
}

onMounted(loadInvitation)

function goToCodeStep() {
  if (invitation.value?.rateLimited) {
    error.value = `Server locked: try again in ${invitation.value.retryInMinutes} minutes.`
    return
  }
  error.value = ''
  step.value = 2
}

async function activate() {
  if (codeDigits.value.length !== 8) {
    error.value = 'The activation code has 8 digits.'
    return
  }
  if (pin.value.length < 5) { error.value = 'PIN must be at least 5 digits.'; return }
  if (pin.value !== pin2.value) { error.value = 'PINs do not match.'; return }
  error.value = ''
  busy.value = true
  try {
    await $fetch('/api/activation/register', {
      method: 'POST',
      body: {
        code: codeDigits.value,
        serial: invitation.value!.serial,
        sequenceNumber: invitation.value!.sequenceNumber,
        pushId: randomPushId(),
        pin: pin.value,
        deviceModel: navigator.userAgent.includes('Firefox') ? 'Firefox WebDevice' : 'Chrome WebDevice',
        osVersion: navigator.platform || 'Web',
        appVersion: '1.0.0',
        language: navigator.language
      }
    })
    step.value = 3
  } catch (e: any) {
    const status = e?.statusCode || e?.status
    const msg = e?.data?.statusMessage || e?.message || 'Activation failed'
    error.value = status === 429 ? msg : `Activation failed: ${msg}`
    await loadInvitation()
    if (invitation.value?.rateLimited) startLockCountdown()
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="container">
    <!-- Stepper -->
    <div class="steps">
      <div v-for="s in 3" :key="s" class="step" :class="{ active: s === step, done: s < step }">
        <div class="dot">{{ s < step ? '✓' : s }}</div>
        <div class="label">{{ ['Welcome', 'Activate', 'Ready'][s - 1] }}</div>
      </div>
      <div class="step-line" :style="{ width: `${((step - 1) / 2) * 100}%` }" />
    </div>

    <!-- Step 1: welcome -->
    <div v-if="step === 1" class="card fade-up center grow">
      <div class="big-icon">&#128273;</div>
      <h2>Activate your authenticator</h2>
      <p class="muted" style="margin-top:8px;">
        This device will hold a <strong>digital token</strong> that generates one-time
        passwords and approves your banking transactions.
      </p>
      <div class="info-box left" style="margin-top:16px;">
        <p><strong>Before you start</strong></p>
        <p class="muted" style="margin-top:6px; font-size:13px;">
          You need an <strong>activation code</strong> — 8 digits, issued by your bank.
          Each code works exactly <strong>once</strong>, and for security you can try
          activation only <strong>once every 15 minutes</strong>. Keep your code safe.
        </p>
      </div>
      <div class="info-box left" style="margin-top:10px;">
        <p class="muted" style="font-size:12.5px;">
          <strong>Serial</strong> {{ invitation?.serial || '…' }} ·
          <strong>Sequence</strong> {{ invitation?.sequenceNumber || '…' }}<br />
          Assigned by the server for this registration.
        </p>
      </div>
      <button class="btn" style="margin-top:20px;" :disabled="busy" @click="goToCodeStep">
        I have my activation code
      </button>
    </div>

    <!-- Step 2: code + PIN -->
    <div v-else-if="step === 2" class="card fade-up grow">
      <h2>Activate</h2>
      <p class="muted" style="font-size:13px; margin-bottom:14px;">
        Enter your 8-digit code, then choose a PIN that will protect the token on this device.
      </p>

      <label class="field-label">Activation code</label>
      <input v-model="code" class="code-input" placeholder="••••••••" maxlength="8" inputmode="numeric"
        :disabled="busy || !!invitation?.rateLimited" />

      <label class="field-label" style="margin-top:16px;">PIN (min 5 digits)</label>
      <input v-model="pin" type="password" inputmode="numeric" class="pin-input" placeholder="•••••"
        :disabled="busy" />
      <label class="field-label" style="margin-top:10px;">Repeat PIN</label>
      <input v-model="pin2" type="password" inputmode="numeric" class="pin-input" placeholder="•••••"
        :disabled="busy" @keyup.enter="activate()" />

      <div class="info-box left" style="margin-top:14px;">
        <p class="muted" style="font-size:12.5px;">
          Your PIN is stored only as a salted hash on the server, and locally it
          derives an AES-256-GCM key (PBKDF2, 10 000 iterations) that seals your token.
          If you forget the PIN the token <strong>cannot be recovered</strong> — you
          would need a new activation code.
        </p>
      </div>

      <p v-if="invitation?.rateLimited" class="error">
        Locked after a failed attempt. Next try in ~{{ invitation.retryInMinutes }} minutes.
      </p>
      <p v-if="error" class="error">{{ error }}</p>

      <button class="btn" style="margin-top:16px;" :disabled="busy || !!invitation?.rateLimited" @click="activate()">
        {{ busy ? 'Activating…' : 'Activate device' }}
      </button>
      <p class="muted center" style="font-size:11px; margin-top:10px;">
        The code is consumed only on success; a wrong code starts the 15-minute lockout.
      </p>
    </div>

    <!-- Step 3: done -->
    <div v-else class="card fade-up center grow" style="justify-content:center;">
      <div class="big-icon" style="color:var(--db-green);">&#10004;</div>
      <h2 style="color:var(--db-green);">Device activated</h2>
      <div class="kv" style="justify-content:center; margin-top:6px;">
        <span class="v" style="font-size:15px;">{{ invitation?.serial }}</span>
      </div>
      <p class="muted" style="margin-top:8px;">
        Unlock with your new PIN to start using your token.
      </p>
      <button class="btn" style="margin-top:20px;" @click="navigateTo('/lock')">Continue to unlock</button>
    </div>
  </div>
</template>
