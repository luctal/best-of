// BO6 : mode « Pochettes » de l'écran Année : un album à la fois, dans l'ordre du classement, au doigt, au clavier ou aux boutons.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { carteAlbum, ligneRouge, texteNumero, texteRangSur } from './anneeLogic'
import { chercherPochette, idMemorise } from './pochettesDeezer'
import { decalage, decision, estToucher, indicePourId, indicesACharger, lienDeezer, nouvelIndice, toucheNavigation, urlPochetteDeezer, type Decision } from './pochetteLogic'
import type { AlbumClasse } from './types'

interface Props {
  ordre: AlbumClasse[] // albums dans l'ordre du classement (non classés à la fin)
  total: number // nombre d'albums classés de l'année
  admin: boolean // toucher la carte ouvre la modification
  clavier: boolean // faux pendant une fenêtre de modification
  aVoir: number | null // album à afficher (résultat de recherche touché)
  surVu: () => void
  surEdition: (a: AlbumClasse) => void
}

const NEUTRE = 'neutre'
type Pochette = string | typeof NEUTRE // adresse de l'image, ou image neutre
const DUREE_SORTIE_MS = 140
const REPRISE_APRES_PANNE_MS = 10000

const sansAnimation = (): boolean => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

// File des recherches Deezer : deux à la fois ; une recherche devenue inutile (album sorti de la fenêtre) est abandonnée avant de partir.
function useFile() {
  const encours = useRef(0)
  const attente = useRef<{ id: number; utile: () => boolean; lancer: () => Promise<void> }[]>([])
  const pomper = useCallback(() => {
    while (encours.current < 2 && attente.current.length > 0) {
      const t = attente.current.shift()!
      if (!t.utile()) continue
      encours.current++
      t.lancer().finally(() => {
        encours.current--
        pomper()
      })
    }
  }, [])
  return useCallback(
    (t: { id: number; utile: () => boolean; lancer: () => Promise<void> }) => {
      attente.current.push(t)
      pomper()
    },
    [pomper],
  )
}

