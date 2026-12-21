import { type } from 'arktype'

export const gridRecord = type('object').narrow(
  (value): value is Record<string, unknown> => typeof value === 'object' && !Array.isArray(value),
)
