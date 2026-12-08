import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import {
  ruoloLabel, famigliaRuolo, tesseramentoInfo, statoAttivitaInfo,
  portaInfo, isAttivo,
  PIEDI, STATI_ATTIVITA, CALCI_FISSI, CRITERI_OSSERVAZIONE, TIPI_INTESA,
  GESTIONE_ERRORE, CARATTERE, incaricoInfo,
} from '../db/constants'
import { famigliaRuoloTattico } from '../tactics/constants'
import { presenzaPct, minutiTotali, minutiPerCompetizione, statPorta } from '../lib/stats'
import { aggregaGiocatori, incarichiGiocatore } from '../lib/storico'
import { calcolaRischio, impegno } from '../lib/umore'
import PercentualePresenze from '../components/PercentualePresenze'
import Fascia from '../components/Fascia'
import { fasciaDi } from '../lib/fascia'
import { formatDataPartita } from '../lib/partite'
import { DOMANDE_PER_SLOT } from '../lib/domandeRuolo'
import Avatar from '../components/Avatar'
import Modal from '../components/Modal'
import { nomeBreve } from '../lib/nomi'
import { overallCarta, raritaDi, ultimoTest, statTest } from '../lib/carta'
import { Simbolo, Cartellino, badgeTono, coloreIntesa, TONO_RISCHIO, TONO_STATO_ATTIVITA, TONO_TESSERAMENTO } from '../components/simboli'
import { IconAlert, IconBandage, IconCheck, IconChevronLeft, IconClock, IconClose, IconGlove, IconStar } from '../components/icons'

// Etichetta di ogni domanda di ruolo per id, per mostrare le risposte sì/no
// nella card di un'osservazione senza dover risalire allo slot di quella
// specifica gara (informazione che qui non serve, solo il testo della domanda).
const LABEL_DOMANDA = Object.fromEntries(
  Object.values(DOMANDE_PER_SLOT).flat().map((d) => [d.id, d.testo])
)

function InfoRow({ label, children }) {
  return (
    <div className="row" style={{ padding: '6px 0', alignItems: 'flex-start' }}>
      <span className="muted small" style={{ minWidth: 130 }}>{label}</span>
      <span>{children}</span>
    </div>
  )
}

// Una riga per la lista compatta delle note: la nota generale, altrimenti i
// criteri votati.
function testoBreve(o) {
  if (o.notaGenerale) return o.notaGenerale
  const voti = CRITERI_OSSERVAZIONE.filter((c) => o.voti?.[c.key]).map((c) => `${c.label} ${o.voti[c.key]}`)
  return voti.length ? voti.join(' · ') : 'Osservazione senza testo'
}

