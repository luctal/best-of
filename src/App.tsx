import { useCallback, useEffect, useRef, useState } from 'react'
import { apiReelle, codeRetenu, oublierCode } from './adminApi'
import { CLE_CHOIX_EN_COURS, lireChoixEnCours } from './choixPochetteLogic'
import { estAdresseAllTime, HASH_ALL_TIME } from './allTimeLogic'
import { anneesDisponibles } from './anneeLogic'
import { AllTime } from './alltime'
import { Annee } from './annee'
import { chargerAllTime, chargerLegers, chargerMeilleurs, chargerTous } from './donnees'
import { Ecoute } from './ecoute'
import { traduireErreur } from './erreursLogic'
import { classeur, telecharger } from './exporter'
import { Porte } from './porte'
import { useEtroit } from './useEtroit'
import type { AlbumLeger, LigneAllTime } from './types'

type Vue = 'annee' | 'ecoute' | 'porte' | 'all-time'

const bouton = 'min-h-11 rounded-xl px-4 font-titre font-semibold disabled:opacity-50'

// BO12 : un choix de pochette était ouvert (aller-retour dans l'appli Deezer, page rechargée) et le code est retenu : on repasse par la porte, qui le revérifie seule, pour rouvrir la fenêtre.
function choixEnCours(): boolean {
  try {
    return codeRetenu() !== null && lireChoixEnCours(window.localStorage.getItem(CLE_CHOIX_EN_COURS)) !== null
  } catch {
    return false
  }
}

