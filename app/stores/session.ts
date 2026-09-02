import { defineStore } from 'pinia'

/**
 * Session state. The unsealed token secret lives ONLY in memory while unlocked.
 * On reload, 'dbsa.session' (serial + pushId, no secret) lets /home redirect to
 * /lock for a fresh PIN entry — mirroring the mobile app's lock-on-restart.
 */
export const useSessionStore = defineStore('session', () => {
  const serial = ref<string | null>(null)
  const secretHex = ref<string | null>(null)
  const pushId = ref<string | null>(null)
  const unlocked = ref(false)
  const hasVault = ref(false)

  function refreshFlags() {
    hasVault.value = !!localStorage.getItem('dbsa.vault')
    const raw = localStorage.getItem('dbsa.session')
    if (raw) {
      try {
        const s = JSON.parse(raw)
        serial.value = s.serial
        pushId.value = s.pushId
        unlocked.value = false // secret is memory-only; PIN re-entry required
      } catch {
        unlocked.value = false
      }
    } else {
      unlocked.value = false
      serial.value = null
      secretHex.value = null
      pushId.value = null
    }
  }

  function unlock(data: { serial: string; secretHex: string; pushId: string }) {
    serial.value = data.serial
    secretHex.value = data.secretHex
    pushId.value = data.pushId
    unlocked.value = true
    localStorage.setItem('dbsa.session', JSON.stringify({ serial: data.serial, pushId: data.pushId }))
  }

  function lock() {
    serial.value = null
    secretHex.value = null
    pushId.value = null
    unlocked.value = false
    localStorage.removeItem('dbsa.session')
  }

  function setPushId(id: string) {
    pushId.value = id
    const raw = localStorage.getItem('dbsa.session')
    if (raw) {
      const s = JSON.parse(raw)
      localStorage.setItem('dbsa.session', JSON.stringify({ ...s, pushId: id }))
    }
  }

  return { serial, secretHex, pushId, unlocked, hasVault, refreshFlags, unlock, lock, setPushId }
})
