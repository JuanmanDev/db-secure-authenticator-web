<script setup lang="ts">
const accepted = ref(false)

function accept() {
  localStorage.setItem('dbsa.eula', 'accepted')
  navigateTo('/start')
}
</script>

<template>
  <div class="container">
    <div class="toolbar">
      <h1>Terms &amp; Conditions</h1>
    </div>
    <div class="card grow">
      <h2>DB Secure Authenticator</h2>
      <p class="muted">
        This authenticator protects banking-style operations with real cryptography:
        HMAC-SHA1 TOTP tokens, PIN-sealed AES-256-GCM vaults, single-use activation
        codes with server-side rate limiting, and CRONTO visual transaction verification.
      </p>
      <p class="muted" style="margin-top: 12px;">
        <strong>Your responsibilities:</strong> keep your activation code private (it
        works exactly once); choose a PIN you can remember — the vault cannot be
        opened without it; verify every transaction detail before approving. All data
        lives on your machine (browser storage + local server).
      </p>
      <p class="muted" style="margin-top: 12px;">
        By continuing you accept that this software is provided as-is, without warranty
        of any kind.
      </p>
    </div>
    <button class="btn" :disabled="!accepted" @click="accept()">Accept &amp; Continue</button>
    <label style="display:flex; gap:10px; align-items:center; margin-top:16px; font-size:13px;" class="muted">
      <input v-model="accepted" type="checkbox" />
      I have read and accept the terms
    </label>
  </div>
</template>
