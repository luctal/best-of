// BO6 : mode « Pochettes » de l'écran Année. Logique pure : geste, voisins, cache, choix de la pochette, mode retenu. Sans React, sans DOM, sans réseau.
import { choisirCandidat, motVersion, type Candidat } from './morceauxLogic'
import { simplifier } from './allTimeLogic'
import type { SegmentCarte } from './anneeLogic'

export type Mode = 'liste' | 'pochettes'
export const MODE_PAR_DEFAUT: Mode = 'liste'
export const CLE_MODE = 'bestof.mode-annee'
export const CLE_CACHE = 'bestof.pochettes.v1'
export const CLE_MODE_ALL_TIME = 'bestof.mode-alltime' // BO11 : choix retenu séparément de celui de l'écran Année

export const lireMode = (brut: string | null | undefined): Mode => (brut === 'pochettes' ? 'pochettes' : MODE_PAR_DEFAUT)

// ---- Geste ----
export type Decision = 'suivant' | 'precedent' | 'retour'

export const SEUIL_MIN_PX = 60 // distance minimale d'un « vrai » geste
export const SEUIL_RELATIF = 0.25 // ... ou un quart de la largeur de la carte, si c'est plus grand
export const SEUIL_RAPIDE_PX = 40 // un geste rapide (lancer) plus court suffit
export const VITESSE_RAPIDE = 0.5 // px par milliseconde
export const DEPLACEMENT_VOULU_PX = 10 // en dessous, le doigt n'a « pas bougé » (un toucher reste un toucher)

export interface Geste {
  dx: number // positif = vers la droite
  dy: number
  dureeMs: number
  largeur: number // largeur de la carte
  indice: number // album affiché (0 = n° 1)
  total: number // nombre d'albums navigables
}

// Tirer vers la gauche = album suivant ; vers la droite = remonter vers le n° 1. Petit geste, geste surtout vertical, ou borne atteinte : retour en place.
export function decision(g: Geste): Decision {
  const ax = Math.abs(g.dx)
  if (Math.abs(g.dy) >= ax) return 'retour'
  const seuil = Math.max(SEUIL_MIN_PX, g.largeur * SEUIL_RELATIF)
  const vitesse = g.dureeMs > 0 ? ax / g.dureeMs : Infinity
  const assezLoin = ax >= seuil || (ax >= SEUIL_RAPIDE_PX && vitesse >= VITESSE_RAPIDE)
  if (!assezLoin) return 'retour'
  if (g.dx < 0) return g.indice < g.total - 1 ? 'suivant' : 'retour'
  return g.indice > 0 ? 'precedent' : 'retour'
}

// Pendant le geste : la carte suit le doigt ; à une borne (pas d'album de ce côté), elle résiste.
export const FACTEUR_RESISTANCE = 0.25
export function decalage(dx: number, indice: number, total: number): number {
  const vaVersSuivant = dx < 0
  const borne = vaVersSuivant ? indice >= total - 1 : indice <= 0
  return borne ? dx * FACTEUR_RESISTANCE : dx
}

export const nouvelIndice = (d: Decision, indice: number): number => (d === 'suivant' ? indice + 1 : d === 'precedent' ? indice - 1 : indice)

// Un mouvement vertical ou trop petit ne doit pas non plus ouvrir la modification (admin) : un toucher = presque aucun déplacement.
export const estToucher = (dx: number, dy: number): boolean => Math.hypot(dx, dy) < DEPLACEMENT_VOULU_PX

// Clavier : flèche droite = suivant, flèche gauche = précédent ; sans effet pendant la saisie, ni avec un modificateur.
export interface CibleClavier {
  balise: string
  editable: boolean
}
export function toucheNavigation(key: string, cible: CibleClavier | null, modificateur: boolean): Decision | null {
  if (modificateur) return null
  if (cible && (cible.editable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(cible.balise.toUpperCase()))) return null
  if (key === 'ArrowRight') return 'suivant'
  if (key === 'ArrowLeft') return 'precedent'
  return null
}

// ---- Chargement des pochettes : l'album affiché, les deux suivants et le précédent ----
export function indicesACharger(indice: number, total: number): number[] {
  return [indice, indice + 1, indice + 2, indice - 1].filter((i) => i >= 0 && i < total)
}

