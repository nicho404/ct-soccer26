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

describe('test atletici', () => {
  it('prende la rilevazione più recente', async () => {
    const { ultimoTest } = await import('./carta')
    const p = { testAtletici: [{ data: '2026-11-20', vel: 80 }, { data: '2026-12-07', vel: 85 }] }
    expect(ultimoTest(p).vel).toBe(85)
    expect(ultimoTest({})).toBeNull()
  })

  it('formatta i dati grezzi', async () => {
    const { statTest } = await import('./carta')
    const s = statTest({ sprint: 3.16, navetta: 7.97, giri: 6.3333, vel: 85, agi: 89, res: 80 })
    expect(s.map((x) => x.grezzo)).toEqual(['3,16 s', '7,97 s', '6,33 giri'])
    expect(statTest(null)).toEqual([])
  })
})
