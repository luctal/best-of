import { useEffect, useMemo, useRef, useState } from 'react'
import { anneesPresentes, detailCarteAllTime, EXPLICATION, filtrer, filtreReplieActif, FILTRES_VIDES, formaterCentile, formaterEntier, formaterNote, itemsAllTime, marques, nomAlbum, PAS_TRANCHE, repartition, resteAAfficher, texteTotal, trancheSuivante, type Filtres, type Top } from './allTimeLogic'
import { trierParRang } from './allTimeLogic'
import type { Api } from './adminApi'
import { chargerAlbum, chargerAllTime } from './donnees'
import { ChoixPochette } from './choixPochette'
import { CLE_CHOIX_EN_COURS, lireChoixEnCours, type OrigineChoix } from './choixPochetteLogic'
import { Edition } from './edition'
import { traduireErreur } from './erreursLogic'
import { Pochettes } from './pochettes'
import { useSurcharges } from './surcharges'
import { CLE_MODE_ALL_TIME, lireMode, type Mode } from './pochetteLogic'
import type { Album, AlbumLeger, LigneAllTime } from './types'
import { useEtroit } from './useEtroit'

interface Props {
  surChargement?: (lignes: LigneAllTime[]) => void // la page parente garde les lignes pour l'export
  legers?: AlbumLeger[] | null // BO11 : identifiants Deezer (absents de la vue), rapprochés par id
  api?: Api | null // BO13 : présent seulement en mode admin (modification d'une ligne)
  meilleurs?: Record<number, number>
  surChange?: () => Promise<void> | void // recharge la liste légère et les meilleurs scores (App)
  surMode?: (pochettes: boolean) => void // BO12 : prévient la page que ce mode est actif (en-tête compact)
}

function modeRetenu(): Mode {
  try {
    return lireMode(window.localStorage.getItem(CLE_MODE_ALL_TIME))
  } catch {
    return 'liste'
  }
}

const champ = 'min-h-11 w-full rounded-lg border border-sage bg-fond px-3 text-base'
const TOPS: { valeur: Top; titre: string }[] = [
  { valeur: 'tout', titre: 'Tout' },
  { valeur: 50, titre: 'Top 50' },
  { valeur: 100, titre: 'Top 100' },
]

function Marques({ l }: { l: LigneAllTime }) {
  return (
    <>
      {marques(l).map((m) => (
        <span key={m} className="ml-1 text-xs font-normal text-ambre" data-testid="marque">{m}</span>
      ))}
    </>
  )
}

