<script setup lang="ts">
import { useSessionStore } from '~/stores/session'
import { usePendingStore } from '~/stores/pending'
import type { PendingTransaction, PendingChallenge, CrontoPattern } from '~/shared/types'

interface FullTransaction extends PendingTransaction {
  status: string
  cronto: CrontoPattern
}

const session = useSessionStore()
const pending = usePendingStore()
const items = computed(() => [
  ...pending.transactions.map((t) => ({ kind: 'tx' as const, data: t })),
  ...pending.challenges.map((c) => ({ kind: 'ch' as const, data: c }))
])

const selected = ref<FullTransaction | null>(null)
const crontoNumber = ref('')
const error = ref('')
const busy = ref(false)
const decision = ref<string | null>(null)
const CRONTO_COLORS = ['#ff5070', '#38bdf8', '#4ade80', '#facc15']
let poller: ReturnType<typeof setInterval> | undefined

async function refresh() {
  if (!session.pushId) return
  try {
    const res: any = await $fetch('/api/pending', { params: { pushId: session.pushId } })
    pending.setAll(res.transactions, res.challenges)
  } catch { /* ignore */ }
}

onMounted(async () => {
  session.refreshFlags()
  if (!session.unlocked || !session.pushId) return navigateTo('/lock')
  await refresh()
  poller = setInterval(refresh, 5000)
})

async function open(tx: PendingTransaction) {
  error.value = ''
  decision.value = null
  try {
    const full: any = await $fetch(`/api/transactions/${tx.id}`, {
      method: 'POST',
      body: { pushId: session.pushId }
    })
    selected.value = full
  } catch (e: any) {
    error.value = e?.data?.statusMessage || 'Could not load transaction'
  }
}

async function decide(choice: 'approved' | 'rejected') {
  if (!selected.value) return
  if (choice === 'approved' && crontoNumber.value !== selected.value.cronto.number) {
    error.value = 'The number does not match the CRONTO display — check the banking screen.'
    return
  }
  busy.value = true
  error.value = ''
  try {
    const res: any = await $fetch(`/api/transactions/${selected.value.id}/decide`, {
      method: 'POST',
      body: { pushId: session.pushId, decision: choice, crontoNumber: crontoNumber.value }
    })
    decision.value = res.status
    await refresh()
  } catch (e: any) {
    error.value = e?.data?.statusMessage || 'Decision failed'
  } finally {
    busy.value = false
  }
}

async function answerChallenge(id: string, action: 'answered' | 'rejected') {
  busy.value = true
  try {
    await $fetch(`/api/challenges/${id}/decide`, { method: 'POST', body: { pushId: session.pushId, action } })
    await refresh()
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="container">
    <div class="toolbar">
      <button class="back" @click="selected ? (selected = null) : navigateTo('/home')">&#8592;</button>
      <h1>{{ selected ? 'Review transaction' : 'Pending approvals' }}</h1>
    </div>

    <!-- List -->
    <div v-if="!selected">
      <div v-if="!items.length" class="card center">
        <p class="muted">Nothing pending. Send a transfer from the
          <NuxtLink to="/banking" style="color:var(--db-pink);">Banking Portal</NuxtLink>.</p>
      </div>
      <div v-for="it in items" :key="it.data.id" class="card fade-up">
        <template v-if="it.kind === 'ch'">
          <div class="list-item">
            <div>
              <div class="counterparty">Sign-in request</div>
              <div class="muted" style="font-size:13px;">{{ (it.data as PendingChallenge).message }}</div>
            </div>
          </div>
          <div class="row" style="margin-top:12px;">
            <button class="btn" :disabled="busy" @click="answerChallenge(it.data.id, 'answered')">Approve</button>
            <button class="btn danger" :disabled="busy" @click="answerChallenge(it.data.id, 'rejected')">Reject</button>
          </div>
        </template>
        <template v-else>
          <div class="list-item" style="cursor:pointer;" @click="open(it.data as PendingTransaction)">
            <div>
              <div class="counterparty">{{ (it.data as PendingTransaction).details.counterparty }}</div>
              <div class="muted" style="font-size:13px;">{{ (it.data as PendingTransaction).details.iban }}</div>
            </div>
            <div class="amount">
              {{ (it.data as PendingTransaction).details.amount }} {{ (it.data as PendingTransaction).details.currency }}
            </div>
          </div>
          <p class="muted" style="font-size:12px; margin-top:8px;">Tap to review &amp; approve</p>
        </template>
      </div>
    </div>

    <!-- Review -->
    <div v-else class="fade-up">
      <div class="card">
        <div class="counterparty">{{ selected.details.counterparty }}</div>
        <div class="amount">{{ selected.details.amount }} {{ selected.details.currency }}</div>
        <div class="kv" style="margin-top:12px;">
          <span class="k">Type</span><span class="v">{{ selected.details.type }}</span>
        </div>
        <div class="kv"><span class="k">IBAN</span><span class="v">{{ selected.details.iban }}</span></div>
        <div class="kv" v-if="selected.details.purpose">
          <span class="k">Purpose</span><span class="v">{{ selected.details.purpose }}</span>
        </div>
      </div>

      <div class="card center">
        <h2>CRONTO verification</h2>
        <p class="muted" style="font-size:12px;">
          Compare this pattern with the one shown on your banking screen, then enter its number.
        </p>
        <div class="cronto-grid">
          <div v-for="(cell, i) in selected.cronto.grid.flat()" :key="i" class="cell"
            :style="{ background: CRONTO_COLORS[cell], color: '#12122a' }">
            {{ ['A', 'B', 'C', 'D'][cell] }}
          </div>
        </div>
        <input v-model="crontoNumber" class="pin-input" style="max-width:200px; letter-spacing:8px;" placeholder="1234"
          inputmode="numeric" />
      </div>

      <div class="row">
        <button class="btn" :disabled="busy" @click="decide('approved')">Approve</button>
        <button class="btn danger" :disabled="busy" @click="decide('rejected')">Reject</button>
      </div>
      <p v-if="error" class="error">{{ error }}</p>
      <div v-if="decision" class="card center">
        <h2 :style="{ color: decision === 'approved' ? 'var(--db-green)' : 'var(--db-red)' }">
          {{ decision === 'approved' ? 'Transaction approved' : 'Transaction rejected' }}
        </h2>
        <p v-if="decision === 'approved'" class="muted" style="font-size:12px;">
          Signature delivered to the bank. The portal will now complete your transfer.
        </p>
        <button class="btn secondary" @click="navigateTo('/home')">Back to tokens</button>
      </div>
    </div>
  </div>
</template>
