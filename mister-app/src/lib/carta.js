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
