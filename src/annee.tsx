import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { anneesARecalculer, doublonDansAnnee, messageDoublon, saisieDepuis, valider, type Saisie } from './adminLogic'
import type { Api } from './adminApi'
import { basculerTri, carteAlbum, classer, colonnesPourAnnee, ligneRouge, itemsAnnee, nombreClasses, ordreClassement, texteCellule, texteNumero, trier, triNaturel, triParDefaut, type Tri } from './anneeLogic'
import { DELAI_RECHERCHE_MS, detailCarteRecherche, DUREE_SURLIGNAGE_MS, rechercheActive, rechercher, texteTotal } from './allTimeLogic'
import { chargerAnnee, chargerIndexRecherche } from './donnees'
import { estRouge, formaterNombre, referenceDeLAnnee, referenceProvisoire } from './calculLogic'
import { traduireErreur } from './erreursLogic'
import { Pochettes } from './pochettes'
import { CLE_MODE, lireMode, type Mode } from './pochetteLogic'
import type { Album, AlbumLeger, EntreeRecherche } from './types'
import { useEtroit } from './useEtroit'

interface Props {
  annee: number
  meilleurs: Record<number, number>
  legers: AlbumLeger[] // toutes les années : repérer un doublon d'identifiant Deezer avant de changer l'année d'une ligne
  api: Api | null // présent seulement en mode admin
  surChange: () => void // recharge la liste légère et les meilleurs scores
  surOuvrirAnnee: (annee: number) => void // BO5 : un résultat de recherche ouvre l'année de l'album
}

const champ = 'min-h-11 w-full rounded-lg border border-sage bg-fond px-3 text-base'
const bouton = 'min-h-11 rounded-xl px-5 font-titre font-semibold disabled:opacity-50'

function modeRetenu(): Mode {
  try {
    return lireMode(window.localStorage.getItem(CLE_MODE))
  } catch {
    return 'liste' // stockage absent ou refusé
  }
}

