import { expect, test } from 'vitest'
import { formatDate } from './format'

test('formatDate acepta fecha sola y fecha con hora', () => {
  expect(formatDate('2026-12-10')).toContain('10')
  expect(formatDate('2026-12-10T12:00:00Z')).not.toContain('Invalid')
})
