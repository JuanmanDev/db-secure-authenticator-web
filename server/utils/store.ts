import { randomBytes, createHash } from 'node:crypto'
import { createError } from 'h3'
import { deriveTokenSecret } from './crypto'

const TTL = { transaction: 5 * 60 * 1000, challenge: 3 * 60 * 1000 }
const ACTIVATION_LOCK_MS = 15 * 60 * 1000

export function hashPin(pin: string, salt: string): string {
  return createHash('sha256').update(`${salt}:${pin}`).digest('hex')
}

export interface StoredDevice {
  serial: string
  pushId: string
  tokenSecret: string
  deviceKey: string
  pinSalt: string
  pinHash: string
  deviceModel: string
  osVersion: string
  appVersion: string
  language: string
  createdAt: number
  lastAuthAt: number
}

export interface StoredTransaction {
  id: string
  serial: string
  pushId: string
  details: { type: string; counterparty: string; iban: string; amount: number; currency: string; purpose?: string }
  crontoSalt: string
  createdAt: number
  expiresAt: number
  status: 'pending' | 'approved' | 'rejected' | 'expired'
  decidedAt?: number
  otp?: string
}

export interface StoredChallenge {
  id: string
  serial: string
  pushId: string
  message: string
  challengeCode: string
  createdAt: number
  expiresAt: number
  status: 'pending' | 'answered' | 'rejected' | 'expired'
  answeredAt?: number
}

interface DBFile {
  devices: Record<string, StoredDevice>
  byPushId: Record<string, string>
  transactions: StoredTransaction[]
  challenges: StoredChallenge[]
  codes: string[]
  seeded: boolean
  activationLockUntil: number
  masterSeed: string
}

const state: DBFile = {
  devices: {},
  byPushId: {},
  transactions: [],
  challenges: [],
  codes: [],
  seeded: false,
  activationLockUntil: 0,
  masterSeed: ''
}
let loaded = false

async function ensureLoaded() {
  if (loaded) return
  const raw = await useStorage('data').getItem<Partial<DBFile>>('db.json')
  if (raw) Object.assign(state, raw)
  let dirty = false
  if (!state.masterSeed) {
    state.masterSeed = process.env.AUTH_MASTER_SEED || randomBytes(32).toString('hex')
    dirty = true
  }
  if (!state.seeded) {
    const env = (process.env.AUTH_ACTIVATION_CODES || '60829329')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    state.codes = env
    state.seeded = true
    dirty = true
  }
  if (dirty) await save()
  loaded = true
}

async function save() {
  await useStorage('data').setItem('db.json', state)
}

export function now(): number {
  return Date.now()
}

export function newSerial(): string {
  const h = randomBytes(5).toString('hex').toUpperCase()
  return `SA-${h.slice(0, 4)}-${h.slice(4, 8)}-${h.slice(8)}`
}

export function newSequence(): string {
  return String(randomBytes(4).readUInt32BE(0) % 1000000).padStart(6, '0')
}

export function newCrontoSalt(): string {
  return randomBytes(16).toString('hex')
}

export async function getMasterSeed(): Promise<string> {
  await ensureLoaded()
  return state.masterSeed
}

export async function createInvitation() {
  await ensureLoaded()
  return { serial: newSerial(), sequenceNumber: newSequence(), code: state.codes[0] ?? null }
}

export async function activationWaitMs(): Promise<number> {
  await ensureLoaded()
  return Math.max(0, state.activationLockUntil - now())
}