export default function PlayerDetailPage() {
  const navigate = useNavigate()
  const { id } = useParams()
  const playerId = Number(id)

  const [rivedi, setRivedi] = useState(false)
  const [noteAperte, setNoteAperte] = useState(false)
  const player = useLiveQuery(() => db.players.get(playerId), [playerId])
  const observations = useLiveQuery(
    () => db.observations.where('playerId').equals(playerId).reverse().sortBy('data'),
    [playerId]
  )
  const trainings = useLiveQuery(() => db.trainings.toArray(), [])
  const matches = useLiveQuery(() => db.matches.toArray(), [])
  const competitions = useLiveQuery(() => db.competitions.toArray(), [])
  const intese = useLiveQuery(
    () => db.intese.filter((i) => i.playerIds?.includes(playerId)).toArray(),
    [playerId]
  )
  const allPlayers = useLiveQuery(() => db.players.toArray(), [])
  const opponents = useLiveQuery(() => db.opponents.toArray(), [])
  const capitano = useLiveQuery(() => db.meta.get('capitano').then((c) => c ?? null), [])
  const vice = useLiveQuery(() => db.meta.get('vice').then((c) => c ?? null), [])

  if (
    player === undefined || !observations || !trainings || !matches ||
    !competitions || !intese || !allPlayers || !opponents || capitano === undefined || vice === undefined
  ) return null

  if (!player) {
    return (
      <div className="page">
        <p className="muted">Giocatore non trovato.</p>
        <button className="btn" onClick={() => navigate('/rosa')}>Torna alla rosa</button>
      </div>
    )
  }

  const tess = tesseramentoInfo(player.tesseramento)
  const stato = statoAttivitaInfo(player.statoAttivita)
  const pct = presenzaPct(trainings, playerId)
  const minuti = minutiTotali(matches, playerId)
  const perComp = minutiPerCompetizione(matches, playerId)
  const porta = statPorta(matches, playerId)
  const stagione = aggregaGiocatori(matches).find((r) => r.playerId === playerId)
  const incarichiPartite = incarichiGiocatore(matches, playerId)
  const rischio = calcolaRischio({ trainings, matches }, playerId)
  const presenze = impegno({ trainings, matches }, playerId)
  const minutaggio = rischio?.fattori.find((f) => f.nome === 'Minutaggio')
  const nomeDi = (pid) => {
    const p = allPlayers.find((x) => x.id === pid)
    return nomeBreve(p)
  }
  const compNome = (cid) =>
    competitions.find((c) => c.id === cid)?.nome ?? 'Senza competizione'

  // Overall stile FC26: media dei voti scala (1-5) delle ultime 3 osservazioni,
  // scala 20-100. Le risposte sì/no di ruolo (0/1) restano fuori: mischiate
  // ai voti 1-5 nella stessa media la falserebbero verso il basso.
  const scalaKeys = new Set(CRITERI_OSSERVAZIONE.map((c) => c.key))
  const votiRecenti = observations.slice(0, 3)
    .flatMap((o) => Object.entries(o.voti ?? {}).filter(([k]) => scalaKeys.has(k)).map(([, v]) => v))
  // L'overall della carta giocatore, se segnato a mano nella scheda, ha la
  // precedenza sul calcolo dalle osservazioni.
  const ovrCarta = overallCarta(player)
  const rarita = raritaDi(ovrCarta)
  const test = ultimoTest(player)
  const carta = player.carta ?? {}
  // Scheda estesa di un'osservazione, usata nella finestra con tutte le note.
  const schedaOsservazione = (o) => (
        <div className="card" key={o.id}>
          <div className="row">
            <strong className="small">{o.data}</strong>
            <span className="badge">{o.contesto}</span>
          </div>
          <div className="row" style={{ flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
            {CRITERI_OSSERVAZIONE.filter((c) => o.voti?.[c.key]).map((c) => (
              <span className={`badge vote-cell-${o.voti[c.key]}`} key={c.key}>
                {c.label}: {o.voti[c.key]}
              </span>
            ))}
            {Object.entries(o.voti ?? {}).filter(([k]) => !scalaKeys.has(k)).map(([k, v]) => (
              <span className="badge" key={k}>
                {LABEL_DOMANDA[k] ?? k}: {v === 1 ? 'Sì' : 'No'}
              </span>
            ))}
          </div>
          {CRITERI_OSSERVAZIONE.filter((c) => o.noteCriteri?.[c.key]).map((c) => (
            <p className="small muted" style={{ margin: '6px 0 0' }} key={c.key}>
              <strong>{c.label}:</strong> {o.noteCriteri[c.key]}
            </p>
          ))}
          {Object.entries(o.noteCriteri ?? {}).filter(([k]) => !scalaKeys.has(k)).map(([k, testo]) => (
            <p className="small muted" style={{ margin: '6px 0 0' }} key={k}>
              <strong>{LABEL_DOMANDA[k] ?? k}:</strong> {testo}
            </p>
          ))}
          {o.ruolo && (
            <p className="small" style={{ margin: '8px 0 0', color: o.ruolo.ok ? 'var(--ok)' : 'var(--danger)' }}>
              {o.ruolo.ok ? <IconCheck size={13} /> : <IconClose size={13} />} Ruolo da {o.ruolo.nome}
              {o.ruolo.motivo && <span className="muted">: {o.ruolo.motivo}</span>}
            </p>
          )}
          {o.notaGenerale && <p className="small" style={{ margin: '8px 0 0' }}>{o.notaGenerale}</p>}
        </div>
  )
  const overall = ovrCarta ?? (votiRecenti.length
    ? Math.round((votiRecenti.reduce((a, b) => a + b, 0) / votiRecenti.length) * 20)
    : null)

  const haVoti = observations.some((o) => Object.keys(o.voti ?? {}).some((k) => scalaKeys.has(k)))
  const datiFissi = [
    PIEDI.find((pd) => pd.value === player.piede)?.label && `Piede ${PIEDI.find((pd) => pd.value === player.piede).label.toLowerCase()}`,
    player.altezza ? `${player.altezza} cm` : null,
    player.calciFissi?.length
      ? `Calci fissi: ${player.calciFissi.map((k) => CALCI_FISSI.find((c) => c.key === k)?.label ?? k).join(', ')}`
      : null,
  ].filter(Boolean)
  const tratti = [
    CARATTERE.find((c) => c.value === player.carattere)?.label,
    player.gestioneErrore &&
      `errore: gestione ${GESTIONE_ERRORE.find((g) => g.value === player.gestioneErrore)?.label.toLowerCase()}`,
    player.chiamaMarcature && 'chiama le marcature',
    ...(player.noteFisiche ?? []),
  ].filter(Boolean)

  const setStato = async (value) => {
    await db.players.update(playerId, { statoAttivita: value })
  }

  const remove = async () => {
    const ok = window.confirm(
      `Eliminare ${player.nome} e tutte le sue osservazioni? L'operazione non si può annullare.`
    )
    if (!ok) return
    const obsIds = await db.observations.where('playerId').equals(playerId).primaryKeys()
    await db.observations.bulkDelete(obsIds)
    await db.players.delete(playerId)
    navigate('/rosa', { replace: true })
  }

  return (
    <div className="page">
      <div className="page-header">
        <button className="back-btn" aria-label="Indietro" onClick={() => navigate('/rosa')}><IconChevronLeft size={22} /></button>
        <h1>
          {player.nome}
          {player.soprannome ? <span className="muted"> “{player.soprannome}”</span> : null}
        </h1>
        <button className="btn btn-sm" onClick={() => navigate(`/rosa/${playerId}/modifica`)}>
          Modifica
        </button>
      </div>

      {/* Card stile FC26: foto, badge stato, overall dai voti reali; sotto gli
          stati, presenze, minutaggio e rischio scontento con la sua causa; in
          fondo al riquadro il dettaglio dei due numeri. */}
      <div className={`player-card ${rarita ? `carta-${rarita.value}` : ''}`}>
        <div className="player-card-photo">
          <Avatar src={player.foto} size={76} />
          {player.numero !== '' && player.numero != null && (
            <span className="shirt-number player-card-num">{player.numero}</span>
          )}
        </div>
        <div className="player-card-centro">
        <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
          <Fascia tipo={fasciaDi(playerId, { capitanoId: capitano?.value ?? null, viceId: vice?.value ?? null })} />
          <button
            className={`star-toggle ${player.titolare ? 'on' : ''}`}
            onClick={() => db.players.update(playerId, { titolare: !player.titolare })}
          >
            <IconStar size={14} fill={player.titolare ? 'currentColor' : 'none'} /> Titolare
          </button>
          {player.statoAttivita !== 'sicuro' && (
            <span className={`badge ${badgeTono(TONO_STATO_ATTIVITA[stato.value])}`}>{stato.label}</span>
          )}
          {player.acciaccato && <span className="badge badge-danger"><IconBandage size={13} /> Acciaccato</span>}
          <span className={`badge ${badgeTono(TONO_TESSERAMENTO[tess.value])}`}>{tess.label}</span>
          {player.porta !== 'no' && (
            <span className="badge badge-warn"><IconGlove size={13} /> {portaInfo(player.porta).label}</span>
          )}
        </div>
        {(rischio || presenze?.quota != null) && (
          <div className="row player-card-stato">
            {presenze?.quota != null && (
              <span className="badge"><PercentualePresenze quota={presenze.quota} etichetta /></span>
            )}
            {minutaggio && <span className="badge"><IconClock size={13} /> {minutaggio.valore} minuti</span>}
          </div>
        )}
        </div>
        <div className="player-card-overall">
          <div className="ovr">{overall ?? '—'}</div>
          <div className="ovr-label">{rarita ? rarita.label.toUpperCase() : 'OVR'}</div>
          <span className={`badge badge-role-${famigliaRuolo(player.ruoloNaturale) || 'none'}`}>
            {player.ruoloNaturale || '—'}
          </span>
        </div>
        {/* Rischio scontento solo quando c'è qualcosa da sapere; il dettaglio
            dei numeri resta nel tooltip dei badge sopra. */}
        {rischio && rischio.livello !== 'nessuno' && (
          <div className="player-card-rischio">
            <span className={`badge ${badgeTono(TONO_RISCHIO[rischio.livello])}`}>
              Rischio scontento: {rischio.label.toLowerCase()}
            </span>
            <span className="small">{rischio.causa}</span>
            {rischio.nota && <span className="small muted">{rischio.nota}</span>}
          </div>
        )}
      </div>

      {/* Carta FC: statistiche dei test, parole chiave, stili di gioco e
          tecnica speciale, in vista subito sotto la card. */}
      {(test || carta.parole || carta.tecnica || player.stiliGioco?.length > 0) && (
        <div className={`card scheda-fc ${rarita ? `carta-${rarita.value}` : ''}`}>
          {test && (
            <>
              <div className="fc-stat-grid">
                {statTest(test).map((st) => (
                  <div className="fc-stat" key={st.sigla} title={`${st.nome} · ${st.prova}`}>
                    <span className="fc-stat-valore">{st.valore ?? '–'}</span>
                    <span className="fc-stat-sigla">{st.sigla}</span>
                    <span className="fc-stat-grezzo">{st.grezzo}</span>
                  </div>
                ))}
              </div>
              <div className="muted small fc-test-data">
                {test.data ? `Test del ${formatDataPartita(test.data)}` : 'Test'}{test.protocollo ? ` · ${test.protocollo}` : ''}
              </div>
            </>
          )}
          {carta.parole && <div className="fc-parole">{carta.parole}</div>}
          {player.stiliGioco?.length > 0 && (
            <div className="chip-row fc-stili">
              {player.stiliGioco.map((st) => (
                <span key={st} className="badge badge-accent">{st}</span>
              ))}
            </div>
          )}
          {carta.tecnica && (
            <div className="fc-tecnica">
              <div className="row" style={{ gap: 8 }}>
                <strong>{carta.tecnica}</strong>
                {carta.elemento && <span className="badge">{carta.elemento}</span>}
              </div>
              {carta.storia && <p className="small muted" style={{ margin: '4px 0 0' }}>{carta.storia}</p>}
            </div>
          )}
        </div>
      )}

      {/* Profilo: le informazioni fisse in poche righe */}
      <div className="card profilo">
        <div className="chip-row profilo-ruoli">
          <span className={`badge badge-role-${famigliaRuolo(player.ruoloNaturale) || 'none'}`} title={ruoloLabel(player.ruoloNaturale)}>
            {player.ruoloNaturale || '—'}
          </span>
          {player.ruoloNaturale && <span className="small">{ruoloLabel(player.ruoloNaturale)}</span>}
          {player.ruoliAdattati?.length > 0 && (
            <>
              <span className="muted small">copre</span>
              {player.ruoliAdattati.map((r) => (
                <span key={r} className={`badge badge-role-${famigliaRuolo(r) || 'none'}`} title={ruoloLabel(r)}>{r}</span>
              ))}
            </>
          )}
        </div>
        {(player.ruoliTattici?.length > 0 || player.ruoliTatticiDaRivedere) && (
          <div className="chip-row profilo-ruoli">
            {player.ruoliTattici?.map((r) => (
              <span key={r} className={`badge badge-role-${famigliaRuoloTattico(r) || 'none'}`}>{r}</span>
            ))}
            {player.ruoliTatticiDaRivedere && (
              <button
                type="button"
                className="badge badge-warn tappable"
                style={{ border: 0, font: 'inherit', cursor: 'pointer' }}
                onClick={() => setRivedi(true)}
              >
                <IconAlert size={13} /> da rivedere
              </button>
            )}
          </div>
        )}
        {datiFissi.length > 0 && <div className="small profilo-riga">{datiFissi.join(' · ')}</div>}
        {tratti.length > 0 && <div className="small muted profilo-riga">{tratti.join(' · ')}</div>}
        {(player.condizione || player.note) && (
          <button type="button" className="profilo-note" onClick={() => setNoteAperte(true)}>
            {player.condizione && <span className="nota-compatta"><strong>Condizione</strong> {player.condizione}</span>}
            {player.note && <span className="nota-compatta"><strong>Note</strong> {player.note}</span>}
          </button>
        )}
      </div>

      {/* Stagione: i numeri in riquadri, il dettaglio per competizione a richiesta */}
      <div className="section-title">Stagione</div>
      <div className="stat-grid compatto stagione-griglia">
        <div className="stat-tile">
          <div className="value">{stagione ? stagione.presenze : 0}</div>
          <div className="label">Partite{stagione?.titolarita ? ` · ${stagione.titolarita} tit.` : ''}</div>
        </div>
        <div className="stat-tile">
          <div className="value">{minuti > 0 ? `${minuti}′` : '–'}</div>
          <div className="label">Minuti</div>
        </div>
        <div className="stat-tile">
          <div className="value">{stagione ? `${stagione.gol}+${stagione.assist}` : '0+0'}</div>
          <div className="label">Gol + assist</div>
        </div>
        <div className="stat-tile">
          <div className="value">{pct === null ? '–' : `${pct}%`}</div>
          <div className="label">Allenamenti</div>
        </div>
        {porta.partite > 0 && (
          <div className="stat-tile">
            <div className="value">{porta.partite}</div>
            <div className="label">In porta · {porta.minuti}′</div>
          </div>
        )}
        {stagione && (stagione.gialli > 0 || stagione.rossi > 0) && (
          <div className="stat-tile">
            <div className="value icona-testo" style={{ gap: 8, justifyContent: 'center' }}>
              {stagione.gialli > 0 && <span className="icona-testo">{stagione.gialli} <Cartellino colore="giallo" /></span>}
              {stagione.rossi > 0 && <span className="icona-testo">{stagione.rossi} <Cartellino colore="rosso" /></span>}
            </div>
            <div className="label">Cartellini</div>
          </div>
        )}
      </div>
      {perComp.length > 1 && (
        <details className="sezione-chiusa">
          <summary>Minuti per competizione</summary>
          <div className="card">
            {perComp.map(({ competitionId, minuti: min }) => (
              <InfoRow key={competitionId ?? 'none'} label={compNome(competitionId)}>{min}′</InfoRow>
            ))}
          </div>
        </details>
      )}

      <div className="section-title">Note e osservazioni ({observations.length})</div>
      {haVoti && (
        <div className="card">
          <p className="muted small" style={{ marginTop: 0 }}>
            Media delle ultime 3 osservazioni per criterio; la freccia confronta l'ultimo voto col precedente.
          </p>
          {CRITERI_OSSERVAZIONE.map((c) => {
            const serie = observations.filter((o) => o.voti?.[c.key]).map((o) => o.voti[c.key])
            if (serie.length === 0) return null
            const recenti = serie.slice(0, 3)
            const media = recenti.reduce((a, b) => a + b, 0) / recenti.length
            const trend = serie.length >= 2 ? Math.sign(serie[0] - serie[1]) : null
            return (
              <div className="crit-media-row" key={c.key}>
                <span className="crit-media-label">{c.label}</span>
                <span className="stat-bar">
                  <span
                    className={`stat-bar-fill vote-fill-${Math.round(media)}`}
                    style={{ width: `${(media / 5) * 100}%` }}
                  />
                </span>
                <span className={`vote-cell-${Math.round(media)}`} style={{ minWidth: 26, textAlign: 'right' }}>
                  {media.toFixed(1)}
                </span>
                <span className={`trend trend-${trend === 1 ? 'up' : trend === -1 ? 'down' : 'flat'}`}>
                  {trend === 1 ? '↑' : trend === -1 ? '↓' : trend === 0 ? '→' : ''}
                </span>
              </div>
            )
          })}
        </div>
      )}
      {observations.length === 0 ? (
        <div className="card muted small">
          Nessuna osservazione: le aggiungi dalla schermata Osservazione.
        </div>
      ) : (
        <button type="button" className="card tappable note-elenco" onClick={() => setNoteAperte(true)}>
          {observations.slice(0, 4).map((o) => (
            <span className="nota-riga" key={o.id}>
              <span className="nota-data">{o.data?.slice(8, 10)}/{o.data?.slice(5, 7)}</span>
              <span className="badge">{o.contesto}</span>
              <span className="nota-testo">{testoBreve(o)}</span>
            </span>
          ))}
          <span className="nota-tutte">
            Vedi tutte le note ({observations.length}) in ordine cronologico
          </span>
        </button>
      )}

      {/* Il resto chiuso: si apre solo quando serve */}
      <details className="sezione-chiusa">
        <summary>Intese ({intese.length})</summary>
        <button
          className="btn btn-sm"
          style={{ marginBottom: 8 }}
          onClick={() => navigate(`/intese/nuova?player=${playerId}`)}
        >
          + Nuova intesa
        </button>
        {intese.map((i) => {
            const tipo = TIPI_INTESA.find((t) => t.value === i.tipo)
            return (
              <div
                className="card tappable"
                key={i.id}
                onClick={() => navigate(`/intese/${i.id}`)}
                style={{ cursor: 'pointer' }}
              >
                <div className="row">
                  <span className="role-dot" style={{ background: coloreIntesa(i.tipo) }} />
                  <strong className="small">
                    {i.playerIds.map(nomeDi).join(' + ')}
                  </strong>
                  <span className="spacer" />
                  <span className="badge badge-accent">{tipo?.label ?? i.tipo}</span>
                </div>
                {i.descrizione && (
                  <p className="small muted" style={{ margin: '8px 0 0' }}>{i.descrizione}</p>
                )}
              </div>
            )
          })}
      </details>

      {incarichiPartite.length > 0 && (
        <details className="sezione-chiusa">
          <summary>Incarichi in partita ({incarichiPartite.length})</summary>
          <div className="card">
            {incarichiPartite.map((r) => {
              const a = incaricoInfo(r.assegnato)
              const s = incaricoInfo(r.svolto)
              const avv = opponents.find((o) => o.id === r.opponentId)?.nome
              return (
                <InfoRow key={r.matchId} label={`${formatDataPartita(r.data)}${avv ? ` · ${avv}` : ''}`}>
                  <span className="icona-testo">
                    {a ? <><Simbolo gruppo="incarico" valore={a.value} size={14} /> {a.label}</> : 'Nessuno'}
                    {' → '}
                    {s ? <><Simbolo gruppo="incarico" valore={s.value} size={14} /> {s.label}</> : 'svolto da segnare'}
                    {a && s && a.value === s.value && <IconCheck size={14} aria-label="Come assegnato" />}
                  </span>
                </InfoRow>
              )
            })}
          </div>
        </details>
      )}

      <details className="sezione-chiusa">
        <summary>Gestione: stato attività ed eliminazione</summary>
        <div className="chip-row" style={{ marginBottom: 10 }}>
          {STATI_ATTIVITA.map((st) => (
            <button
              key={st.value}
              className={`chip chip-sm ${player.statoAttivita === st.value ? 'selected' : ''}`}
              onClick={() => setStato(st.value)}
            >
              {st.label}
            </button>
          ))}
        </div>
        {!isAttivo(player) && (
          <p className="muted small" style={{ marginTop: 0 }}>
            Inattivo: resta nell'archivio ma sparisce dalla rosa attiva.
          </p>
        )}
        <button className="btn btn-danger btn-block" onClick={remove}>
          Elimina giocatore
        </button>
      </details>

      {noteAperte && (
        <Modal titolo={`Note · ${nomeBreve(player)}`} onClose={() => setNoteAperte(false)}>
          <div className="note-modale">
            {player.condizione && (
              <div className="card">
                <strong className="small">Condizione fisica</strong>
                <p className="small" style={{ margin: '6px 0 0', whiteSpace: 'pre-line' }}>{player.condizione}</p>
              </div>
            )}
            {player.note && (
              <div className="card">
                <strong className="small">Note della scheda</strong>
                <p className="small" style={{ margin: '6px 0 0', whiteSpace: 'pre-line' }}>{player.note}</p>
              </div>
            )}
            {[...observations].reverse().map(schedaOsservazione)}
          </div>
        </Modal>
      )}
      {rivedi && (
        <Modal titolo="Ruoli tattici da rivedere" onClose={() => setRivedi(false)}>
          <p className="small" style={{ marginTop: 0 }}>
            Un aggiornamento dell'app ha reso più precisi alcuni ruoli tattici: questo
            giocatore ne aveva uno da ricontrollare. Sono i ruoli tattici a decidere se in
            Modulo è "nel suo ruolo" (niente triangolo di avviso).
          </p>
          <p className="small muted">
            Ruoli attuali: {(player.ruoliTattici ?? []).length ? player.ruoliTattici.join(', ') : 'nessuno'}
            {player.ruoliTatticiLegacy?.length ? ` · prima: ${player.ruoliTatticiLegacy.join(', ')}` : ''}
          </p>
          <div className="row" style={{ gap: 10 }}>
            <button className="btn" style={{ flex: 1 }} onClick={() => navigate(`/rosa/${player.id}/modifica`)}>
              Modifica ruoli
            </button>
            <button
              className="btn btn-primary"
              style={{ flex: 1 }}
              onClick={async () => {
                await db.players.update(player.id, { ruoliTatticiDaRivedere: false })
                setRivedi(false)
              }}
            >
              Vanno bene così
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