export function App() {
  const [legers, setLegers] = useState<AlbumLeger[] | null>(null)
  const [meilleurs, setMeilleurs] = useState<Record<number, number>>({})
  const [erreur, setErreur] = useState<string | null>(null)
  const [annee, setAnnee] = useState<number | null>(null)
  const [vue, setVue] = useState<Vue>(() => (choixEnCours() ? 'porte' : estAdresseAllTime(window.location.hash) ? 'all-time' : 'annee'))
  const [allTime, setAllTime] = useState<LigneAllTime[]>([])
  const [code, setCode] = useState<string | null>(null)
  const [export_, setExport] = useState<'repos' | 'encours'>('repos')
  const [pochettesActives, setPochettesActives] = useState(false) // BO12 : un écran est en mode Pochettes (en-tête compact sur téléphone)
  const [plus, setPlus] = useState(false)
  const etroit = useEtroit()
  const compact = etroit && pochettesActives && (vue === 'annee' || vue === 'all-time')

  const derniereAnnee = useRef<number | null>(null) // année la plus récente connue

  const recharger = useCallback((): Promise<void> => {
    return Promise.all([chargerLegers(), chargerMeilleurs()]).then(
      ([l, m]) => {
        setErreur(null)
        setLegers(l)
        setMeilleurs(m)
        // Année ouverte par défaut : la plus récente. Si une année plus récente apparaît (premier album de 2027), elle devient celle de l'écran Année.
        const recente = anneesDisponibles(l.map((x) => x.annee))[0] ?? null
        const avant = derniereAnnee.current
        derniereAnnee.current = recente
        setAnnee((a) => (a === null || (recente !== null && avant !== null && recente > avant) ? recente : a))
      },
      (e) => setErreur(traduireErreur(e)),
    )
  }, [])

  useEffect(() => { void recharger() }, [recharger])

  // Lien direct #all-time et bouton retour du navigateur : l'adresse commande l'écran.
  useEffect(() => {
    const lire = () => setVue((v) => (estAdresseAllTime(window.location.hash) ? 'all-time' : v === 'all-time' ? 'annee' : v))
    window.addEventListener('hashchange', lire)
    window.addEventListener('popstate', lire)
    return () => {
      window.removeEventListener('hashchange', lire)
      window.removeEventListener('popstate', lire)
    }
  }, [])

  function aller(v: Vue) {
    if (v === 'all-time') window.location.hash = HASH_ALL_TIME
    else {
      if (estAdresseAllTime(window.location.hash)) window.history.pushState(null, '', window.location.pathname + window.location.search)
      setVue(v)
    }
  }

  async function exporter() {
    setExport('encours')
    try {
      telecharger(await classeur(await chargerTous(), allTime.length > 0 ? allTime : await chargerAllTime()), 'best-of.xlsx')
    } catch (e) {
      setErreur(traduireErreur(e))
    } finally {
      setExport('repos')
    }
  }

  const annees = legers ? anneesDisponibles(legers.map((x) => x.annee)) : []
  const api = code === null ? null : apiReelle(code)

  const selecteurAnnee = (court: boolean) => legers && annee !== null && (
    <label className={court ? 'flex items-center' : 'mb-3 flex items-center gap-3 font-semibold'} htmlFor="annee">
      <span className={court ? 'sr-only' : ''}>Année</span>
      <select id="annee" className={`min-h-11 rounded-lg border border-sage bg-fond text-base ${court ? 'px-1' : 'px-3'}`} value={annee} onChange={(e) => setAnnee(Number(e.target.value))}>
        {annees.map((a) => <option key={a} value={a}>{a}</option>)}
      </select>
    </label>
  )
  const boutonsOutils = (
    <>
      <button type="button" className={`${bouton} whitespace-nowrap bg-mist`} onClick={() => { setPlus(false); exporter() }} disabled={export_ === 'encours' || legers === null}>{export_ === 'encours' ? 'Export…' : 'Exporter en Excel'}</button>
      {code === null ? (
        <button type="button" className={`${bouton} bg-mist`} onClick={() => { setPlus(false); aller('porte') }}>Admin</button>
      ) : (
        <button type="button" className={`${bouton} whitespace-nowrap bg-mist`} onClick={() => { setPlus(false); oublierCode(); setCode(null); aller('annee') }}>Quitter l'admin</button>
      )}
    </>
  )
  const bc = compact ? 'min-h-11 rounded-xl px-3 font-titre font-semibold' : bouton

  return (
    <main className={`mx-auto max-w-5xl ${compact ? 'p-2' : 'p-3'} sm:p-6`}>
      <header className={`${compact ? 'mb-2' : 'mb-4'} flex flex-wrap items-center gap-2`}>
        <h1 className={`mr-auto font-titre text-2xl font-extrabold sm:text-3xl ${compact ? 'sr-only' : ''}`}>Best of</h1>
        <nav className="flex flex-wrap gap-2" aria-label="Écrans">
          <button type="button" className={`${bc} ${vue === 'annee' || vue === 'porte' ? 'bg-vert-sombre text-fond' : 'bg-mist'}`} onClick={() => aller('annee')}>Année</button>
          <button type="button" className={`${bc} ${vue === 'all-time' ? 'bg-vert-sombre text-fond' : 'bg-mist'}`} onClick={() => aller('all-time')}>All time</button>
          {code !== null && <button type="button" className={`${bc} ${vue === 'ecoute' ? 'bg-vert-sombre text-fond' : 'bg-mist'}`} onClick={() => aller('ecoute')}>Écoute</button>}
        </nav>
        {compact ? (
          <button type="button" data-testid="plus" aria-expanded={plus} className={`${bc} ${plus ? 'bg-vert-sombre text-fond' : 'bg-mist'}`} onClick={() => setPlus((o) => !o)}>Plus</button>
        ) : (
          <div className="flex flex-wrap gap-2">{boutonsOutils}</div>
        )}
      </header>
      {compact && plus && <div className="mb-2 flex flex-wrap gap-2" data-testid="menu-plus">{boutonsOutils}</div>}
      {erreur && <p className="mb-3 rounded-lg bg-bordeaux/10 p-3 text-bordeaux" role="alert">{erreur}</p>}
      {vue === 'porte' && code === null && (
        <div className="max-w-sm">
          <Porte surCode={(c) => { setCode(c); aller('annee') }} />
        </div>
      )}
      {!erreur && legers === null && (vue === 'annee' || vue === 'ecoute') && <p>Chargement…</p>}
      {vue === 'all-time' && <AllTime surChargement={setAllTime} legers={legers} api={api} meilleurs={meilleurs} surChange={recharger} surMode={setPochettesActives} />}
      {legers && annee !== null && vue === 'annee' && (
        <Annee annee={annee} meilleurs={meilleurs} legers={legers} api={api} surChange={recharger} surOuvrirAnnee={setAnnee} selecteur={selecteurAnnee} surMode={setPochettesActives} />
      )}
      {legers && vue === 'ecoute' && api && <Ecoute legers={legers} meilleurs={meilleurs} api={api} surChange={recharger} />}
    </main>
  )
}
