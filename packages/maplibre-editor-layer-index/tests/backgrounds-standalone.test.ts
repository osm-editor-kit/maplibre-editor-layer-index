import { expect, it, vi } from 'vitest'

vi.mock('../src/core/data', () => {
  throw new Error('/backgrounds must not load the ELI data')
})

it('loads /backgrounds without the ELI data', async () => {
  const { resolveBackground } = await import('../src/backgrounds/index')
  expect(resolveBackground('Berlin-2024')).toEqual({ kind: 'eli', id: 'Berlin-2024' })
})
