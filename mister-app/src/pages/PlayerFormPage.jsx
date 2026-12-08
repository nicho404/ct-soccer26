import { useEffect, useRef, useState } from 'react'
import useModificheNonSalvate, { useSporco } from '../hooks/useModificheNonSalvate'
import { useNavigate, useParams } from 'react-router-dom'
import { db } from '../db/db'
import { resizeToDataUrl } from '../lib/image'
import Avatar from '../components/Avatar'
import {
  RUOLI, ruoloLabel, famigliaRuolo,
  PIEDI, TESSERAMENTO, STATI_ATTIVITA, PORTA, CALCI_FISSI,
  GESTIONE_ERRORE, CARATTERE, NOTE_FISICHE, STILI_GIOCO, stileInfo,
} from '../db/constants'
import { RUOLI as RUOLI_TATTICI, zonaSigla, famigliaRuoloTattico, ruoloPerNome } from '../tactics/constants'
import Modal from '../components/Modal'
import { IconAlert, IconBandage, IconCheck, IconChevronLeft, IconMegaphone } from '../components/icons'

const EMPTY = {
  foto: '',
  nome: '',
  soprannome: '',
  numero: '',
  ruoloNaturale: '',
  ruoliAdattati: [],
  ruoliTattici: [],
  piede: 'destro',
  altezza: '',
  overall: '',
  carta: { parole: '', tecnica: '', elemento: '', storia: '' },
  statoAttivita: 'sicuro',
  acciaccato: false,
  condizione: '',
  tesseramento: 'da_verificare',
  porta: 'no',
  calciFissi: [],
  carattere: '',
  gestioneErrore: '',
  chiamaMarcature: false,
  noteFisiche: [],
  stiliGioco: [],
  note: '',
}

