import { describe, it, expect } from 'vitest'
import { overallCarta, raritaDi } from './carta'

describe('carta giocatore', () => {
  it('legge l\'overall segnato, null se vuoto', () => {
    expect(overallCarta({ overall: 83 })).toBe(83)
    expect(overallCarta({ overall: '72' })).toBe(72)
    expect(overallCarta({ overall: '' })).toBeNull()
    expect(overallCarta({})).toBeNull()
    expect(overallCarta({ overall: 'abc' })).toBeNull()
  })

  it('assegna la rarità sulle soglie 65/75/85', () => {
    expect(raritaDi(62).value).toBe('bronzo')
    expect(raritaDi(65).value).toBe('argento')
    expect(raritaDi(74).value).toBe('argento')
    expect(raritaDi(75).value).toBe('oro')
    expect(raritaDi(85).value).toBe('prisma')
    expect(raritaDi(null)).toBeNull()
  })
})
