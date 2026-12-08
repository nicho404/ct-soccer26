// Carta giocatore: overall segnato a mano nella scheda (campo `overall`) e
// rarità che ne deriva. Soglie delle carte di squadra: 65 argento, 75 oro,
// 85 prismatica; sotto il 65 bronzo.
export const RARITA = [
  { value: 'prisma', label: 'Prismatica', min: 85 },
  { value: 'oro', label: 'Oro', min: 75 },
  { value: 'argento', label: 'Argento', min: 65 },
  { value: 'bronzo', label: 'Bronzo', min: 0 },
]

// null se il campo è vuoto o non è un numero.
export function overallCarta(player) {
  const v = player?.overall
  if (v === '' || v == null) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

export function raritaDi(overall) {
  if (overall == null) return null
  return RARITA.find((r) => overall >= r.min)
}

// Ultima rilevazione dei test atletici (player.testAtletici, la più recente
// per data). Ogni voce ha i tempi grezzi (sprint e navetta in secondi, giri
// della corsa di 6 minuti) e i punteggi VEL/AGI/RES già calcolati, così una
// rilevazione con un protocollo diverso tiene i suoi numeri.
export function ultimoTest(player) {
  const lista = Array.isArray(player?.testAtletici) ? player.testAtletici : []
  if (lista.length === 0) return null
  return [...lista].sort((a, b) => String(b.data ?? '').localeCompare(String(a.data ?? '')))[0]
}

const virgola = (n, dec) => (Number.isFinite(n) ? n.toFixed(dec).replace('.', ',') : '–')
const giri = (g) => (Number.isFinite(g) ? String(Math.round(g * 100) / 100).replace('.', ',') : '–')

// Le tre statistiche della carta con il dato grezzo sotto.
export function statTest(t) {
  if (!t) return []
  return [
    { sigla: 'VEL', nome: 'Velocità', valore: t.vel, grezzo: `${virgola(t.sprint, 2)} s`, prova: 'Sprint' },
    { sigla: 'AGI', nome: 'Agilità', valore: t.agi, grezzo: `${virgola(t.navetta, 2)} s`, prova: 'Navetta' },
    { sigla: 'RES', nome: 'Resistenza', valore: t.res, grezzo: `${giri(t.giri)} giri`, prova: '6 minuti' },
  ]
}
