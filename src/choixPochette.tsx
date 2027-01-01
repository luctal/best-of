// BO12 partie 2 : « Choisir la pochette » (mode admin). Fenêtre plein écran : recherche Deezer, lien collé, confirmation, écriture par la fonction de la base.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Api } from './adminApi'
import {
  CLE_CHOIX_EN_COURS, corrigerNomParDefaut, doublonDeezer, ecrireChoixEnCours, erreurChoix, estAnneeAvecAnterieur, libelleMorceaux, libelleType, lireLienDeezer, memeNom,
  messageDoublonDeezer, MSG_LIEN_COURT, MSG_LIEN_INCONNU, MSG_PRESSE_PAPIERS, ordonnerResultats, phraseRecherche, tentativesDeRecherche, texteInitial, type OrigineChoix, type Surcharge, type Tentative,
} from './choixPochetteLogic'
import { albumDeLaPiste, chercherAlbumsChoix, lireAlbumChoix, lireFichesChoix, type AlbumDeezer } from './deezer'
import { MSG_DEEZER, traduireErreur } from './erreursLogic'
import { resoudreLienCourt } from './lienCourt'
import { detecterAppareil, lienDeezer, urlPochetteDeezer } from './pochetteLogic'
import type { AlbumLeger } from './types'

const APPAREIL = detecterAppareil(typeof navigator === 'undefined' ? {} : navigator)
const champ = 'min-h-11 w-full rounded-lg border border-sage bg-fond px-3 text-base'
const bouton = 'min-h-11 rounded-xl px-4 font-titre font-semibold disabled:opacity-50'
const vignette = (id: number) => `https://api.deezer.com/album/${id}/image?size=medium`

export interface LigneChoix {
  id: number
  artiste: string
  album: string | null
  deezer_album_id: number | null
}

interface Props {
  ligne: LigneChoix
  annee: number | null // année du classement : 2006-2010, les albums sortis cette année-là ou l'année d'avant passent d'abord
  legers: AlbumLeger[]
  api: Api
  origine: OrigineChoix
  surFin: (resultat: Surcharge | null) => void // null : fermé sans rien changer
}

