// Appels Deezer en JSONP (api.deezer.com n'envoie pas d'en-têtes CORS). Impur : DOM et réseau. Lecture seule.
import { enParallele } from './parallele'
import type { Candidat } from './morceauxLogic'
import { coeurDepuisDeezer, titreDepuisDeezer, type CoeurBrut, type CoeurDeezer, type LectureDeezer, type PisteBrute, type TitreDeezer } from './ecouteLogic'

export const PLAYLIST_ECOUTE = '10292262522'
export const PROFIL_COEURS = '2365945224'

let compteurCb = 0

function jsonp<T>(url: string, delaiMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const nom = `bestofCb${compteurCb++}`
    const w = window as unknown as Record<string, unknown>
    const script = document.createElement('script')
    const fin = () => {
      clearTimeout(minuteur)
      delete w[nom]
      script.remove()
    }
    const minuteur = setTimeout(() => {
      fin()
      reject(new Error('timeout'))
    }, delaiMs)
    w[nom] = (d: T) => {
      fin()
      resolve(d)
    }
    script.onerror = () => {
      fin()
      reject(new Error('script error'))
    }
    script.src = `${url}${url.includes('?') ? '&' : '?'}output=jsonp&callback=${nom}`
    document.head.appendChild(script)
  })
}

interface Reponse<T> {
  data?: T[]
  next?: string
  total?: number
  error?: { code?: number; message?: string }
}

const PAUSE_QUOTA_MS = 1500

// Un appel ; le quota de Deezer (code 4) est attendu puis réessayé. Une autre erreur Deezer est levée.
async function appeler<T>(url: string, delaiMs = 30000): Promise<T & { error?: { code?: number; message?: string } }> {
  for (let essai = 0; essai < 5; essai++) {
    const r = await jsonp<T & { error?: { code?: number; message?: string } }>(url, delaiMs)
    if (r.error?.code === 4) {
      await new Promise((ok) => setTimeout(ok, PAUSE_QUOTA_MS))
      continue
    }
    return r
  }
  throw new Error('timeout')
}

async function pages<T>(url0: string, surPage?: (n: number) => void): Promise<{ elements: T[]; total: number | null }> {
  const elements: T[] = []
  let total: number | null = null
  let url: string | undefined = url0
  for (let page = 0; url && page < 100; page++) {
    const r: Reponse<T> = await appeler<Reponse<T>>(url)
    if (r.error || !Array.isArray(r.data)) throw new Error(r.error?.message ?? 'Deezer a refusé la lecture.')
    elements.push(...r.data)
    if (typeof r.total === 'number') total = r.total
    surPage?.(elements.length)
    url = r.next
  }
  return { elements, total }
}

// Toute la playlist : nombre de titres lus et titres avec album.
export async function lirePlaylistTitres(id: string, surPage?: (n: number) => void): Promise<{ lus: number; titres: TitreDeezer[] }> {
  const { elements } = await pages<PisteBrute>(`https://api.deezer.com/playlist/${id}/tracks?limit=100`, surPage)
  const titres: TitreDeezer[] = []
  for (const brute of elements) {
    const t = titreDepuisDeezer(brute)
    if (t) titres.push(t)
  }
  return { lus: elements.length, titres }
}

// Tous les cœurs du profil public (identifiant, titre et artiste de chaque titre aimé).
export async function lireCoeurs(profil: string, surPage?: (n: number) => void): Promise<{ coeurs: CoeurDeezer[]; total: number | null }> {
  const { elements, total } = await pages<CoeurBrut>(`https://api.deezer.com/user/${profil}/tracks?limit=1000`, surPage)
  const vus = new Set<number>()
  const coeurs: CoeurDeezer[] = []
  for (const e of elements) {
    const c = coeurDepuisDeezer(e)
    if (c && !vus.has(c.id)) {
      vus.add(c.id)
      coeurs.push(c)
    }
  }
  return { coeurs, total }
}

// Lecture complète : playlist puis cœurs (jamais en cache : chaque appel relit Deezer).
export async function lireEcoute(surEtape?: (texte: string) => void): Promise<LectureDeezer & { coeursLus: number }> {
  surEtape?.('Lecture de la playlist…')
  const pl = await lirePlaylistTitres(PLAYLIST_ECOUTE, (n) => surEtape?.(`Lecture de la playlist : ${n} titres…`))
  surEtape?.('Lecture des cœurs…')
  const c = await lireCoeurs(PROFIL_COEURS, (n) => surEtape?.(`Lecture des cœurs : ${n}…`))
  return { lus: pl.lus, titres: pl.titres, coeurs: c.coeurs, coeursLus: c.coeurs.length }
}

// Seul nb_tracks est lu : il sert à signaler un écart avec la playlist (l'année ne vient jamais de Deezer).
export interface FicheAlbum {
  nbTracks: number | null
}

async function ficheAlbum(albumId: number): Promise<FicheAlbum> {
  try {
    const r = await appeler<{ nb_tracks?: number }>(`https://api.deezer.com/album/${albumId}`, 8000)
    if (r.error) return { nbTracks: null }
    return { nbTracks: typeof r.nb_tracks === 'number' ? r.nb_tracks : null }
  } catch {
    return { nbTracks: null }
  }
}