// Position d'un album dans l'ordre du classement (-1 si absent).
export const indicePourId = (ordre: readonly { id: number }[], id: number): number => ordre.findIndex((a) => a.id === id)

// ---- Pochette d'un album ----
export const urlPochetteDeezer = (idAlbum: number): string => `https://api.deezer.com/album/${idAlbum}/image?size=big`

export interface ChoixPochette {
  id: number
  titre: string
}

// Pochette acceptée seulement si l'artiste ET l'album Deezer sont égaux (après normalisation) à ceux de la base : « sur » ou « choix » (plusieurs éditions identiques).
// « approche » (un nom qui en contient un autre : « Coeur » / « Coeur Encore ») = confiance insuffisante : image neutre, jamais la pochette d'un autre album.
// Mentions entre parenthèses ou crochets, normalisées : « Weezer (White Album) » -> ['white album'].
export const mentions = (titre: string): string[] => [...titre.matchAll(/\(([^)]*)\)|\[([^\]]*)\]/g)].map((m) => simplifier(m[1] ?? m[2] ?? '').replace(/[^a-z0-9]+/g, ' ').trim()).filter(Boolean)
const MENTION_EDITION = /\b(deluxe|expanded|remaster\w*|bonus|anniversary|edition|reissue)\b/

// Les mentions entre parenthèses sont ignorées pour reconnaître le titre (normaliserNom), SAUF quand elles distinguent deux albums :
// deux mentions différentes (« White Album » / « Blue Album »), ou une mention de Deezer qui n'est pas une édition (« 3rd Street DJ Mix »).
export function mentionsCompatibles(album: string, titreDeezer: string): boolean {
  const a = mentions(album)
  const d = mentions(titreDeezer)
  if (d.length === 0) return true
  if (a.length > 0) return a.join('|') === d.join('|')
  return d.every((m) => MENTION_EDITION.test(m))
}

export function choisirPochette(artiste: string, album: string, candidats: readonly Candidat[]): ChoixPochette | null {
  const compatibles = candidats.filter((x) => mentionsCompatibles(album, x.titre))
  let c = choisirCandidat(artiste, album, compatibles, true)
  if (c.confiance !== 'sur' && c.confiance !== 'choix') {
    // seule une édition deluxe / expanded / bonus existe : sa pochette est celle de l'album ; instrumental, remix, live restent écartés
    const editions = compatibles.filter((x) => { const m = motVersion(x.titre, album); return m === null || m === 'deluxe' || m === 'expanded' || m === 'bonus' })
    c = choisirCandidat(artiste, album, editions, false)
  }
  return (c.confiance === 'sur' || c.confiance === 'choix') && c.candidat ? { id: c.candidat.id, titre: c.candidat.titre } : null
}

// ---- Cache sur l'appareil : identifiants seulement (0 = cherché, rien de sûr) ----
export const cleCache = (artiste: string, album: string): string => `${simplifier(artiste)}|${simplifier(album)}`

export type Cache = Record<string, number>

export function lireCache(brut: string | null | undefined): Cache {
  if (!brut) return {}
  try {
    const v: unknown = JSON.parse(brut)
    if (v === null || typeof v !== 'object' || Array.isArray(v)) return {}
    const c: Cache = {}
    for (const [k, n] of Object.entries(v)) if (typeof n === 'number' && Number.isInteger(n) && n >= 0) c[k] = n
    return c
  } catch {
    return {}
  }
}

export const ecrireCache = (c: Cache): string => JSON.stringify(c)

// Requêtes Deezer pour un album : recherche ciblée, puis recherche libre.
export const requetesDeezer = (artiste: string, album: string): string[] => [
  `artist:"${artiste.replace(/"/g, ' ')}" album:"${album.replace(/"/g, ' ')}"`,
  `${artiste} ${album}`,
]

// BO9/BO10 : lien « écouter sur Deezer » de la carte, selon l'appareil.
// iPhone, iPad : schéma deezer:// dans la même fenêtre. Android : intent:// avec repli sur la page web. Ordinateur : page web dans un nouvel onglet.
export type Appareil = 'ios' | 'android' | 'ordinateur'
export interface LienDeezer { href: string; libelle: string; identifie: boolean; nouvelOnglet: boolean }
export const PAQUET_DEEZER_ANDROID = 'deezer.android.app'