export async function registerActivation(input: {
  code: string
  serial: string
  sequenceNumber: string
  pushId: string
  pin: string
  deviceModel: string
  osVersion: string
  appVersion: string
  language: string
}) {
  await ensureLoaded()
  const waitMs = state.activationLockUntil - now()
  if (waitMs > 0) {
    throw createError({
      statusCode: 429,
      statusMessage: `Too many attempts — next registration allowed in ${Math.ceil(waitMs / 60000)} minutes`
    })
  }
  if (!state.codes.includes(input.code)) {
    state.activationLockUntil = now() + ACTIVATION_LOCK_MS
    await save()
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid activation code. For your security, one attempt is allowed every 15 minutes.'
    })
  }
  state.codes = state.codes.filter((c) => c !== input.code)
  const oldSerial = state.byPushId[input.pushId]
  if (oldSerial) {
    delete state.devices[oldSerial]
    delete state.byPushId[input.pushId]
  }
  const serial = input.serial
  const pinSalt = randomBytes(8).toString('hex')
  const device: StoredDevice = {
    serial,
    pushId: input.pushId,
    tokenSecret: deriveTokenSecret(state.masterSeed, serial).toString('hex'),
    deviceKey: randomBytes(16).toString('hex'),
    pinSalt,
    pinHash: hashPin(input.pin, pinSalt),
    deviceModel: input.deviceModel,
    osVersion: input.osVersion,
    appVersion: input.appVersion,
    language: input.language,
    createdAt: now(),
    lastAuthAt: now()
  }
  state.devices[serial] = device
  state.byPushId[input.pushId] = serial
  await save()
  return { device, secretHex: device.tokenSecret }
}

export async function getDeviceBySerial(serial: string) {
  await ensureLoaded()
  return state.devices[serial]
}

export async function getDeviceByPushId(pushId: string) {
  await ensureLoaded()
  const s = state.byPushId[pushId]
  return s ? state.devices[s] : undefined
}

export async function updatePushId(currentPushId: string, newPushId: string) {
  await ensureLoaded()
  const serial = state.byPushId[currentPushId]
  if (!serial) return false
  delete state.byPushId[currentPushId]
  state.byPushId[newPushId] = serial
  state.devices[serial].pushId = newPushId
  await save()
  return true
}

export async function createTransaction(device: StoredDevice, details: StoredTransaction['details']) {
  await ensureLoaded()
  const tx: StoredTransaction = {
    id: randomBytes(8).toString('hex'),
    serial: device.serial,
    pushId: device.pushId,
    details,
    crontoSalt: newCrontoSalt(),
    createdAt: now(),
    expiresAt: now() + TTL.transaction,
    status: 'pending'
  }
  state.transactions.push(tx)
  await save()
  return tx
}

export async function pendingForPushId(pushId: string) {
  await ensureLoaded()
  return state.transactions.filter((t) => t.pushId === pushId && t.status === 'pending' && now() < t.expiresAt)
}

export async function pendingChallengesForPushId(pushId: string) {
  await ensureLoaded()
  return state.challenges.filter((c) => c.pushId === pushId && c.status === 'pending' && now() < c.expiresAt)
}

export async function getTransaction(id: string) {
  await ensureLoaded()
  return state.transactions.find((t) => t.id === id)
}

export async function createChallenge(device: StoredDevice, message: string) {
  await ensureLoaded()
  const c: StoredChallenge = {
    id: randomBytes(8).toString('hex'),
    serial: device.serial,
    pushId: device.pushId,
    message,
    challengeCode: String(randomBytes(4).readUInt32BE(0) % 1000000).padStart(6, '0'),
    createdAt: now(),
    expiresAt: now() + TTL.challenge,
    status: 'pending'
  }
  state.challenges.push(c)
  await save()
  return c
}

export async function getChallenge(id: string) {
  await ensureLoaded()
  return state.challenges.find((c) => c.id === id)
}

export async function persist() {
  await save()
}

type Listener = (evt: { pushId: string; kind: 'transaction' | 'challenge'; id: string }) => void
const listeners = new Set<Listener>()

export function onPush(listener: Listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function emitPush(pushId: string, kind: 'transaction' | 'challenge', id: string) {
  for (const l of listeners) {
    try {
      l({ pushId, kind, id })
    } catch {
      /* listener errors ignored */
    }
  }
}

export const transactionTtl = TTL.transaction
