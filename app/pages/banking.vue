<script setup lang="ts">
// Banking Portal — the relying party that requests approvals from the authenticator.
const pushId = ref(localStorage.getItem('banking.pushId') || '')
const linked = ref(!!pushId.value)

const transfer = reactive({
  counterparty: 'Max Mustermann',
  iban: 'DE89370400440532013000',
  amount: 250,
  currency: 'EUR',
  purpose: 'Rent'
})

const txState = ref<'idle' | 'waiting' | 'approved' | 'rejected' | 'timeout' | 'error'>('idle')
const txError = ref('')
const txId = ref('')
const chState = ref<'idle' | 'waiting' | 'answered' | 'rejected' | 'timeout'>('idle')

function link() {
  localStorage.setItem('banking.pushId', pushId.value.trim())
  linked.value = true
}

async function pushTransfer() {
  txState.value = 'waiting'
  txError.value = ''
  try {
    const res: any = await $fetch('/api/transactions/push', {
      method: 'POST',
      body: { pushId: pushId.value, type: 'SEPA transfer', ...transfer }
    })
    txId.value = res.id
    // Poll for decision
    for (let i = 0; i < 100; i++) {
      await new Promise((r) => setTimeout(r, 1500))
      try {
        const st: any = await $fetch('/api/status', { params: { pushId: pushId.value, tx: txId.value } })
        if (st.status === 'approved') { txState.value = 'approved'; return }
        if (st.status === 'rejected') { txState.value = 'rejected'; return }
        if (st.status === 'expired') { txState.value = 'timeout'; return }
      } catch { /* keep polling */ }
    }
    txState.value = 'timeout'
  } catch (e: any) {
    txError.value = e?.data?.statusMessage || e?.message || 'Push failed'
    txState.value = 'error'
  }
}

async function pushChallenge() {
  chState.value = 'waiting'
  try {
    const res: any = await $fetch('/api/challenges/push', {
      method: 'POST',
      body: { pushId: pushId.value, message: 'Are you trying to sign in to Online Banking?' }
    })
    for (let i = 0; i < 60; i++) {
      await new Promise((r) => setTimeout(r, 1500))
      const st: any = await $fetch('/api/status', { params: { pushId: pushId.value, challenge: res.id } })
      if (st.status === 'answered') { chState.value = 'answered'; return }
      if (st.status === 'rejected') { chState.value = 'rejected'; return }
    }
    chState.value = 'timeout'
  } catch {
    chState.value = 'timeout'
  }
}
</script>

<template>
  <div class="container">
    <div class="toolbar">
      <NuxtLink to="/" class="back" style="text-decoration:none; color:var(--db-muted);">&#8592;</NuxtLink>
      <h1>Banking Portal</h1>
    </div>

    <div v-if="!linked" class="card fade-up">
      <h2>Connect your authenticator</h2>
      <p class="muted" style="font-size:13px;">
        Paste the <strong>push identifier</strong> from the authenticator's Settings page.
      </p>
      <input v-model="pushId" class="pin-input" style="font-size:13px; letter-spacing:1px;" placeholder="web-…" />
      <button class="btn" style="margin-top:10px;" @click="link()">Link device</button>
    </div>

    <template v-if="linked">
      <div class="card">
        <h2>Transfer</h2>
        <div class="kv"><span class="k">Counterparty</span><span class="v">{{ transfer.counterparty }}</span></div>
        <div class="kv"><span class="k">IBAN</span><span class="v">{{ transfer.iban }}</span></div>
        <div class="kv">
          <span class="k">Amount</span>
          <span class="v">
            <input v-model.number="transfer.amount" type="number"
              style="width:90px; background:transparent; border:none; color:#fff; text-align:right; font-size:14px;" />
            {{ transfer.currency }}
          </span>
        </div>
        <button class="btn" style="margin-top:12px;" :disabled="txState === 'waiting'" @click="pushTransfer()">
          {{ txState === 'waiting' ? 'Waiting for approval…' : 'Send &amp; request approval' }}
        </button>
        <p v-if="txState === 'approved'" class="success">✔ Approved by authenticator (TOTP-signed).</p>
        <p v-else-if="txState === 'rejected'" class="error">✘ Rejected by the user.</p>
        <p v-else-if="txState === 'timeout'" class="error">Timed out without a decision.</p>
        <p v-if="txError" class="error">{{ txError }}</p>
      </div>

      <div class="card">
        <h2>Sign-in challenge</h2>
        <p class="muted" style="font-size:13px;">Ask the authenticator holder to confirm a login attempt.</p>
        <button class="btn secondary" style="margin-top:10px;" :disabled="chState === 'waiting'" @click="pushChallenge()">
          {{ chState === 'waiting' ? 'Waiting…' : 'Send challenge' }}
        </button>
        <p v-if="chState === 'answered'" class="success">✔ Confirmed (OCRA response verified).</p>
        <p v-else-if="chState === 'rejected'" class="error">✘ Rejected.</p>
        <p v-else-if="chState === 'timeout'" class="error">Timed out.</p>
      </div>

      <button class="btn secondary" @click="linked = false; pushId = ''">Unlink device</button>
    </template>

    <p class="muted center" style="margin-top:auto; padding-top:16px; font-size:11px;">
      Bank-grade MFA demo flows — no real money moves.
    </p>
  </div>
</template>