export default function PlayerFormPage() {
  const navigate = useNavigate()
  const { id } = useParams()
  const editing = Boolean(id)
  const [form, setForm] = useState(EMPTY)
  const [loaded, setLoaded] = useState(!editing)
  const [infoRuolo, setInfoRuolo] = useState(null)
  const [infoStile, setInfoStile] = useState(null)
  const fotoInputRef = useRef(null)

  useEffect(() => {
    if (!editing) return
    db.players.get(Number(id)).then((p) => {
      if (p) setForm({ ...EMPTY, ...p })
      setLoaded(true)
    })
  }, [id, editing])

  // uscire con modifiche non salvate chiede conferma (Salva ed Elimina no)
  const puoiUscire = useModificheNonSalvate(useSporco(form, loaded))

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }))
  const setCarta = (key, value) => setForm((f) => ({ ...f, carta: { ...(f.carta ?? {}), [key]: value } }))

  const toggleInList = (key, value) =>
    setForm((f) => ({
      ...f,
      [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value],
    }))

  // Ruoli tattici raggruppati per posizione del giocatore (naturale + coperture).
  // Un ruolo condiviso tra più posizioni appare solo nel primo gruppo. Il
  // raggruppamento passa per la zona (sigla→zona, src/tactics/constants.js)
  // così le posizioni "aggregate" del motore (CDC→mediano, COC/AD/AS→
  // centrocampista/esterno) trovano comunque i ruoli giusti.
  const posizioniGiocatore = [form.ruoloNaturale, ...form.ruoliAdattati].filter(Boolean)
  const gruppiTattici = []
  const ruoliVisti = new Set()
  for (const pos of posizioniGiocatore) {
    const zona = zonaSigla(pos)
    const ruoli = RUOLI_TATTICI.filter((r) => r.zona === zona && !ruoliVisti.has(r.nome))
    if (ruoli.length === 0) continue
    ruoli.forEach((r) => ruoliVisti.add(r.nome))
    gruppiTattici.push({ pos, ruoli })
  }
  // Ruoli selezionati che non appartengono più alle posizioni attuali:
  // restano visibili per poterli togliere
  const ruoliOrfani = form.ruoliTattici.filter((v) => !ruoliVisti.has(v))

  const save = async () => {
    if (!form.nome.trim()) {
      alert('Il nome è obbligatorio')
      return
    }
    const data = {
      ...form,
      nome: form.nome.trim(),
      soprannome: form.soprannome.trim(),
      numero: form.numero === '' ? '' : Number(form.numero),
      altezza: form.altezza === '' ? '' : Number(form.altezza),
      overall: form.overall === '' || form.overall == null ? '' : Number(form.overall),
    }
    if (editing) {
      await db.players.update(Number(id), data)
      navigate(`/rosa/${id}`)
    } else {
      const newId = await db.players.add(data)
      navigate(`/rosa/${newId}`, { replace: true })
    }
  }

  if (!loaded) return null

  return (
    <div className="page page-stretta">
      <div className="page-header">
        <button className="back-btn" aria-label="Indietro" onClick={() => puoiUscire() && navigate(-1)}><IconChevronLeft size={22} /></button>
        <h1>{editing ? 'Modifica giocatore' : 'Nuovo giocatore'}</h1>
      </div>

      <div className="field">
        <label>Foto</label>
        <div className="row">
          <Avatar src={form.foto} size={56} />
          <button
            className="btn btn-sm"
            onClick={() => fotoInputRef.current?.click()}
          >
            {form.foto ? 'Cambia foto' : 'Carica foto'}
          </button>
          {form.foto && (
            <button
              className="btn btn-sm"
              onClick={() => { if (window.confirm('Rimuovere la foto del giocatore?')) set('foto', '') }}
            >
              Rimuovi
            </button>
          )}
          <input
            ref={fotoInputRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={async (e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              try {
                set('foto', await resizeToDataUrl(file, 256))
              } catch {
                alert('Immagine non leggibile')
              }
            }}
          />
        </div>
      </div>

      <div className="field">
        <label>Nome *</label>
        <input
          className="input"
          value={form.nome}
          onChange={(e) => set('nome', e.target.value)}
          placeholder="Nome e cognome"
        />
      </div>

      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div className="field" style={{ flex: 1 }}>
          <label>Soprannome</label>
          <input
            className="input"
            value={form.soprannome}
            onChange={(e) => set('soprannome', e.target.value)}
            placeholder="In campo"
          />
        </div>
        <div className="field" style={{ width: 90 }}>
          <label>Maglia</label>
          <input
            className="input"
            type="number"
            inputMode="numeric"
            min="1"
            max="99"
            value={form.numero}
            onChange={(e) => set('numero', e.target.value)}
            placeholder="N°"
          />
        </div>
      </div>

      <div className="field">
        <label>Posizione naturale</label>
        <div className="chip-row">
          {RUOLI.map((r) => (
            <button
              key={r.value}
              title={r.label}
              className={`chip chip-sm pos-sigla pos-${r.famiglia} ${form.ruoloNaturale === r.value ? 'selected' : ''}`}
              onClick={() => set('ruoloNaturale', r.value)}
            >
              {r.value}
            </button>
          ))}
        </div>
        {form.ruoloNaturale && (
          <p className="muted small" style={{ margin: '6px 0 0' }}>
            {form.ruoloNaturale} — {ruoloLabel(form.ruoloNaturale)}
          </p>
        )}
      </div>

      <div className="field">
        <label>Può coprire (posizioni all'occorrenza)</label>
        <div className="chip-row">
          {RUOLI.filter((r) => r.value !== form.ruoloNaturale).map((r) => (
            <button
              key={r.value}
              title={r.label}
              className={`chip chip-sm pos-sigla pos-${r.famiglia} ${form.ruoliAdattati.includes(r.value) ? 'selected' : ''}`}
              onClick={() => toggleInList('ruoliAdattati', r.value)}
            >
              {r.value}
            </button>
          ))}
        </div>
        {form.ruoliAdattati.length > 0 && (
          <p className="muted small" style={{ margin: '6px 0 0' }}>
            {form.ruoliAdattati.map((v) => `${v} — ${ruoloLabel(v)}`).join(' · ')}
          </p>
        )}
      </div>

      <div className="field">
        <label>Ruoli tattici (anche più di uno)</label>
        {gruppiTattici.length === 0 && ruoliOrfani.length === 0 ? (
          <p className="muted small" style={{ margin: 0 }}>
            Scegli prima la posizione naturale: qui compariranno i ruoli tattici di quella
            posizione (e di quelle che può coprire).
          </p>
        ) : (
          <>
            {gruppiTattici.map(({ pos, ruoli }) => (
              <div key={pos} style={{ marginBottom: 10 }}>
                <div className="muted small" style={{ marginBottom: 4 }}>
                  <strong>{pos}</strong> — {ruoloLabel(pos)}
                </div>
                <div className="chip-row">
                  {ruoli.map((r) => (
                    <button
                      key={r.nome}
                      className={`chip chip-sm pos-${famigliaRuolo(pos)} ${form.ruoliTattici.includes(r.nome) ? 'selected' : ''}`}
                      onClick={() => toggleInList('ruoliTattici', r.nome)}
                    >
                      {form.ruoliTattici.includes(r.nome) && <IconCheck size={13} />}{r.nome}
                      <span
                        className="chip-info"
                        role="button"
                        aria-label={`Info su ${r.nome}`}
                        onClick={(e) => {
                          e.stopPropagation()
                          setInfoRuolo(r.nome)
                        }}
                      >
                        ?
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {ruoliOrfani.length > 0 && (
              <div style={{ marginBottom: 10 }}>
                <div className="muted small" style={{ marginBottom: 4 }}>
                  Fuori dalle posizioni attuali (tocca per rimuovere)
                </div>
                <div className="chip-row">
                  {ruoliOrfani.map((v) => (
                    <button
                      key={v}
                      className={`chip chip-sm pos-${famigliaRuoloTattico(v)} selected`}
                      onClick={() => toggleInList('ruoliTattici', v)}
                    >
                      <IconCheck size={13} /> {v}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {form.ruoliTatticiDaRivedere && (
        <div className="card" style={{ borderColor: 'color-mix(in srgb, var(--warn) 50%, transparent)', marginBottom: 12 }}>
          <strong className="icona-testo"><IconAlert size={16} /> Ruoli tattici da rivedere</strong>
          <p className="muted small" style={{ margin: '6px 0' }}>
            Con l'aggiornamento del motore tattico alcuni ruoli osservati su questo giocatore
            non hanno un corrispondente diretto (o ne hanno uno più specifico). Nulla è stato
            scartato: qui sotto trovi i valori originali, per nome — controlla sopra i ruoli
            tattici attuali e correggili se serve.
          </p>
          {form.ruoliTatticiLegacy?.length > 0 && (
            <p className="muted small" style={{ margin: '0 0 8px' }}>
              Valori originali: {form.ruoliTatticiLegacy.join(', ')}
            </p>
          )}
          <button
            className="btn btn-sm"
            onClick={() => set('ruoliTatticiDaRivedere', false)}
          >
            Ho controllato, segna come rivisto
          </button>
        </div>
      )}

      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div className="field" style={{ flex: 1 }}>
          <label>Piede preferito</label>
          <div className="chip-row">
            {PIEDI.map((p) => (
              <button
                key={p.value}
                className={`chip chip-sm ${form.piede === p.value ? 'selected' : ''}`}
                onClick={() => set('piede', p.value)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <div className="field" style={{ width: 110 }}>
          <label>Altezza (cm)</label>
          <input
            className="input"
            type="number"
            inputMode="numeric"
            min="100"
            max="230"
            value={form.altezza}
            onChange={(e) => set('altezza', e.target.value)}
            placeholder="cm"
          />
        </div>
        <div className="field" style={{ width: 110 }}>
          <label>Overall carta</label>
          <input
            className="input"
            type="number"
            inputMode="numeric"
            min="1"
            max="100"
            value={form.overall ?? ''}
            onChange={(e) => set('overall', e.target.value)}
            placeholder="OVR"
          />
        </div>
      </div>

      <div className="field">
        <label>Stato attività (rosa attiva vs allargata)</label>
        <div className="chip-row">
          {STATI_ATTIVITA.map((s) => (
            <button
              key={s.value}
              className={`chip chip-sm ${form.statoAttivita === s.value ? 'selected' : ''}`}
              onClick={() => set('statoAttivita', s.value)}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label>Disponibile in porta</label>
        <div className="chip-row">
          {PORTA.map((p) => (
            <button
              key={p.value}
              className={`chip chip-sm ${form.porta === p.value ? 'selected' : ''}`}
              onClick={() => set('porta', p.value)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label>Stili di gioco (più di uno, come su FC26)</label>
        <div className="chip-row">
          {STILI_GIOCO.map((s) => (
            <button
              key={s.value}
              className={`chip chip-sm ${form.stiliGioco.includes(s.value) ? 'selected' : ''}`}
              onClick={() => toggleInList('stiliGioco', s.value)}
            >
              {s.value}
              <span
                className="chip-info"
                role="button"
                aria-label={`Descrizione di ${s.value}`}
                onClick={(e) => {
                  e.stopPropagation()
                  setInfoStile(s.value)
                }}
              >
                ?
              </span>
            </button>
          ))}
        </div>
        {infoStile && stileInfo(infoStile) && (
          <Modal titolo={infoStile} onClose={() => setInfoStile(null)}>
            <p style={{ margin: 0 }}>{stileInfo(infoStile).descrizione}</p>
          </Modal>
        )}
        {infoRuolo && (
          <Modal titolo={infoRuolo} onClose={() => setInfoRuolo(null)}>
            <p style={{ margin: 0 }}>{ruoloPerNome(infoRuolo)?.compito}</p>
          </Modal>
        )}
      </div>

      <div className="field">
        <label>Carattere</label>
        <div className="chip-row">
          {CARATTERE.map((c) => (
            <button
              key={c.value}
              className={`chip chip-sm ${form.carattere === c.value ? 'selected' : ''}`}
              title={c.hint}
              onClick={() => set('carattere', form.carattere === c.value ? '' : c.value)}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label>Gestione dell'errore</label>
        <div className="chip-row">
          {GESTIONE_ERRORE.map((g) => (
            <button
              key={g.value}
              className={`chip chip-sm ${form.gestioneErrore === g.value ? 'selected' : ''}`}
              title={g.hint}
              onClick={() => set('gestioneErrore', form.gestioneErrore === g.value ? '' : g.value)}
            >
              {g.label}
            </button>
          ))}
        </div>
        {form.gestioneErrore && (
          <p className="muted small" style={{ marginBottom: 0 }}>
            {GESTIONE_ERRORE.find((g) => g.value === form.gestioneErrore)?.hint}
          </p>
        )}
      </div>

      <div className="field">
        <div className="switch-row">
          <span className="label icona-testo"><IconMegaphone size={16} /> Chiama le marcature</span>
          <button
            className={`toggle ${form.chiamaMarcature ? 'on' : ''}`}
            aria-label="Chiama le marcature"
            onClick={() => set('chiamaMarcature', !form.chiamaMarcature)}
          />
        </div>
      </div>

      <div className="field">
        <label>Note fisiche</label>
        <div className="chip-row">
          {NOTE_FISICHE.map((n) => (
            <button
              key={n}
              className={`chip chip-sm ${form.noteFisiche.includes(n) ? 'selected' : ''}`}
              onClick={() => toggleInList('noteFisiche', n)}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label>Calci fissi (incaricato di)</label>
        <div className="chip-row">
          {CALCI_FISSI.map((c) => (
            <button
              key={c.key}
              className={`chip chip-sm ${form.calciFissi.includes(c.key) ? 'selected' : ''}`}
              onClick={() => toggleInList('calciFissi', c.key)}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <div className="switch-row">
          <span className="label icona-testo"><IconBandage size={16} /> Acciaccato</span>
          <button
            className={`toggle ${form.acciaccato ? 'on' : ''}`}
            aria-label="Acciaccato"
            onClick={() => set('acciaccato', !form.acciaccato)}
          />
        </div>
      </div>

      <div className="field">
        <label>Condizione fisica (note)</label>
        <textarea
          className="textarea"
          value={form.condizione}
          onChange={(e) => set('condizione', e.target.value)}
          placeholder="Es. fastidio al polpaccio, rientra la prossima settimana…"
        />
      </div>

      <div className="field">
        <label>Tesseramento</label>
        <div className="chip-row">
          {TESSERAMENTO.map((t) => (
            <button
              key={t.value}
              className={`chip chip-sm ${form.tesseramento === t.value ? 'selected' : ''}`}
              onClick={() => set('tesseramento', t.value)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label>Note libere</label>
        <textarea
          className="textarea"
          value={form.note}
          onChange={(e) => set('note', e.target.value)}
          placeholder="Caratteristiche, storia, cose da ricordare…"
        />
      </div>

      <div className="section-title">Carta giocatore</div>
      <div className="field">
        <label>Parole chiave (fronte della carta)</label>
        <input
          className="input"
          value={form.carta?.parole ?? ''}
          onChange={(e) => setCarta('parole', e.target.value)}
          placeholder="Es. Intercetti · Lettura"
        />
      </div>
      <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
        <div className="field" style={{ flex: 1 }}>
          <label>Tecnica speciale</label>
          <input
            className="input"
            value={form.carta?.tecnica ?? ''}
            onChange={(e) => setCarta('tecnica', e.target.value)}
            placeholder="Es. Zanna d'Acciaio"
          />
        </div>
        <div className="field" style={{ width: 120 }}>
          <label>Elemento</label>
          <input
            className="input"
            value={form.carta?.elemento ?? ''}
            onChange={(e) => setCarta('elemento', e.target.value)}
            placeholder="Fuoco…"
          />
        </div>
      </div>
      <div className="field">
        <label>Storia della tecnica</label>
        <textarea
          className="textarea"
          value={form.carta?.storia ?? ''}
          onChange={(e) => setCarta('storia', e.target.value)}
          placeholder="Due righe sul retro della carta"
        />
      </div>

      <button className="btn btn-primary btn-block" onClick={save}>
        {editing ? 'Salva modifiche' : 'Aggiungi alla rosa'}
      </button>
    </div>
  )
}