export interface IndicesAppareil { userAgent?: string; platform?: string; maxTouchPoints?: number }
// Un iPad récent se présente comme un Mac : il est reconnu à son écran tactile.
export function detecterAppareil(n: IndicesAppareil): Appareil {
  const ua = n.userAgent ?? ''
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios'
  if (/Macintosh|MacIntel/i.test(`${ua} ${n.platform ?? ''}`) && (n.maxTouchPoints ?? 0) > 1) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  return 'ordinateur'
}

export function lienDeezer(artiste: string, album: string | null | undefined, idAlbum: number | null | undefined, appareil: Appareil = 'ordinateur'): LienDeezer {
  let chemin: string
  let libelle: string
  let identifie: boolean
  if (typeof idAlbum === 'number' && Number.isInteger(idAlbum) && idAlbum > 0) {
    chemin = `album/${idAlbum}`
    libelle = 'Écouter sur Deezer'
    identifie = true
  } else {
    const texte = [artiste, album ?? ''].map((s) => s.trim()).filter(Boolean).join(' ')
    chemin = `search/${encodeURIComponent(texte)}`
    libelle = 'Chercher sur Deezer'
    identifie = false
  }
  const web = `https://www.deezer.com/${chemin}`
  if (appareil === 'ios') return { href: `deezer://www.deezer.com/${chemin}`, libelle, identifie, nouvelOnglet: false }
  if (appareil === 'android') {
    return { href: `intent://www.deezer.com/${chemin}#Intent;scheme=deezer;package=${PAQUET_DEEZER_ANDROID};S.browser_fallback_url=${encodeURIComponent(web)};end`, libelle, identifie, nouvelOnglet: false }
  }
  return { href: web, libelle, identifie, nouvelOnglet: true }
}

// BO10 : clé d'une pochette = l'album ET ses données. Si l'artiste, le titre ou l'identifiant change, la clé change : ancienne pochette oubliée, recherche relancée.
export const cleAlbum = (a: { id: number; artiste: string; album: string | null; deezer_album_id: number | null }): string =>
  JSON.stringify([a.id, a.artiste, a.album, a.deezer_album_id])

// BO10 : la carte suit l'album affiché quand l'ordre change (après une correction) ; absent, on garde la position.
export function indiceSuivi(ordre: readonly { id: number }[], idSuivi: number | null, indice: number): number {
  const k = idSuivi === null ? -1 : indicePourId(ordre, idSuivi)
  return k >= 0 ? k : Math.min(indice, Math.max(ordre.length - 1, 0))
}

// BO11 : ce que la carte a besoin de savoir d'un album, quel que soit l'écran (Année ou All time). Les écrans fabriquent ces éléments.
export interface ItemCarte {
  id: number
  artiste: string
  album: string | null
  deezer_album_id: number | null
  rang: number | null
  numero: string // « n° 12 », « n° 12 sur 140 », « non classé »
  segments: SegmentCarte[] // ligne d'informations
  marques: string[] // « provisoire », « approx. »
  rouge: boolean
  aVerifier: boolean
}

// BO11 : la mémoire ne garde que les pochettes et identifiants proches de la carte affichée (3 240 albums à parcourir) ; le reste se retrouve par le cache de l'appareil.
export const RAYON_MEMOIRE = 12
export function elaguer<T>(m: Record<string, T>, gardes: ReadonlySet<string>): Record<string, T> {
  const cles = Object.keys(m)
  if (cles.every((k) => gardes.has(k))) return m
  const r: Record<string, T> = {}
  for (const k of cles) if (gardes.has(k)) r[k] = m[k]
  return r
}
// Clés à garder autour de l'indice i (RAYON_MEMOIRE de chaque côté).
export function clesAGarder(ordre: readonly { id: number; artiste: string; album: string | null; deezer_album_id: number | null }[], i: number): Set<string> {
  const g = new Set<string>()
  for (let k = Math.max(0, i - RAYON_MEMOIRE); k <= Math.min(ordre.length - 1, i + RAYON_MEMOIRE); k++) g.add(cleAlbum(ordre[k]))
  return g
}