// Au plus 4 appels à la fois.
export async function lireFichesAlbums(ids: readonly number[], surAvance?: (fait: number, total: number) => void): Promise<Map<number, FicheAlbum>> {
  let fait = 0
  const fiches = await enParallele(ids, 4, async (id) => {
    const f = await ficheAlbum(id)
    surAvance?.(++fait, ids.length)
    return f
  })
  return new Map(ids.map((id, i) => [id, fiches[i]]))
}

// BO6 : candidats d'une recherche d'album (pochettes). Lecture seule ; une panne de Deezer lève une erreur (rien n'est alors mémorisé).
export async function chercherAlbumsDeezer(requete: string): Promise<Candidat[]> {
  const r = await appeler<Reponse<Record<string, unknown>>>(`https://api.deezer.com/search/album?q=${encodeURIComponent(requete)}&limit=25`, 8000)
  if (r.error || !Array.isArray(r.data)) throw new Error(r.error?.message ?? 'Deezer a refusé la lecture.')
  return r.data.map((a) => ({
    id: Number(a.id),
    titre: String(a.title ?? ''),
    artiste: String((a.artist as { name?: string } | undefined)?.name ?? ''),
    nbTracks: typeof a.nb_tracks === 'number' ? a.nb_tracks : null,
    recordType: String(a.record_type ?? ''),
    releaseDate: '',
  }))
}

// ---- BO12 partie 2 : choisir la pochette à la main. Lecture seule. ----
export interface AlbumDeezer {
  id: number
  titre: string
  artiste: string
  nbTracks: number | null
  recordType: string
  annee: number | null // connue seulement par la fiche de l'album
}

// Une page de résultats (20 au plus) ; `index` = nombre de résultats déjà lus. Une panne lève une erreur.
export async function chercherAlbumsChoix(requete: string, index: number, taille = 20): Promise<{ albums: AlbumDeezer[]; total: number; lus: number }> {
  const r = await appeler<Reponse<Record<string, unknown>>>(`https://api.deezer.com/search/album?q=${encodeURIComponent(requete)}&limit=${taille}&index=${index}`, 8000)
  if (r.error || !Array.isArray(r.data)) throw new Error(r.error?.message ?? 'Deezer a refusé la lecture.')
  const albums = r.data.map((a) => ({
    id: Number(a.id),
    titre: String(a.title ?? ''),
    artiste: String((a.artist as { name?: string } | undefined)?.name ?? ''),
    nbTracks: typeof a.nb_tracks === 'number' ? a.nb_tracks : null,
    recordType: String(a.record_type ?? ''),
    annee: null,
  }))
  return { albums, total: typeof r.total === 'number' ? r.total : index + albums.length, lus: r.data.length }
}

// Fiche d'un album : année, nombre de morceaux, type. null = Deezer ne connaît pas cet album ; une panne lève une erreur.
export async function lireAlbumChoix(id: number): Promise<AlbumDeezer | null> {
  const r = await appeler<Record<string, unknown>>(`https://api.deezer.com/album/${id}`, 8000)
  if (r.error || typeof r.id !== 'number') {
    if (r.error && (r.error as { code?: number }).code !== 800 && (r.error as { type?: string }).type !== 'DataException') throw new Error(String((r.error as { message?: string }).message ?? 'Deezer a refusé la lecture.'))
    return null
  }
  const date = typeof r.release_date === 'string' ? r.release_date : ''
  return {
    id: r.id,
    titre: String(r.title ?? ''),
    artiste: String((r.artist as { name?: string } | undefined)?.name ?? ''),
    nbTracks: typeof r.nb_tracks === 'number' ? r.nb_tracks : null,
    recordType: String(r.record_type ?? ''),
    annee: /^(\d{4})/.test(date) ? Number(date.slice(0, 4)) : null,
  }
}

// Lien de piste : l'album de cette piste. null = piste inconnue.
export async function albumDeLaPiste(idPiste: number): Promise<number | null> {
  const r = await appeler<Record<string, unknown>>(`https://api.deezer.com/track/${idPiste}`, 8000)
  const id = (r.album as { id?: number } | undefined)?.id
  return typeof id === 'number' ? id : null
}

// Quatre lectures de fiches à la fois au plus, pour toute la page (une nouvelle recherche ne s'ajoute pas aux lectures en cours) : une place est passée de main en main.
const PLACES_FICHES = 4
let fichesActives = 0
const fichesEnAttente: (() => void)[] = []
async function avecPlace<T>(f: () => Promise<T>): Promise<T> {
  if (fichesActives >= PLACES_FICHES) await new Promise<void>((ok) => fichesEnAttente.push(ok))
  else fichesActives++
  try {
    return await f()
  } finally {
    const suivant = fichesEnAttente.shift()
    if (suivant) suivant()
    else fichesActives--
  }
}

// Fiches lues sans bloquer l'affichage : chacune est rendue dès qu'elle arrive ; une fiche devenue inutile (nouvelle recherche) n'est pas lue ; une fiche illisible est ignorée.
export async function lireFichesChoix(ids: readonly number[], surFiche: (f: AlbumDeezer) => void, annule: () => boolean): Promise<void> {
  await enParallele(ids, PLACES_FICHES, (id) =>
    avecPlace(async () => {
      if (annule()) return
      try {
        const f = await lireAlbumChoix(id)
        if (f && !annule()) surFiche(f)
      } catch {
        /* fiche illisible : la ligne reste sans année */
      }
    }),
  )
}
