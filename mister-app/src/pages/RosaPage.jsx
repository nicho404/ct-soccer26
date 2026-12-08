import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import {
  ruoloLabel, ruoloOrdine, famigliaRuolo, tesseramentoInfo, statoAttivitaInfo, isAttivo, FAMIGLIE,
} from '../db/constants'
import { calcolaRischio, impegno } from '../lib/umore'
import PercentualePresenze from '../components/PercentualePresenze'
import { FASCE, fasciaDi } from '../lib/fascia'
import { nomeBreve } from '../lib/nomi'
import { overallCarta, raritaDi } from '../lib/carta'
import EmptyState from '../components/EmptyState'
import Avatar from '../components/Avatar'
import { IconBandage, IconGlove, IconStar, IconUsers } from '../components/icons'
import { badgeTono, PallinoRischio, TONO_STATO_ATTIVITA, TONO_TESSERAMENTO } from '../components/simboli'

// Segnali da mostrare sotto il nome solo quando c'è qualcosa da sapere:
// un giocatore "in regola" ha una riga sola.
function avvisiDi(player) {
  const avvisi = []
  const stato = statoAttivitaInfo(player.statoAttivita)
  if (player.statoAttivita !== 'sicuro') avvisi.push({ testo: stato.label, tono: TONO_STATO_ATTIVITA[stato.value] })
  if (player.acciaccato) avvisi.push({ testo: 'Acciaccato', tono: 'danger', Icona: IconBandage })
  const tess = tesseramentoInfo(player.tesseramento)
  if (tess.value !== 'ok') avvisi.push({ testo: tess.label, tono: TONO_TESSERAMENTO[tess.value] })
  return avvisi
}

// Una riga per giocatore: pallino del rischio scontento (solo se c'è), foto
// con numero, nome (soprannome in evidenza), fascia e ruolo, percentuale
// presenze. Tutto il resto è nella scheda.
function RigaGiocatore({ player, rischio, imp, fascia }) {
  const avvisi = avvisiDi(player)
  const nomeCompleto = player.nome
  const titolo = player.soprannome || nomeBreve(player)
  const f = FASCE[fascia]
  const ovr = overallCarta(player)
  const rarita = raritaDi(ovr)
  return (
    <NavLink
      to={`/rosa/${player.id}`}
      className={`card tappable rosa-riga ${rarita ? `carta-${rarita.value}` : ''}`}
    >
      <span className="rosa-avatar">
        <Avatar src={player.foto} size={38} />
        <span className="rosa-rischio"><PallinoRischio rischio={rischio} /></span>
        {player.numero !== '' && player.numero != null && (
          <span className="rosa-numero">{player.numero}</span>
        )}
      </span>
      <span className="rosa-nome">
        <span className="rosa-nome-riga">
          <strong>{titolo}</strong>
          {player.titolare && <span className="star-on" title="Titolare"> <IconStar size={13} fill="currentColor" /></span>}
          {f && <span className={`rosa-fascia ${f.className}`} title={f.label}>{f.sigla}</span>}
          {player.porta === 'si' && famigliaRuolo(player.ruoloNaturale) !== 'por' && (
            <span className="rosa-porta" title="Copre la porta"><IconGlove size={14} aria-label="Copre la porta" /></span>
          )}
        </span>
        {player.soprannome && <span className="rosa-nome-completo">{nomeCompleto}</span>}
        {avvisi.length > 0 && (
          <span className="rosa-avvisi">
            {avvisi.map((a) => (
              <span key={a.testo} className={`badge ${badgeTono(a.tono)}`}>{a.Icona && <a.Icona size={11} />}{a.testo}</span>
            ))}
          </span>
        )}
      </span>
      <span
        className={`badge badge-role-${famigliaRuolo(player.ruoloNaturale) || 'none'}`}
        title={ruoloLabel(player.ruoloNaturale)}
      >
        {player.ruoloNaturale || '—'}
      </span>
      <span className="rosa-carta">
        {ovr != null && (
          <span className="rosa-ovr" title={`Overall ${ovr} · carta ${rarita.label.toLowerCase()}`}>{ovr}</span>
        )}
        <span className="rosa-presenze">
          <PercentualePresenze quota={imp?.quota} />
        </span>
      </span>
    </NavLink>
  )
}

const ordina = (a, b) =>
  ruoloOrdine(a.ruoloNaturale) - ruoloOrdine(b.ruoloNaturale) ||
  (a.numero || 999) - (b.numero || 999) ||
  a.nome.localeCompare(b.nome)

