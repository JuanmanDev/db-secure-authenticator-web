export interface CrontoPattern {
  grid: number[][]
  number: string
}

export interface PendingTransaction {
  id: string
  details: { type: string; counterparty: string; iban: string; amount: number; currency: string; purpose?: string }
  createdAt: number
  expiresAt: number
}

export interface PendingChallenge {
  id: string
  message: string
  createdAt: number
  expiresAt: number
}