export function AllTime({ surChargement, legers = null, api = null, meilleurs = {}, surChange, surMode }: Props) {
  const [lignes, setLignes] = useState<LigneAllTime[] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [filtres, setFiltres] = useState<Filtres>(FILTRES_VIDES)
  const [affichees, setAffichees] = useState(PAS_TRANCHE)
  const etroit = useEtroit()
  const [mode, setMode] = useState<Mode>(modeRetenu)
  const [filtresOuverts, setFiltresOuverts] = useState(false)
  const [version, setVersion] = useState(0) // incrémentée après une modification : relit le classement
  const [edition, setEdition] = useState<Album | null>(null)
  const [erreurEdition, setErreurEdition] = useState<string | null>(null)

  const repliables = mode === 'pochettes' && etroit // BO11 : période et recherche derrière « Filtres » sur téléphone (BO12 : à côté de Liste / Pochettes)
  useEffect(() => {
    surMode?.(mode === 'pochettes')
    return () => surMode?.(false)
  }, [mode, surMode])

  useEffect(() => {
    const t0 = performance.now()
    chargerAllTime().then(
      (l) => {
        setLignes(trierParRang(l))
        surChargement?.(l)
        window.__tempsChargementAllTime = Math.round(performance.now() - t0)
      },
      (e) => setErreur(traduireErreur(e)),
    )
  }, [surChargement, version])

  const filtrees = useMemo(() => (lignes ? filtrer(lignes, filtres) : []), [lignes, filtres])
  const annees = useMemo(() => (lignes ? anneesPresentes(lignes) : []), [lignes])
  const parAnnee = useMemo(() => repartition(filtrees), [filtrees])
  const idsDeezer = useMemo(() => new Map((legers ?? []).map((x) => [x.id, x.deezer_album_id] as const)), [legers])
  const cartesBase = useMemo(() => (mode === 'pochettes' ? itemsAllTime(filtrees, idsDeezer) : []), [mode, filtrees, idsDeezer])
  const { cartes, poser } = useSurcharges(cartesBase)
  const [choix, setChoix] = useState<{ id: number; origine: OrigineChoix } | null>(null) // BO12 : « Choisir la pochette » depuis la carte
  const [choixEdition, setChoixEdition] = useState(false)
  const reprise = useRef(false)
  const leger = choix ? (legers ?? []).find((x) => x.id === choix.id) ?? null : null
  const ligneChoix = leger ?? (choix ? cartes.find((x) => x.id === choix.id) ?? null : null)

  // Page rechargée pendant un aller-retour dans l'appli Deezer : la fenêtre se rouvre sur le même album.
  useEffect(() => {
    if (!api || !legers || legers.length === 0 || reprise.current) return
    reprise.current = true
    let c = null
    try { c = lireChoixEnCours(window.localStorage.getItem(CLE_CHOIX_EN_COURS)) } catch { /* stockage indisponible */ }
    if (!c || !legers.some((x) => x.id === c.id)) return
    if (c.origine === 'edition') { setChoixEdition(true); void ouvrirEdition(c.id) } else setChoix(c)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, legers])

  // Modification : la ligne complète (cœurs, morceaux, mois…) n'est pas dans la vue : lue par son id à l'ouverture.
  async function ouvrirEdition(id: number) {
    if (!api) return
    setErreurEdition(null)
    try {
      const a = await chargerAlbum(id)
      if (a) setEdition(a)
      else setErreurEdition("Cette ligne n'existe plus.")
    } catch (e) {
      setErreurEdition(traduireErreur(e))
    }
  }
  async function finEdition(change: boolean) {
    setEdition(null)
    if (!change) return
    try { await surChange?.() } catch { /* l'erreur est affichée par la page parente */ }
    setVersion((v) => v + 1)
  }
  const cliquable = (id: number) => (api ? { role: 'button', tabIndex: 0, onClick: () => ouvrirEdition(id), onKeyDown: (e: React.KeyboardEvent) => e.key === 'Enter' && ouvrirEdition(id) } : {})

  function choisirMode(m: Mode) {
    setMode(m)
    try { window.localStorage.setItem(CLE_MODE_ALL_TIME, m) } catch { /* tolérer l'absence de localStorage */ }
  }

  const change = (f: Partial<Filtres>) => {
    setFiltres((a) => ({ ...a, ...f }))
    setAffichees(PAS_TRANCHE)
  }

  if (erreur) return <p className="rounded-lg bg-bordeaux/10 p-3 text-bordeaux" role="alert">{erreur}</p>
  if (lignes === null) return <p>Chargement…</p>

  const visibles = filtrees.slice(0, affichees)
  const reste = resteAAfficher(visibles.length, filtrees.length)
  const optionsAnnee = (vide: string) => (
    <>
      <option value="">{vide}</option>
      {annees.map((a) => <option key={a} value={a}>{a}</option>)}
    </>
  )

  return (
    <section>
      <h2 className={`font-titre text-xl font-extrabold ${mode === 'pochettes' ? 'sr-only' : ''}`}>All time</h2>
      <div className={`flex items-center gap-2 ${repliables ? 'mb-2' : 'my-2'}`} data-testid="ligne-modes">
        <div className="flex gap-2" role="group" aria-label="Affichage" data-testid="choix-mode">
          {(['liste', 'pochettes'] as const).map((m) => (
            <button key={m} type="button" data-testid={`mode-${m}`} aria-pressed={mode === m} className={`min-h-11 rounded-xl font-titre font-semibold ${repliables ? 'px-3' : 'px-5'} ${mode === m ? 'bg-vert-sombre text-fond' : 'bg-mist'}`} onClick={() => choisirMode(m)}>
              {m === 'liste' ? 'Liste' : 'Pochettes'}
            </button>
          ))}
        </div>
        {repliables && (
          <button type="button" data-testid="filtres-bouton" data-actif={filtreReplieActif(filtres) ? 'oui' : 'non'} aria-expanded={filtresOuverts} aria-controls="filtres-replies" className={`min-h-11 rounded-xl px-3 font-titre font-semibold ${filtreReplieActif(filtres) ? 'bg-rose/60 text-bordeaux' : 'bg-mist'}`} onClick={() => setFiltresOuverts((o) => !o)}>
            Filtres{filtreReplieActif(filtres) ? ' • actif' : ''}
          </button>
        )}
      </div>
      {mode === 'liste' && <p className="mb-1 text-sm">{EXPLICATION}</p>}
      {mode === 'liste' && <p className="mb-2 text-sm font-semibold" data-testid="nombre-albums" data-total={filtrees.length}>{texteTotal(filtrees.length, lignes.length)}</p>}

      <div className={`${repliables ? 'mb-2' : 'mb-3'} space-y-3`}>
        <div className="flex items-center gap-2">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Portée du classement">
            {TOPS.map((t) => (
              <button key={t.titre} type="button" aria-pressed={filtres.top === t.valeur} data-testid={`top-${t.valeur}`} className={`min-h-11 rounded-xl font-titre font-semibold ${repliables ? 'px-3' : 'px-4'} ${filtres.top === t.valeur ? 'bg-vert-sombre text-fond' : 'bg-mist'}`} onClick={() => change({ top: t.valeur })}>{t.titre}</button>
            ))}
          </div>
          {mode === 'pochettes' && <p className="ml-auto text-xs font-semibold" data-testid="nombre-albums" data-total={filtrees.length}>{texteTotal(filtrees.length, lignes.length)}</p>}
        </div>
        {(!repliables || filtresOuverts) && (<div id="filtres-replies" className={`space-y-3 ${mode === 'pochettes' ? 'sm:flex sm:items-end sm:gap-3 sm:space-y-0' : ''}`}>
        <div className="grid grid-cols-2 gap-2 sm:max-w-md">
          <label className="block text-sm font-semibold">De
            <select className={`${champ} mt-1`} data-testid="periode-de" value={filtres.de ?? ''} onChange={(e) => change({ de: e.target.value === '' ? null : Number(e.target.value) })}>{optionsAnnee('Début')}</select>
          </label>
          <label className="block text-sm font-semibold">à
            <select className={`${champ} mt-1`} data-testid="periode-a" value={filtres.a ?? ''} onChange={(e) => change({ a: e.target.value === '' ? null : Number(e.target.value) })}>{optionsAnnee('Fin')}</select>
          </label>
        </div>
        <label className="block text-sm font-semibold sm:max-w-md sm:flex-1">Recherche
          <input type="search" className={`${champ} mt-1`} data-testid="recherche" placeholder="Artiste ou album" value={filtres.recherche} onChange={(e) => change({ recherche: e.target.value })} />
        </label>
        </div>)}
      </div>

      {erreurEdition && <p className="mb-3 rounded-lg bg-bordeaux/10 p-3 text-bordeaux" role="alert">{erreurEdition}</p>}
      {filtrees.length === 0 && <p className="rounded-lg bg-mist/50 p-3">Aucun album pour ce filtre.</p>}

      {filtrees.length > 0 && mode === 'pochettes' && <Pochettes key={JSON.stringify(filtres)} ordre={cartes} admin={api !== null} clavier={edition === null} surEdition={ouvrirEdition} surChoix={(id) => setChoix({ id, origine: 'carte' })} />}

      {filtrees.length > 0 && mode === 'liste' && etroit && (
        <ul className="space-y-2" data-testid="cartes-all-time">
          {visibles.map((l) => (
            <li key={l.id} data-carte data-id={l.id} className={`rounded-lg border border-mist px-3 py-2 ${api ? 'cursor-pointer' : ''}`} {...cliquable(l.id)}>
              <p className="break-words font-semibold" data-nom>{nomAlbum(l)}<Marques l={l} /></p>
              <p className="mt-0.5 text-sm tabular-nums">
                {detailCarteAllTime(l).map((g, i) => (
                  <span key={i}>{i > 0 && ' · '}{g.gras ? <strong>{g.texte}</strong> : g.texte}</span>
                ))}
              </p>
            </li>
          ))}
        </ul>
      )}

      {filtrees.length > 0 && mode === 'liste' && !etroit && (
        <table className="w-full table-fixed border-collapse text-base" data-testid="tableau-all-time">
          <thead>
            <tr className="text-left">
              {['Rang', 'Artiste', 'Album', 'Année', 'Note', 'Centile'].map((t, i) => (
                <th key={t} className={`sticky top-0 z-[1] overflow-hidden whitespace-nowrap border-b border-sage bg-fond px-2 py-3 font-titre font-semibold ${i === 0 ? 'w-16' : ''} ${i >= 3 ? 'w-24' : ''}`}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibles.map((l) => (
              <tr key={l.id} data-id={l.id} className={`border-b border-mist ${api ? 'cursor-pointer hover:bg-fond-2' : ''}`} {...cliquable(l.id)}>
                <td className="px-2 py-2 align-top tabular-nums">{l.rang_all_time}</td>
                <td className="break-words px-2 py-2 align-top">{l.artiste}</td>
                <td className="break-words px-2 py-2 align-top">{l.album ?? ''}<Marques l={l} /></td>
                <td className="px-2 py-2 align-top tabular-nums">{l.annee}</td>
                <td className="px-2 py-2 align-top tabular-nums">{formaterNote(l.note)}</td>
                <td className="px-2 py-2 align-top tabular-nums">{formaterCentile(l.centile)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {mode === 'liste' && reste > 0 && (
        <div className="my-4 flex flex-wrap items-center gap-3">
          <button type="button" data-testid="afficher-suite" className="min-h-11 rounded-xl bg-vert-sombre px-5 font-titre font-semibold text-fond" onClick={() => setAffichees(trancheSuivante(visibles.length, filtrees.length))}>Afficher la suite</button>
          <span className="text-sm" data-testid="reste">{formaterEntier(visibles.length)} affichés, {formaterEntier(reste)} restants</span>
        </div>
      )}

      {mode === 'liste' && parAnnee.length > 0 && (
        <div className="mt-6">
          <h3 className="mb-2 font-titre text-lg font-bold">Répartition par année</h3>
          <ul className="flex flex-wrap gap-2 text-sm" data-testid="repartition">
            {parAnnee.map((r) => (
              <li key={r.annee} className="rounded-lg bg-mist/60 px-2 py-1 tabular-nums" data-annee={r.annee}>{r.annee} : {formaterEntier(r.n)}</li>
            ))}
          </ul>
        </div>
      )}
      {api && choix && ligneChoix && (
        <ChoixPochette
          ligne={ligneChoix}
          annee={leger?.annee ?? null}
          legers={legers ?? []}
          api={api}
          origine="carte"
          surFin={async (res) => {
            const id = choix.id
            setChoix(null)
            if (res) {
              poser(id, res)
              try { await surChange?.() } catch { /* l'erreur est affichée par la page parente */ }
              setVersion((v) => v + 1)
            }
          }}
        />
      )}
      {api && edition && <Edition choixInitial={choixEdition} ligne={edition} meilleurs={meilleurs} legers={legers ?? []} api={api} surFin={(c) => { setChoixEdition(false); void finEdition(c) }} />}
    </section>
  )
}

declare global {
  interface Window {
    __tempsChargementAllTime?: number
  }
}
