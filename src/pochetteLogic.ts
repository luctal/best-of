// BO6 : mode « Pochettes » de l'écran Année. Logique pure : geste, voisins, cache, choix de la pochette, mode retenu. Sans React, sans DOM, sans réseau.
import { choisirCandidat, motVersion, type Candidat } from './morceauxLogic'
import { simplifier } from './allTimeLogic'

export type Mode = 'liste' | 'pochettes'
export const MODE_PAR_DEFAUT: Mode = 'liste'
export const CLE_MODE = 'bestof.mode-annee'
export const CLE_CACHE = 'bestof.pochettes.v1'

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

// BO9 : lien « écouter sur Deezer » de la carte. Album identifié : sa page ; sinon la recherche « artiste album » (artiste seul sans titre).
export interface LienDeezer { href: string; libelle: string; identifie: boolean }
export function lienDeezer(artiste: string, album: string | null | undefined, idAlbum: number | null | undefined): LienDeezer {
  if (typeof idAlbum === 'number' && Number.isInteger(idAlbum) && idAlbum > 0) {
    return { href: `https://www.deezer.com/album/${idAlbum}`, libelle: 'Écouter sur Deezer', identifie: true }
  }
  const texte = [artiste, album ?? ''].map((s) => s.trim()).filter(Boolean).join(' ')
  return { href: `https://www.deezer.com/search/${encodeURIComponent(texte)}`, libelle: 'Chercher sur Deezer', identifie: false }
}