export function ChoixPochette({ ligne, annee, legers, api, origine, surFin }: Props) {
  const [saisie, setSaisie] = useState(() => texteInitial(ligne.artiste, ligne.album))
  const [requete, setRequete] = useState(saisie)
  const [libre, setLibre] = useState(false) // le texte a été modifié à la main : une seule recherche, sans repli
  const [resultats, setResultats] = useState<AlbumDeezer[]>([])
  const [lus, setLus] = useState(0)
  const [total, setTotal] = useState(0)
  const [affichee, setAffichee] = useState<Tentative | null>(null)
  const [chargement, setChargement] = useState(true)
  const [suite, setSuite] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const [fiches, setFiches] = useState<Record<number, AlbumDeezer>>({})
  const [lectureFinie, setLectureFinie] = useState(0)
  const [message, setMessage] = useState<string | null>(null)
  const [manuel, setManuel] = useState(false)
  const [lecture, setLecture] = useState(false)
  const [cand, setCand] = useState<AlbumDeezer | null>(null)
  const [corriger, setCorriger] = useState(false)
  const [occupe, setOccupe] = useState(false)
  const vivant = useRef(true)

  // La fenêtre est retenue sur l'appareil : si la page se recharge pendant un aller-retour dans l'appli Deezer, elle se rouvre sur le même album.
  useEffect(() => {
    try { localStorage.setItem(CLE_CHOIX_EN_COURS, ecrireChoixEnCours({ id: ligne.id, origine })) } catch { /* stockage indisponible */ }
    return () => { vivant.current = false }
  }, [ligne.id, origine])

  function oublier() {
    try { localStorage.removeItem(CLE_CHOIX_EN_COURS) } catch { /* stockage indisponible */ }
  }
  function fermer(r: Surcharge | null) {
    oublier()
    surFin(r)
  }

  // Le texte modifié à la main relance la recherche après une courte attente.
  useEffect(() => {
    if (!libre) return
    const t = setTimeout(() => setRequete(saisie), 450)
    return () => clearTimeout(t)
  }, [saisie, libre])

  // Recherche. Texte prérempli : « artiste titre », puis titre seul, puis artiste seul si rien ne sort ; on dit laquelle est affichée.
  useEffect(() => {
    let annule = false
    const tentatives: Tentative[] = libre ? [{ requete: requete.trim(), nom: 'artiste et titre' }] : tentativesDeRecherche(ligne.artiste, ligne.album)
    setErreur(null)
    setResultats([])
    setLus(0)
    setTotal(0)
    setFiches({})
    setLectureFinie(0)
    if (tentatives.length === 0 || tentatives[0].requete === '') {
      setAffichee(null)
      setChargement(false)
      return
    }
    setChargement(true)
    ;(async () => {
      try {
        for (let k = 0; k < tentatives.length; k++) {
          const t = tentatives[k]
          const r = await chercherAlbumsChoix(t.requete, 0)
          if (annule) return
          if (r.albums.length > 0 || k === tentatives.length - 1) {
            setAffichee(t)
            setResultats(r.albums)
            setLus(r.lus)
            setTotal(r.total)
            return
          }
        }
      } catch {
        if (!annule) setErreur(MSG_DEEZER)
      } finally {
        if (!annule) setChargement(false)
      }
    })()
    return () => { annule = true }
  }, [requete, libre, ligne.artiste, ligne.album])

  // Année et nombre de morceaux : fiches lues quatre à la fois, l'affichage n'attend pas.
  useEffect(() => {
    const manquants = resultats.map((r) => r.id).filter((id) => fiches[id] === undefined)
    if (manquants.length === 0) { setLectureFinie(resultats.length); return }
    let annule = false
    lireFichesChoix(manquants, (f) => setFiches((m) => ({ ...m, [f.id]: f })), () => annule).then(() => { if (!annule) setLectureFinie(resultats.length) })
    return () => { annule = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultats])

  async function afficherLaSuite() {
    if (!affichee) return
    setSuite(true)
    setErreur(null)
    try {
      const r = await chercherAlbumsChoix(affichee.requete, lus)
      setResultats((l) => [...l, ...r.albums.filter((a) => !l.some((x) => x.id === a.id))])
      setLus((n) => n + r.lus)
      setTotal(r.total)
    } catch {
      setErreur(MSG_DEEZER)
    } finally {
      setSuite(false)
    }
  }

  const affiches = useMemo(() => {
    const items = resultats.map((r) => {
      const f = fiches[r.id]
      return { ...r, annee: f?.annee ?? null, nbTracks: f?.nbTracks ?? r.nbTracks, recordType: f?.recordType || r.recordType }
    })
    // l'ordre ne change qu'une fois toutes les fiches lues : rien ne saute sous le doigt pendant la lecture
    return estAnneeAvecAnterieur(annee) && lectureFinie >= resultats.length ? ordonnerResultats(items, annee) : items.map((r) => ({ ...r, prioritaire: false }))
  }, [resultats, fiches, annee, lectureFinie])

  function proposer(a: AlbumDeezer) {
    setMessage(null)
    setCand(a)
    setCorriger(corrigerNomParDefaut(ligne.album))
  }

  async function traiter(texte: string) {
    setMessage(null)
    const l = lireLienDeezer(texte)
    if (l.genre === 'aucun') { setMessage(MSG_LIEN_INCONNU); return }
    setLecture(true)
    try {
      let idAlbum: number | null = null
      if (l.genre === 'album') idAlbum = l.id
      else if (l.genre === 'piste') idAlbum = await albumDeLaPiste(l.id)
      else {
        const c = await resoudreLienCourt(l.url)
        if (c === null) { setMessage(MSG_LIEN_COURT); return }
        idAlbum = c.genre === 'album' ? c.id : await albumDeLaPiste(c.id)
      }
      if (idAlbum === null) { setMessage("Deezer ne connaît pas cet album."); return }
      const f = await lireAlbumChoix(idAlbum)
      if (f === null) { setMessage("Deezer ne connaît pas cet album."); return }
      proposer(f)
    } catch (e) {
      setMessage(traduireErreur(e))
    } finally {
      if (vivant.current) setLecture(false)
    }
  }

  async function coller() {
    setMessage(null)
    let texte = ''
    try {
      texte = await navigator.clipboard.readText()
    } catch {
      setManuel(true)
      setMessage(MSG_PRESSE_PAPIERS)
      return
    }
    if (texte.trim() === '') { setManuel(true); setMessage('Le presse-papiers est vide : copie le lien dans Deezer, ou colle-le dans le champ ci-dessous.'); return }
    await traiter(texte)
  }

  function surChampLien(t: string) {
    if (t.trim() === '') { setMessage(null); return }
    void traiter(t)
  }

  const doublon = cand ? doublonDeezer(legers, ligne.id, cand.id) : null

  async function valider() {
    if (!cand) return
    if (doublon) { setMessage(messageDoublonDeezer(doublon)); return }
    setOccupe(true)
    setMessage(null)
    try {
      const noms = corriger ? { artiste: cand.artiste, album: cand.titre } : null
      await api.choisirAlbumDeezer(ligne.id, cand.id, noms)
      fermer({ deezer_album_id: cand.id, ...(noms && noms.artiste.trim() ? { artiste: noms.artiste.trim() } : {}), ...(noms && noms.album.trim() ? { album: noms.album.trim() } : {}) })
    } catch (e) {
      setMessage(erreurChoix(e) ?? traduireErreur(e))
      setOccupe(false)
    }
  }

  async function retirer() {
    setOccupe(true)
    setMessage(null)
    try {
      await api.choisirAlbumDeezer(ligne.id, null, null)
      fermer({ deezer_album_id: null })
    } catch (e) {
      setMessage(erreurChoix(e) ?? traduireErreur(e))
      setOccupe(false)
    }
  }

  const nomCourant = ligne.album ? `${ligne.artiste} — ${ligne.album}` : ligne.artiste
  const lienApp = lienDeezer(saisie.trim() || ligne.artiste, null, null, APPAREIL)

  return (
    <div className="fixed inset-0 z-20 flex flex-col bg-fond" style={{ height: '100dvh' }} role="dialog" aria-modal="true" aria-label="Choisir la pochette" data-testid="choix-pochette">
      {cand ? (
        <div className="flex-1 space-y-3 overflow-y-auto p-3" data-testid="confirmation-pochette">
          <h2 className="font-titre text-xl font-extrabold">Cette pochette ?</h2>
          {message && <p className="rounded-lg bg-bordeaux/10 p-3 text-bordeaux" role="alert" data-testid="message-choix">{message}</p>}
          {doublon && !message && <p className="rounded-lg bg-bordeaux/10 p-3 text-bordeaux" role="alert" data-testid="message-doublon">{messageDoublonDeezer(doublon)}</p>}
          <div className="mx-auto" style={{ width: 'min(100%, 22rem, 42vh)' }}>
            <img src={urlPochetteDeezer(cand.id)} alt={`Pochette : ${cand.artiste} — ${cand.titre}`} data-testid="pochette-confirmation" className="aspect-square w-full rounded-lg object-cover" />
          </div>
          <div className="text-center">
            <p className="text-lg font-semibold leading-tight">{cand.artiste}</p>
            <p className="leading-tight">{cand.titre}</p>
            <p className="text-sm text-vert-sombre/80" data-testid="infos-confirmation">
              {[cand.annee ?? fiches[cand.id]?.annee ?? null, libelleMorceaux(cand.nbTracks), libelleType(cand.recordType)].filter((x) => x !== null).join(' · ')}
            </p>
          </div>
          <label className="flex min-h-11 items-start gap-3 rounded-lg border border-mist p-3">
            <input type="checkbox" className="mt-1 h-6 w-6 shrink-0" checked={corriger} onChange={(e) => setCorriger(e.target.checked)} data-testid="corriger-nom" />
            <span className="text-sm">
              <span className="block font-semibold">Corriger aussi le nom</span>
              <span className="block" data-testid="nom-actuel">Actuel : {nomCourant}{ligne.album ? '' : ' (titre manquant)'}</span>
              <span className="block" data-testid="nom-deezer">Deezer : {cand.artiste} — {cand.titre}{memeNom(ligne.artiste, cand.artiste) && memeNom(ligne.album, cand.titre) ? ' (identique)' : ''}</span>
            </span>
          </label>
          <div className="flex gap-3">
            <button type="button" className={`${bouton} flex-1 bg-vert-sombre text-fond`} onClick={valider} disabled={occupe} data-testid="valider-choix">Valider</button>
            <button type="button" className={`${bouton} flex-1 bg-mist`} onClick={() => { setCand(null); setMessage(null) }} disabled={occupe} data-testid="annuler-choix">Annuler</button>
          </div>
        </div>
      ) : (
        <>
          <div className="space-y-2 border-b border-mist p-3">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <h2 className="font-titre text-lg font-extrabold leading-tight">Choisir la pochette</h2>
                <p className="truncate text-sm" data-testid="nom-ligne">{nomCourant}</p>
              </div>
              <button type="button" className={`${bouton} bg-mist`} onClick={() => fermer(null)} data-testid="fermer-choix">Fermer</button>
            </div>
            <input
              className={champ}
              value={saisie}
              onChange={(e) => { setSaisie(e.target.value); setLibre(true) }}
              placeholder="artiste album"
              aria-label="Recherche Deezer"
              data-testid="recherche-choix"
              enterKeyHint="search"
            />
            <div className="flex gap-2">
              <button type="button" className={`${bouton} min-h-14 flex-1 bg-vert-sombre text-fond`} onClick={coller} disabled={lecture} data-testid="coller-lien">{lecture ? 'Lecture…' : 'Coller le lien'}</button>
              <a
                href={lienApp.href}
                {...(lienApp.nouvelOnglet ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                data-testid="chercher-appli"
                className={`${bouton} flex min-h-14 flex-1 items-center justify-center bg-mist text-center text-sm no-underline`}
              >
                Chercher dans l&apos;appli Deezer
              </a>
            </div>
            {manuel && (
              <label className="block text-sm font-semibold">
                Colle le lien ici
                <textarea className={`${champ} py-2`} rows={2} onChange={(e) => surChampLien(e.target.value)} data-testid="champ-lien" placeholder="https://www.deezer.com/album/…" />
              </label>
            )}
            {message && <p className="rounded-lg bg-bordeaux/10 p-2 text-sm text-bordeaux" role="alert" data-testid="message-choix">{message}</p>}
            {ligne.deezer_album_id !== null && (
              <button type="button" className={`${bouton} w-full bg-rose text-bordeaux`} onClick={retirer} disabled={occupe} data-testid="retirer-choix">Retirer ce choix</button>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-3" data-testid="liste-choix">
            {chargement && <p className="text-sm" data-testid="chargement-choix">Recherche sur Deezer…</p>}
            {erreur && <p className="rounded-lg bg-bordeaux/10 p-3 text-bordeaux" role="alert" data-testid="erreur-deezer">{erreur}</p>}
            {!chargement && !erreur && affichee && <p className="mb-2 text-sm" data-testid="phrase-recherche">{phraseRecherche(affichee, libre)}</p>}
            {!chargement && !erreur && affichee && resultats.length === 0 && <p className="text-sm" data-testid="aucun-resultat">Aucun album trouvé. Change le texte, ou cherche dans l&apos;appli Deezer puis colle le lien.</p>}
            <ul className="space-y-2">
              {affiches.map((a) => (
                <li key={a.id}>
                  <button type="button" className="flex min-h-16 w-full items-center gap-3 rounded-xl border border-mist p-2 text-left active:bg-mist/70" onClick={() => proposer(a)} data-testid="resultat-choix" data-id={a.id} data-prioritaire={a.prioritaire ? 'oui' : 'non'}>
                    <img src={vignette(a.id)} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-md bg-mist object-cover" draggable={false} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold leading-tight">{a.titre}</span>
                      <span className="block truncate text-sm leading-tight">{a.artiste}</span>
                      <span className="block text-xs tabular-nums text-vert-sombre/80" data-testid="infos-resultat">
                        {a.annee ?? '…'} · {libelleMorceaux(a.nbTracks)} · {libelleType(a.recordType)}
                      </span>
                      {a.prioritaire && <span className="mt-0.5 inline-block rounded bg-ambre/30 px-1.5 text-xs font-semibold" data-testid="marque-annee">Sorti en {a.annee} — à voir d&apos;abord</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {lus < total && resultats.length > 0 && (
              <button type="button" className={`${bouton} mt-3 w-full bg-mist`} onClick={afficherLaSuite} disabled={suite} data-testid="afficher-suite">{suite ? 'Lecture…' : 'Afficher la suite'}</button>
            )}
          </div>
        </>
      )}
    </div>
  )
}