export function Annee({ annee, meilleurs, legers, api, surChange, surOuvrirAnnee }: Props) {
  const [albums, setAlbums] = useState<Album[] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [tri, setTri] = useState<Tri>(() => triParDefaut(annee))
  const [edition, setEdition] = useState<Album | null>(null)
  const etroit = useEtroit()
  const [mode, setMode] = useState<Mode>(modeRetenu)
  // Recherche sur toutes les années (BO5)
  const [saisie, setSaisie] = useState('')
  const [terme, setTerme] = useState('')
  const [index, setIndex] = useState<EntreeRecherche[] | null>(null)
  const [erreurRecherche, setErreurRecherche] = useState<string | null>(null)
  const [surligne, setSurligne] = useState<number | null>(null)
  const [aVoir, setAVoir] = useState<number | null>(null) // album à faire défiler une fois l'année affichée
  const debutFrappe = useRef(0)

  const charger = useCallback(() => {
    chargerAnnee(annee).then(
      (l) => {
        setErreur(null)
        setAlbums(l)
      },
      (e) => setErreur(traduireErreur(e)),
    )
  }, [annee])

  useEffect(() => {
    setAlbums(null)
    setTri(triParDefaut(annee))
    charger()
  }, [annee, charger])

  // Changer d'année (liste ou résultat touché) efface la recherche.
  useEffect(() => {
    setSaisie('')
    setTerme('')
  }, [annee])

  // Léger délai pendant la frappe ; l'index se charge dès la première frappe.
  useEffect(() => {
    if (saisie === '') { setTerme(''); return }
    chargerIndexRecherche().then(setIndex, (e) => setErreurRecherche(traduireErreur(e)))
    const t = setTimeout(() => setTerme(saisie), DELAI_RECHERCHE_MS)
    return () => clearTimeout(t)
  }, [saisie])

  const modeRecherche = rechercheActive(saisie)
  const resultats = useMemo(() => (modeRecherche && index ? rechercher(index, terme) : []), [modeRecherche, index, terme])
  const resultatsPrets = modeRecherche && index !== null && rechercheActive(terme)

  // Temps entre la frappe et l'affichage des résultats (lu par le banc).
  useEffect(() => {
    if (resultatsPrets) window.__tempsRecherche = Math.round(performance.now() - debutFrappe.current)
  }, [resultatsPrets, resultats])

  // Défilement vers l'album choisi et surlignage temporaire, dès qu'il est à l'écran (année chargée, recherche effacée).
  useEffect(() => {
    if (aVoir === null || albums === null || modeRecherche || mode !== 'liste') return
    const el = document.querySelector(`[data-id="${aVoir}"]`)
    if (!el) return
    const id = aVoir
    setAVoir(null)
    el.scrollIntoView({ block: 'center' })
    setSurligne(id)
  }, [aVoir, albums, modeRecherche, mode])

  // Le surlignage s'éteint seul (effet à part : un nouveau rendu de l'effet de défilement ne doit pas annuler le minuteur).
  useEffect(() => {
    if (surligne === null) return
    const t = setTimeout(() => setSurligne(null), DUREE_SURLIGNAGE_MS)
    return () => clearTimeout(t)
  }, [surligne])

  function choisir(e: EntreeRecherche) {
    setAVoir(e.id)
    setSaisie('')
    setTerme('')
    if (e.annee !== annee) surOuvrirAnnee(e.annee)
  }

  const colonnes = useMemo(() => colonnesPourAnnee(annee), [annee])
  const classes = useMemo(() => (albums ? classer(albums) : []), [albums])
  const lignes = useMemo(() => trier(classes, tri), [classes, tri])
  const ordre = useMemo(() => ordreClassement(classes), [classes])
  const cartes = useMemo(() => itemsAnnee(ordre, nombreClasses(classes)), [ordre, classes])
  const provisoire = referenceProvisoire(meilleurs, annee)
  const surVu = useCallback(() => setAVoir(null), [])

  function choisirMode(m: Mode) {
    setMode(m)
    try { window.localStorage.setItem(CLE_MODE, m) } catch { /* tolérer l'absence de localStorage */ }
  }

  const choixMode = (
    <div className="mb-3 flex gap-2" role="group" aria-label="Affichage" data-testid="choix-mode">
      {(['liste', 'pochettes'] as const).map((m) => (
        <button
          key={m}
          type="button"
          data-testid={`mode-${m}`}
          aria-pressed={mode === m}
          className={`${bouton} ${mode === m ? 'bg-vert-sombre text-fond' : 'bg-mist'}`}
          onClick={() => choisirMode(m)}
        >
          {m === 'liste' ? 'Liste' : 'Pochettes'}
        </button>
      ))}
    </div>
  )

  const boite = (
    <div className="mb-3 flex items-end gap-2 sm:max-w-md">
      <label className="block flex-1 text-sm font-semibold">
        Rechercher un artiste ou un album
        <input
          type="search"
          className={`${champ} mt-1`}
          data-testid="recherche-annee"
          autoComplete="off"
          value={saisie}
          onChange={(e) => { debutFrappe.current = performance.now(); setSaisie(e.target.value) }}
        />
      </label>
      {saisie !== '' && <button type="button" className={`${bouton} bg-mist`} data-testid="effacer-recherche" onClick={() => { setSaisie(''); setTerme('') }}>Effacer</button>}
    </div>
  )

  if (erreur) return <p className="rounded-lg bg-bordeaux/10 p-3 text-bordeaux" role="alert">{erreur}</p>

  if (modeRecherche) {
    return (
      <section>
        {choixMode}
        {boite}
        {erreurRecherche ? <p className="rounded-lg bg-bordeaux/10 p-3 text-bordeaux" role="alert">{erreurRecherche}</p>
          : !resultatsPrets || terme !== saisie ? <p data-testid="recherche-en-cours">Recherche…</p>
          : <Resultats resultats={resultats} etroit={etroit} surChoisir={choisir} />}
      </section>
    )
  }
  if (albums === null) return <section>{choixMode}{boite}<p>Chargement…</p></section>

  return (
    <section>
      {choixMode}
      {boite}
      {provisoire && (
        <p className="mb-2 text-sm italic" data-testid="notes-provisoires">
          Notes provisoires : calculées sur le meilleur score de {provisoire.anneeSource} ({formaterNombre(provisoire.valeur, 2)})
        </p>
      )}
      {mode === 'pochettes' ? (
        <Pochettes key={annee} ordre={cartes} admin={api !== null} clavier={edition === null} aVoir={aVoir} surVu={surVu} surEdition={(id) => setEdition(albums.find((x) => x.id === id) ?? null)} />
      ) : (<>
      <p className="mb-2 text-sm" data-testid="nombre-albums">{albums.length} albums</p>
      {etroit ? (
        <>
          <div className="mb-3 grid grid-cols-2 gap-2">
            <label className="block text-sm font-semibold">
              Trier par
              <select className="mt-1 min-h-11 w-full rounded-lg border border-sage bg-fond px-2 text-base" data-testid="tri-cle" value={tri.cle} onChange={(e) => setTri(triNaturel(e.target.value as Tri['cle']))}>
                {colonnes.map((c) => <option key={c.cle} value={c.cle}>{c.titre}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Sens
              <select className="mt-1 min-h-11 w-full rounded-lg border border-sage bg-fond px-2 text-base" data-testid="tri-sens" value={tri.sens} onChange={(e) => setTri({ ...tri, sens: e.target.value as Tri['sens'] })}>
                <option value="asc">Croissant</option>
                <option value="desc">Décroissant</option>
              </select>
            </label>
          </div>
          <ul className="space-y-2" data-testid="cartes-annee">
            {lignes.map((a) => {
              const rouge = ligneRouge(a)
              const c = carteAlbum(a)
              return (
                <li
                  key={a.id}
                  data-id={a.id}
                  data-surligne={surligne === a.id ? 'oui' : 'non'}
                  data-rouge={rouge ? 'oui' : 'non'}
                  data-carte
                  className={`rounded-lg border px-3 py-2 ${surligne === a.id ? 'ring-4 ring-ambre bg-ambre/20' : ''} ${rouge ? 'border-bordeaux bg-rose/40 text-bordeaux' : 'border-mist'} ${api ? 'cursor-pointer' : ''}`}
                  {...(api ? { role: 'button', tabIndex: 0, onClick: () => setEdition(a), onKeyDown: (e: React.KeyboardEvent) => e.key === 'Enter' && setEdition(a) } : {})}
                >
                  <p className="break-words font-semibold" data-nom>
                    <span className={`mr-2 inline-block whitespace-nowrap rounded px-2 font-titre text-sm font-extrabold tabular-nums ${a.rang === null ? 'bg-gris/50' : 'bg-mist'}`} data-testid="rang">{texteNumero(a.rang)}</span>
                    {c.titre}
                    {a.a_verifier && <span className="ml-1 text-xs font-normal text-ambre" data-testid="a-verifier">à vérifier</span>}
                  </p>
                  {c.segments.length > 0 && (
                    <p className="mt-0.5 text-sm tabular-nums">
                      {c.segments.map((g, i) => (
                        <span key={i}>
                          {i > 0 && ' \u00b7 '}
                          {g.gras ? <strong>{g.texte}</strong> : g.texte}
                        </span>
                      ))}
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      ) : (
        <table className="w-full table-fixed border-collapse text-base" data-testid="tableau-annee">
          <thead>
            <tr className="text-left">
              {colonnes.map((c) => (
                <th key={c.cle} className={`overflow-hidden border-b border-sage p-0 ${c.cle === 'rang' ? 'w-24' : ''} ${c.nombre && c.cle !== 'rang' ? 'w-24 lg:w-28' : ''} ${c.cle === 'mois' ? 'w-28 lg:w-32' : ''}`} aria-sort={tri.cle === c.cle ? (tri.sens === 'asc' ? 'ascending' : 'descending') : 'none'}>
                  <button type="button" className="min-h-11 w-full truncate whitespace-nowrap px-2 text-left font-titre text-sm font-semibold lg:text-base" onClick={() => setTri((t) => basculerTri(t, c.cle))}>
                    {c.titre}{tri.cle === c.cle ? (tri.sens === 'asc' ? ' ▲' : ' ▼') : ''}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lignes.map((a) => {
              const rouge = ligneRouge(a)
              return (
                <tr
                  key={a.id}
                  data-id={a.id}
                  data-surligne={surligne === a.id ? 'oui' : 'non'}
                  data-rouge={rouge ? 'oui' : 'non'}
                  className={`border-b border-mist ${surligne === a.id ? 'bg-ambre/30 outline outline-4 outline-ambre' : ''} ${rouge ? 'bg-rose/40 font-semibold text-bordeaux' : ''} ${api ? 'cursor-pointer hover:bg-fond-2' : ''}`}
                  {...(api ? { role: 'button', tabIndex: 0, onClick: () => setEdition(a), onKeyDown: (e: React.KeyboardEvent) => e.key === 'Enter' && setEdition(a) } : {})}
                >
                  {colonnes.map((c) => (
                    <td key={c.cle} className={`break-words px-2 py-2 align-top ${c.nombre ? 'tabular-nums' : ''}`}>
                      {c.cle === 'rang' && a.rang === null ? <span className="text-sm font-normal" data-testid="rang">non classé</span> : c.cle === 'rang' ? <span data-testid="rang">{texteCellule(a, c.cle)}</span> : texteCellule(a, c.cle)}
                      {c.cle === 'artiste' && a.a_verifier && <span className="ml-1 text-xs font-normal text-ambre" data-testid="a-verifier">à vérifier</span>}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      </>)}
      {api && edition && (
        <Edition
          ligne={edition}
          meilleurs={meilleurs}
          legers={legers}
          api={api}
          surFin={(change) => {
            setEdition(null)
            if (change) {
              charger()
              surChange()
            }
          }}
        />
      )}
    </section>
  )
}

interface PropsResultats {
  resultats: EntreeRecherche[]
  etroit: boolean
  surChoisir: (e: EntreeRecherche) => void
}

// Résultats de la recherche : cartes sous 640 px, tableau au-dessus ; le rouge suit la règle de l'écran (note > 10).
function Resultats({ resultats, etroit, surChoisir }: PropsResultats) {
  const nombre = <p className="mb-2 text-sm font-semibold" data-testid="nombre-resultats" data-total={resultats.length}>{texteTotal(resultats.length, resultats.length)}</p>
  if (resultats.length === 0) return <>{nombre}<p className="rounded-lg bg-mist/50 p-3" data-testid="aucun-resultat">Aucun album trouvé</p></>
  const verifier = (e: EntreeRecherche) => e.a_verifier && <span className="ml-1 text-xs font-normal text-ambre" data-testid="a-verifier">à vérifier</span>
  if (etroit) {
    return (
      <>
        {nombre}
        <ul className="space-y-2" data-testid="cartes-resultats">
          {resultats.map((e) => {
            const rouge = estRouge(e.note)
            return (
              <li key={e.id} data-carte data-id={e.id} data-rouge={rouge ? 'oui' : 'non'} className={`rounded-lg border ${rouge ? 'border-bordeaux bg-rose/40 text-bordeaux' : 'border-mist'}`}>
                <button type="button" className="min-h-11 w-full px-3 py-2 text-left" data-testid="resultat" onClick={() => surChoisir(e)}>
                  <span className="block break-words font-semibold" data-nom>{e.album ? `${e.artiste} \u2014 ${e.album}` : e.artiste}{verifier(e)}</span>
                  <span className="mt-0.5 block text-sm tabular-nums">
                    {detailCarteRecherche(e).map((g, i) => <span key={i}>{i > 0 && ' \u00b7 '}{g.gras ? <strong>{g.texte}</strong> : g.texte}</span>)}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </>
    )
  }
  return (
    <>
      {nombre}
      <table className="w-full table-fixed border-collapse text-base" data-testid="tableau-resultats">
        <thead>
          <tr className="text-left">
            {['Année', 'Rang', 'Artiste', 'Album', 'Note'].map((t, i) => <th key={t} className={`border-b border-sage px-2 py-3 font-titre font-semibold ${i === 0 || i === 1 || i === 4 ? 'w-20' : ''}`}>{t}</th>)}
          </tr>
        </thead>
        <tbody>
          {resultats.map((e) => {
            const rouge = estRouge(e.note)
            return (
              <tr key={e.id} data-id={e.id} data-rouge={rouge ? 'oui' : 'non'} data-testid="resultat" tabIndex={0} role="button" className={`min-h-11 cursor-pointer border-b border-mist hover:bg-fond-2 ${rouge ? 'bg-rose/40 font-semibold text-bordeaux' : ''}`} onClick={() => surChoisir(e)} onKeyDown={(ev) => ev.key === 'Enter' && surChoisir(e)}>
                <td className="px-2 py-3 align-top tabular-nums">{e.annee}</td>
                <td className="px-2 py-3 align-top tabular-nums">{e.rang ?? ''}</td>
                <td className="break-words px-2 py-3 align-top">{e.artiste}{verifier(e)}</td>
                <td className="break-words px-2 py-3 align-top">{e.album ?? ''}</td>
                <td className="px-2 py-3 align-top tabular-nums">{e.annee > 2009 ? formaterNombre(e.note, 2) : ''}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </>
  )
}

declare global {
  interface Window {
    __tempsRecherche?: number
  }
}

interface PropsEdition {
  ligne: Album
  meilleurs: Record<number, number>
  legers: AlbumLeger[]
  api: Api
  surFin: (change: boolean) => void
}

function Edition({ ligne, meilleurs, legers, api, surFin }: PropsEdition) {
  const [s, setS] = useState<Saisie>(() => saisieDepuis(ligne))
  const [message, setMessage] = useState<string | null>(null)
  const [occupe, setOccupe] = useState(false)
  const [confirmer, setConfirmer] = useState(false)

  const maj = (k: keyof Saisie) => (e: React.ChangeEvent<HTMLInputElement>) => setS({ ...s, [k]: e.target.value })

  async function recalculer(annees: number[]) {
    for (const a of annees) await api.recalculerAnnee(a)
  }

  async function enregistrer() {
    const v = valider(ligne, s, referenceDeLAnnee(meilleurs, Number(s.annee)))
    if (!v.ok) return setMessage(v.message)
    if (doublonDansAnnee(legers, ligne, v.valeur.annee)) return setMessage(messageDoublon(v.valeur.annee))
    setOccupe(true)
    setMessage(null)
    try {
      await api.modifierAlbum(ligne.id, v.valeur)
      await recalculer(anneesARecalculer(ligne, v.valeur.annee))
      surFin(true)
    } catch (e) {
      setMessage(traduireErreur(e))
      setOccupe(false)
    }
  }

  async function supprimer() {
    setOccupe(true)
    setMessage(null)
    try {
      await api.supprimerAlbum(ligne.id)
      await recalculer(anneesARecalculer(ligne, null))
      surFin(true)
    } catch (e) {
      setMessage(traduireErreur(e))
      setOccupe(false)
    }
  }

  const etiquette = 'block text-sm font-semibold'
  return (
    <div className="fixed inset-0 z-10 flex items-end justify-center bg-vert-sombre/40 sm:items-center" role="dialog" aria-modal="true" aria-label="Modifier la ligne">
      <div className="max-h-full w-full max-w-lg space-y-3 overflow-y-auto rounded-t-2xl bg-fond p-4 sm:rounded-2xl">
        <h2 className="font-titre text-xl font-extrabold">Modifier la ligne</h2>
        {message && <p className="rounded-lg bg-bordeaux/10 p-3 text-bordeaux" role="alert">{message}</p>}
        <label className={etiquette}>Titre<input className={champ} value={s.titre} onChange={maj('titre')} /></label>
        <label className={etiquette}>Artiste<input className={champ} value={s.artiste} onChange={maj('artiste')} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className={etiquette}>Année<input className={champ} inputMode="numeric" value={s.annee} onChange={maj('annee')} /></label>
          <label className={etiquette}>Mois<input className={champ} type="month" value={s.mois} onChange={maj('mois')} /></label>
          <label className={etiquette}>Cœurs<input className={champ} inputMode="numeric" value={s.coeurs} onChange={maj('coeurs')} /></label>
          <label className={etiquette}>Morceaux<input className={champ} inputMode="numeric" value={s.morceaux} onChange={maj('morceaux')} /></label>
        </div>
        {confirmer ? (
          <div className="space-y-2 rounded-lg bg-bordeaux/10 p-3">
            <p className="font-semibold">Supprimer cette ligne ?</p>
            <div className="flex gap-3">
              <button type="button" className={`${bouton} bg-bordeaux text-fond`} onClick={supprimer} disabled={occupe}>Confirmer la suppression</button>
              <button type="button" className={`${bouton} bg-mist`} onClick={() => setConfirmer(false)} disabled={occupe}>Annuler</button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-3">
            <button type="button" className={`${bouton} bg-vert-sombre text-fond`} onClick={enregistrer} disabled={occupe}>Enregistrer</button>
            <button type="button" className={`${bouton} bg-mist`} onClick={() => surFin(false)} disabled={occupe}>Annuler</button>
            <button type="button" className={`${bouton} ml-auto bg-rose text-bordeaux`} onClick={() => setConfirmer(true)} disabled={occupe}>Supprimer</button>
          </div>
        )}
      </div>
    </div>
  )
}