export function Pochettes({ ordre, total, admin, clavier, aVoir, surVu, surEdition }: Props) {
  const [indice, setIndice] = useState(0)
  const [dx, setDx] = useState(0)
  const [phase, setPhase] = useState<'repos' | 'glisse' | 'sortie' | 'entree'>('repos')
  const [pochettes, setPochettes] = useState<Record<number, Pochette>>({})
  const [identifiants, setIdentifiants] = useState<Record<number, number>>({}) // album -> id Deezer trouvé (0 = rien de sûr), gardé même si l'image échoue
  const enCours = useRef(new Set<number>()) // recherches lancées
  const pannes = useRef(new Map<number, number>()) // album -> heure de la panne
  const fenetre = useRef(new Set<number>()) // albums à charger maintenant
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null)
  const geste = useRef<{ x: number; y: number; t: number; largeur: number; horizontal: boolean | null; bouge: boolean } | null>(null)
  const enfiler = useFile()

  const n = ordre.length
  const i = Math.min(indice, Math.max(n - 1, 0))
  const album = ordre[i]

  useEffect(() => () => { if (minuteur.current) clearTimeout(minuteur.current) }, [])

  // Ouverture sur l'album d'un résultat de recherche.
  useEffect(() => {
    if (aVoir === null) return
    const k = indicePourId(ordre, aVoir)
    if (k < 0) return
    setIndice(k)
    surVu()
  }, [aVoir, ordre, surVu])

  // Pochettes de l'album affiché, des deux suivants et du précédent : jamais toute l'année.
  useEffect(() => {
    const voulus = indicesACharger(i, n).map((k) => ordre[k])
    fenetre.current = new Set(voulus.map((a) => a.id))
    const fixer = (id: number, p: Pochette, idDeezer?: number) => {
      setPochettes((m) => (m[id] === p ? m : { ...m, [id]: p }))
      if (idDeezer !== undefined) setIdentifiants((m) => (m[id] === idDeezer ? m : { ...m, [id]: idDeezer }))
    }
    for (const a of voulus) {
      if (pochettes[a.id] !== undefined || enCours.current.has(a.id)) continue
      if (a.deezer_album_id !== null) { fixer(a.id, urlPochetteDeezer(a.deezer_album_id), a.deezer_album_id); continue }
      if (!a.album) { fixer(a.id, NEUTRE); continue } // sans titre : rien à chercher
      const panne = pannes.current.get(a.id)
      if (panne !== undefined && Date.now() - panne < REPRISE_APRES_PANNE_MS) { fixer(a.id, NEUTRE); continue }
      const connu = idMemorise(a.artiste, a.album)
      if (connu !== undefined) { fixer(a.id, connu === 0 ? NEUTRE : urlPochetteDeezer(connu), connu); continue }
      enCours.current.add(a.id)
      enfiler({
        id: a.id,
        utile: () => { const ok = fenetre.current.has(a.id); if (!ok) enCours.current.delete(a.id); return ok },
        lancer: async () => {
          try {
            const id = await chercherPochette(a.artiste, a.album!)
            fixer(a.id, id === null ? NEUTRE : urlPochetteDeezer(id), id === null ? 0 : id)
          } catch {
            pannes.current.set(a.id, Date.now()) // Deezer en panne : image neutre, la navigation continue
            fixer(a.id, NEUTRE)
          } finally {
            enCours.current.delete(a.id)
          }
        },
      })
    }
  }, [i, n, ordre, pochettes, enfiler])

  // Les images voisines sont téléchargées d'avance (sans rien afficher).
  useEffect(() => {
    for (const k of indicesACharger(i, n)) {
      const p = pochettes[ordre[k].id]
      if (p && p !== NEUTRE) new Image().src = p
    }
  }, [i, n, ordre, pochettes])

  const aller = useCallback(
    (d: Decision, sensDoigt = 0) => {
      if (phase !== 'repos' && phase !== 'glisse') return
      const cible = nouvelIndice(d, i)
      if (d === 'retour' || cible < 0 || cible >= n) {
        setPhase('repos')
        setDx(0)
        return
      }
      const largeur = geste.current?.largeur ?? 320
      const sens = sensDoigt !== 0 ? sensDoigt : d === 'suivant' ? -1 : 1 // suivant : la carte part vers la gauche
      if (sansAnimation()) {
        setIndice(cible)
        setDx(0)
        setPhase('repos')
        return
      }
      setPhase('sortie')
      setDx(sens * largeur * 1.2)
      minuteur.current = setTimeout(() => {
        setIndice(cible)
        setDx(0)
        setPhase('entree')
        minuteur.current = setTimeout(() => setPhase('repos'), DUREE_SORTIE_MS)
      }, DUREE_SORTIE_MS)
    },
    [phase, i, n],
  )

  // Clavier : flèche droite = suivant, flèche gauche = précédent.
  useEffect(() => {
    if (!clavier) return
    const cle = (e: KeyboardEvent) => {
      const t = e.target instanceof HTMLElement ? e.target : null
      const d = toucheNavigation(e.key, t ? { balise: t.tagName, editable: t.isContentEditable } : null, e.ctrlKey || e.metaKey || e.altKey || e.shiftKey)
      if (d) { e.preventDefault(); aller(d) }
    }
    window.addEventListener('keydown', cle)
    return () => window.removeEventListener('keydown', cle)
  }, [clavier, aller])

  function debut(e: React.PointerEvent<HTMLDivElement>) {
    if (phase !== 'repos' || (e.pointerType === 'mouse' && e.button !== 0)) return
    geste.current = { x: e.clientX, y: e.clientY, t: performance.now(), largeur: e.currentTarget.getBoundingClientRect().width, horizontal: null, bouge: false }
  }
  function mouvement(e: React.PointerEvent<HTMLDivElement>) {
    const g = geste.current
    if (!g) return
    const ddx = e.clientX - g.x
    const ddy = e.clientY - g.y
    if (g.horizontal === null && Math.hypot(ddx, ddy) > 6) {
      g.horizontal = Math.abs(ddx) > Math.abs(ddy)
      if (g.horizontal) { try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* sans effet */ } }
    }
    if (g.horizontal !== true) return
    g.bouge = true
    setPhase('glisse')
    setDx(decalage(ddx, i, n))
  }
  function fin(e: React.PointerEvent<HTMLDivElement>) {
    const g = geste.current
    if (!g) return
    const ddx = e.clientX - g.x
    const ddy = e.clientY - g.y
    const d = decision({ dx: ddx, dy: ddy, dureeMs: performance.now() - g.t, largeur: g.largeur, indice: i, total: n })
    if (!estToucher(ddx, ddy)) g.bouge = true // plus de « clic » après un balayage
    if (g.horizontal === true) aller(d, d === 'retour' ? 0 : ddx < 0 ? -1 : 1)
    else { setPhase('repos'); setDx(0) }
    // le clic qui suit un balayage est ignoré par surClic
    if (g.bouge) dernierBalayage.current = performance.now()
    geste.current = null
  }
  function surClicDeezer(e: React.MouseEvent) {
    e.stopPropagation() // n'ouvre jamais la modification
    if (performance.now() - dernierBalayage.current < 200) e.preventDefault() // un balayage parti du logo n'ouvre pas Deezer
  }
  function annule() {
    geste.current = null
    setPhase('repos')
    setDx(0)
  }
  const dernierBalayage = useRef(-Infinity)
  function surClic() {
    if (performance.now() - dernierBalayage.current < 200) return // un balayage n'ouvre jamais la modification
    if (admin && album) surEdition(album)
  }

  const c = useMemo(() => (album ? carteAlbum(album) : null), [album])
  if (!album || !c) return <p data-testid="aucun-album">Aucun album</p>

  const rouge = ligneRouge(album)
  const lien = lienDeezer(album.artiste, album.album, album.deezer_album_id ?? identifiants[album.id])
  const p = pochettes[album.id]
  const anime = phase !== 'glisse' && !sansAnimation()
  const style: React.CSSProperties = {
    transform: `translateX(${dx}px) rotate(${dx / 25}deg)`,
    transition: anime ? `transform ${DUREE_SORTIE_MS}ms ease-out, opacity ${DUREE_SORTIE_MS}ms ease-out` : 'none',
    opacity: phase === 'sortie' ? 0.2 : 1,
    touchAction: 'pan-y',
  }

  return (
    <div data-testid="pochettes" className="flex flex-col items-center gap-3">
      <div
        data-testid="carte-pochette"
        data-id={album.id}
        data-indice={i}
        data-rang={album.rang ?? ''}
        data-rouge={rouge ? 'oui' : 'non'}
        data-carte
        className={`w-full max-w-sm select-none rounded-xl border p-3 ${rouge ? 'border-bordeaux bg-rose/40 text-bordeaux' : 'border-mist'} ${admin ? 'cursor-pointer' : ''}`}
        style={style}
        onPointerDown={debut}
        onPointerMove={mouvement}
        onPointerUp={fin}
        onPointerCancel={annule}
        onClick={surClic}
        {...(admin ? { role: 'button', tabIndex: 0, onKeyDown: (e: React.KeyboardEvent) => e.key === 'Enter' && surEdition(album) } : {})}
      >
        <div className="mx-auto" style={{ width: 'min(100%, 17rem, 30vh)' }}>
          {p !== undefined && p !== NEUTRE ? (
            <img
              key={album.id}
              src={p}
              alt={`Pochette : ${album.album ? `${album.artiste} — ${album.album}` : album.artiste}`}
              data-testid="pochette-image"
              data-album={album.id}
              draggable={false}
              className="aspect-square w-full rounded-lg object-cover"
              onError={() => setPochettes((m) => ({ ...m, [album.id]: NEUTRE }))}
            />
          ) : (
            <PochetteNeutre artiste={album.artiste} album={album.album} chargement={p === undefined} />
          )}
        </div>
        <div className="relative mt-2">
          <p className="text-center font-titre text-2xl font-extrabold tabular-nums" data-testid="rang-pochette" aria-live="polite">
            {total > 0 && album.rang !== null ? texteRangSur(album.rang, total) : texteNumero(album.rang)}
          </p>
          <a
            href={lien.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={lien.libelle}
            title={lien.libelle}
            data-testid="lien-deezer"
            data-identifie={lien.identifie ? 'oui' : 'non'}
            draggable={false}
            onClick={surClicDeezer}
            className="absolute right-0 top-1/2 flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-lg px-1 text-xs font-bold underline"
          >
            Deezer
          </a>
        </div>
        <p className="mt-1 break-words text-center text-lg font-semibold leading-tight" data-nom data-testid="artiste-pochette">
          {album.artiste}
          {album.a_verifier && <span className="ml-1 text-xs font-normal text-ambre" data-testid="a-verifier">à vérifier</span>}
        </p>
        {album.album && <p className="break-words text-center leading-tight" data-nom data-testid="album-pochette">{album.album}</p>}
        {c.segments.length > 0 && (
          <p className="mt-1 text-center text-sm tabular-nums" data-testid="infos-pochette">
            {c.segments.map((g, k) => <span key={k}>{k > 0 && ' \u00b7 '}{g.gras ? <strong>{g.texte}</strong> : g.texte}</span>)}
          </p>
        )}
      </div>
      <div className="flex w-full max-w-sm gap-3">
        <button type="button" className="min-h-11 min-w-11 flex-1 rounded-xl bg-mist px-4 font-titre font-semibold disabled:opacity-40" data-testid="precedent" disabled={i <= 0 || phase === 'sortie'} onClick={() => aller('precedent')}>Précédent</button>
        <button type="button" className="min-h-11 min-w-11 flex-1 rounded-xl bg-vert-sombre px-4 font-titre font-semibold text-fond disabled:opacity-40" data-testid="suivant" disabled={i >= n - 1 || phase === 'sortie'} onClick={() => aller('suivant')}>Suivant</button>
      </div>
    </div>
  )
}

// Image neutre dessinée par l'appli, aux couleurs de la charte ; aussi pendant le chargement et quand Deezer ne répond pas.
function PochetteNeutre({ artiste, album, chargement }: { artiste: string; album: string | null; chargement: boolean }) {
  return (
    <div data-testid="pochette-neutre" data-chargement={chargement ? 'oui' : 'non'} className="relative flex aspect-square w-full flex-col items-center justify-center overflow-hidden rounded-lg bg-moss p-3 text-center text-fond">
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <circle cx="50" cy="50" r="46" className="fill-none stroke-sage" strokeWidth="1" />
        <circle cx="50" cy="50" r="36" className="fill-none stroke-sage" strokeWidth="0.6" />
        <circle cx="50" cy="50" r="26" className="fill-none stroke-sage" strokeWidth="0.6" />
        <circle cx="50" cy="50" r="6" className="fill-sage" />
      </svg>
      <span className="relative line-clamp-3 break-words font-titre text-xl font-extrabold leading-tight">{artiste}</span>
      {album && <span className="relative mt-1 line-clamp-2 break-words text-base leading-tight">{album}</span>}
    </div>
  )
}