export default function RosaPage() {
  const navigate = useNavigate()
  const [filtro, setFiltro] = useState('attivi')
  const players = useLiveQuery(() => db.players.toArray(), [])
  const trainings = useLiveQuery(() => db.trainings.toArray(), [])
  const matches = useLiveQuery(() => db.matches.toArray(), [])
  const capitano = useLiveQuery(() => db.meta.get('capitano').then((c) => c ?? null), [])
  const vice = useLiveQuery(() => db.meta.get('vice').then((c) => c ?? null), [])

  if (!players || !trainings || !matches || capitano === undefined || vice === undefined) return null
  const fasce = { capitanoId: capitano?.value ?? null, viceId: vice?.value ?? null }
  const dati = { trainings, matches }

  const attivi = players.filter(isAttivo).sort(ordina)
  const inattivi = players.filter((p) => !isAttivo(p)).sort(ordina)
  const titolari = attivi.filter((p) => p.titolare)
  const visibili =
    filtro === 'attivi' ? attivi : filtro === 'titolari' ? titolari : [...attivi, ...inattivi]

  const info = new Map(players.map((p) => [p.id, { rischio: calcolaRischio(dati, p.id), imp: impegno(dati, p.id) }]))

  // Riepilogo: "chi ho a disposizione?" — i tre numeri che rispondono.
  const disponibili = attivi.filter((p) => p.statoAttivita !== 'infortunato' && !p.acciaccato)
  const inPorta = attivi.filter((p) => p.porta === 'si')
  const aRischio = attivi.filter((p) => info.get(p.id).rischio?.livello === 'alto')

  // Raggruppati per reparto, nell'ordine del campo (POR → ATT)
  const reparti = FAMIGLIE
    .map((f) => ({ ...f, giocatori: visibili.filter((p) => famigliaRuolo(p.ruoloNaturale) === f.value) }))
    .concat([{ value: 'none', label: 'Senza ruolo', giocatori: visibili.filter((p) => !famigliaRuolo(p.ruoloNaturale)) }])
    .filter((r) => r.giocatori.length > 0)

  return (
    <div className="page">
      <div className="page-header">
        <h1>Rosa</h1>
        <span className="muted small">
          {attivi.length} attivi{inattivi.length > 0 ? ` · ${players.length} totali` : ''}
        </span>
      </div>

      {players.length === 0 ? (
        <EmptyState
          icon={<IconUsers />}
          title="La rosa è vuota"
          text="Inizia aggiungendo i tuoi giocatori: nome, ruolo e stato di tesseramento."
          action={
            <button className="btn btn-primary" onClick={() => navigate('/rosa/nuovo')}>
              + Aggiungi il primo giocatore
            </button>
          }
        />
      ) : (
        <>
          <div className="stat-grid compatto">
            <div className="stat-tile">
              <div className="value">{disponibili.length}</div>
              <div className="label">Disponibili</div>
            </div>
            <div className={`stat-tile ${inPorta.length === 0 ? 'stat-tile-allarme' : ''}`}>
              <div className="value">{inPorta.length}</div>
              <div className="label">In porta</div>
            </div>
            <div className={`stat-tile ${aRischio.length > 0 ? 'stat-tile-allarme' : ''}`}>
              <div className="value">{aRischio.length}</div>
              <div className="label">A rischio</div>
            </div>
          </div>

          <div className="chip-row" style={{ marginBottom: 6 }}>
            <button
              className={`chip chip-sm ${filtro === 'attivi' ? 'selected' : ''}`}
              onClick={() => setFiltro('attivi')}
            >
              Attivi ({attivi.length})
            </button>
            <button
              className={`chip chip-sm ${filtro === 'titolari' ? 'selected' : ''}`}
              onClick={() => setFiltro('titolari')}
            >
              <span className="icona-testo"><IconStar size={13} fill="currentColor" /> Titolari ({titolari.length})</span>
            </button>
            <button
              className={`chip chip-sm ${filtro === 'tutti' ? 'selected' : ''}`}
              onClick={() => setFiltro('tutti')}
            >
              Tutti ({players.length})
            </button>
          </div>
          {attivi.some((p) => (info.get(p.id).rischio?.livello ?? 'nessuno') !== 'nessuno') && (
            <p className="muted small" style={{ margin: '0 0 4px' }}>
              Pallino giallo: da monitorare, rosso: rischio alto di scontento (minuti rispetto alle presenze).
            </p>
          )}

          {reparti.map((r) => (
            <div key={r.value}>
              <div className="section-title">{r.label} ({r.giocatori.length})</div>
              {r.giocatori.map((p) => (
                <div key={p.id} style={isAttivo(p) ? undefined : { opacity: 0.55 }}>
                  <RigaGiocatore
                    player={p}
                    rischio={info.get(p.id).rischio}
                    imp={info.get(p.id).imp}
                    fascia={fasciaDi(p.id, fasce)}
                  />
                </div>
              ))}
            </div>
          ))}

        </>
      )}

      {players.length > 0 && (
        <button className="fab" aria-label="Aggiungi giocatore" onClick={() => navigate('/rosa/nuovo')}>
          +
        </button>
      )}
    </div>
  )
}
