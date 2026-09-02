import { defineStore } from 'pinia'
import type { PendingTransaction, PendingChallenge } from '~/shared/types'

export const usePendingStore = defineStore('pending', () => {
  const transactions = ref<PendingTransaction[]>([])
  const challenges = ref<PendingChallenge[]>([])

  function setAll(t: PendingTransaction[], c: PendingChallenge[]) {
    transactions.value = t
    challenges.value = c
  }

  function clearFor(kind: 'transaction' | 'challenge', id: string) {
    if (kind === 'transaction') transactions.value = transactions.value.filter((t) => t.id !== id)
    else challenges.value = challenges.value.filter((c) => c.id !== id)
  }

  return { transactions, challenges, setAll, clearFor }
})
