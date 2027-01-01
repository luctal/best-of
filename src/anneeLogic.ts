// Écran « Année » : colonnes selon le format, tri, ligne rouge. Sans React, sans DOM, sans réseau.
import { estRouge, formaterMois, formaterNombre } from './calculLogic'
import { calculerRangs, comparerValeurs } from './allTimeLogic'
import type { ItemCarte } from './pochetteLogic'
import type { Album, AlbumClasse } from './types'

export type CleColonne = 'rang' | 'artiste' | 'album' | 'adores' | 'pas_mal' | 'coeurs' | 'morceaux' | 'note' | 'mois'

export interface Colonne {
  cle: CleColonne
  titre: string
  nombre: boolean
}

const C: Record<CleColonne, Colonne> = {
  rang: { cle: 'rang', titre: 'Rang', nombre: true },
  artiste: { cle: 'artiste', titre: 'Artiste', nombre: false },
  album: { cle: 'album', titre: 'Album', nombre: false },
  adores: { cle: 'adores', titre: 'Adorés', nombre: true },
  pas_mal: { cle: 'pas_mal', titre: 'Pas mal', nombre: true },
  coeurs: { cle: 'coeurs', titre: 'Cœurs', nombre: true },
  morceaux: { cle: 'morceaux', titre: 'Morceaux', nombre: true },
  note: { cle: 'note', titre: 'Note', nombre: true },
  mois: { cle: 'mois', titre: 'Mois', nombre: false },
}

// Colonnes par année, qui suit le format de l'onglet d'origine (2006-2007 artiste ; 2008-2009 deux nombres ; 2010-2020 note ; 2021 cœurs ; 2022 et après complet).
// BO6 : la colonne « Rang » (rang dans le classement de l'année) est la première, toutes années.
export function colonnesPourAnnee(annee: number): Colonne[] {
  const cles: CleColonne[] =
    annee <= 2007 ? ['rang', 'artiste']
    : annee <= 2009 ? ['rang', 'artiste', 'adores', 'pas_mal']
    : annee <= 2020 ? ['rang', 'artiste', 'album', 'note', 'mois']
    : annee === 2021 ? ['rang', 'artiste', 'album', 'coeurs', 'mois']
    : ['rang', 'artiste', 'album', 'coeurs', 'morceaux', 'note', 'mois']
  return cles.map((c) => C[c])
}

// Export Excel (inchangé depuis BO2) : colonnes d'avant BO6 (« Rang » = rang_historique, seulement 2006-2009) et tri d'avant BO6.
export const colonnesExport = (annee: number): Colonne[] => colonnesPourAnnee(annee).filter((c) => c.cle !== 'rang' || annee <= 2009)
export const triExport = (annee: number): Tri => (annee <= 2009 ? { cle: 'rang', sens: 'asc' } : { cle: 'note', sens: 'desc' })

// Années sans note : tri par rang. 2021 n'a pas de note non plus : son rang vient des cœurs (BO6).
export const anneeSansNote = (annee: number): boolean => annee <= 2009 || annee === 2021

// BO6 : rang de chaque album dans l'année (même calcul que la recherche, allTimeLogic.calculerRangs).
export function classer(albums: readonly Album[]): AlbumClasse[] {
  const rangs = calculerRangs(albums)
  return albums.map((a, i) => ({ ...a, rang: rangs[i] }))
}

// Ordre du classement : rang croissant (ex aequo côte à côte, par id), albums non classés après les autres.
export const ordreClassement = (albums: readonly AlbumClasse[]): AlbumClasse[] =>
  [...albums].sort((x, y) => (x.rang ?? Infinity) - (y.rang ?? Infinity) || x.id - y.id)

export const nombreClasses = (albums: readonly Pick<AlbumClasse, 'rang'>[]): number => albums.filter((a) => a.rang !== null).length

// « n° 12 » ; sans rang : « non classé ».
export const texteNumero = (rang: number | null): string => (rang === null ? 'non classé' : `n\u00b0 ${rang}`)

// « n° 12 sur 140 » (le total est le nombre d'albums classés de l'année) ; sans rang : « non classé ».
export const texteRangSur = (rang: number | null, total: number): string => (rang === null ? 'non classé' : `n\u00b0 ${rang} sur ${total}`)

export type Valeur = string | number | null

function nombreBrut(a: Album, cle: string): number | null {
  const v = a.donnees_brutes?.[cle]
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

// Valeur brute d'une cellule (pour le tri et l'export). Mois : texte AAAA-MM-01.
export function valeurCellule(a: AlbumClasse, cle: CleColonne): Valeur {
  switch (cle) {
    case 'rang': return a.rang
    case 'artiste': return a.artiste
    case 'album': return a.album
    case 'adores': return nombreBrut(a, 'titres_adores')
    case 'pas_mal': return nombreBrut(a, 'titres_pas_mal')
    case 'coeurs': return a.coeurs
    case 'morceaux': return a.morceaux
    case 'note': return a.note
    case 'mois': return a.date_ecoute
  }
}

// Texte affiché d'une cellule.
export function texteCellule(a: AlbumClasse, cle: CleColonne): string {
  const v = valeurCellule(a, cle)
  if (v === null) return ''
  if (cle === 'note') return formaterNombre(v as number, 2)
  if (cle === 'mois') return formaterMois(v as string)
  return String(v)
}

export interface Tri {
  cle: CleColonne
  sens: 'asc' | 'desc'
}

export function triParDefaut(annee: number): Tri {
  return anneeSansNote(annee) ? { cle: 'rang', sens: 'asc' } : { cle: 'note', sens: 'desc' }
}

// Clic sur un en-tête : même colonne = inverse le sens ; autre colonne = ordre naturel (texte croissant, nombre décroissant).
export function basculerTri(actuel: Tri, cle: CleColonne): Tri {
  if (actuel.cle === cle) return { cle, sens: actuel.sens === 'asc' ? 'desc' : 'asc' }
  return { cle, sens: C[cle].nombre && cle !== 'rang' ? 'desc' : 'asc' }
}

// Ordre naturel d'une colonne (le même que le premier clic sur son en-tête).
export const triNaturel = (cle: CleColonne): Tri => ({ cle, sens: C[cle].nombre && cle !== 'rang' ? 'desc' : 'asc' })

// Carte d'album sur téléphone (BO4) : ligne 1 « Artiste — Album », ligne 2 en segments selon le format de l'année.
export interface SegmentCarte {
  texte: string
  gras?: boolean
}

export interface Carte {
  titre: string
  segments: SegmentCarte[]
}

export function carteAlbum(a: AlbumClasse): Carte {
  const titre = a.album ? `${a.artiste} \u2014 ${a.album}` : a.artiste
  const s: SegmentCarte[] = []
  const ajouter = (texte: string | null, gras = false) => {
    if (texte !== null && texte !== '') s.push(gras ? { texte, gras } : { texte })
  }
  const mois = texteCellule(a, 'mois')
  if (a.annee <= 2007) {
    // rien : le numéro de classement est affiché en début de carte
  } else if (a.annee <= 2009) {
    const ad = nombreBrut(a, 'titres_adores')
    const pm = nombreBrut(a, 'titres_pas_mal')
    if (ad !== null) ajouter(`${ad} ador\u00e9${ad > 1 ? 's' : ''}`)
    if (pm !== null) ajouter(`${pm} pas mal`)
  } else if (a.annee <= 2020) {
    ajouter(texteCellule(a, 'note'), true)
    ajouter(mois)
  } else {
    if (a.coeurs !== null) ajouter(a.morceaux !== null ? `${a.coeurs} / ${a.morceaux} c\u0153urs` : `${a.coeurs} c\u0153ur${a.coeurs > 1 ? 's' : ''}`)
    if (a.annee > 2021) ajouter(texteCellule(a, 'note'), true)
    ajouter(mois)
  }
  return { titre, segments: s }
}

// Valeurs absentes toujours en dernier, quel que soit le sens.
export function trier(albums: readonly AlbumClasse[], tri: Tri): AlbumClasse[] {
  const f = tri.sens === 'asc' ? 1 : -1
  return [...albums].sort((x, y) => {
    const a = valeurCellule(x, tri.cle)
    const b = valeurCellule(y, tri.cle)
    if (a === null && b === null) return x.id - y.id
    if (a === null) return 1
    if (b === null) return -1
    const c = typeof a === 'number' && typeof b === 'number' ? comparerValeurs(a, b) : String(a).localeCompare(String(b), 'fr', { sensitivity: 'base' })
    return c !== 0 ? c * f : x.id - y.id
  })
}

export const ligneRouge = (a: Pick<AlbumClasse, 'note'>): boolean => estRouge(a.note)

export const anneesDisponibles = (annees: readonly number[]): number[] => [...new Set(annees)].sort((a, b) => b - a)

// BO11 : éléments de carte du mode Pochettes de l'écran Année.
export function itemsAnnee(ordre: readonly AlbumClasse[], total: number): ItemCarte[] {
  return ordre.map((a) => ({
    id: a.id, artiste: a.artiste, album: a.album, deezer_album_id: a.deezer_album_id, rang: a.rang,
    numero: total > 0 && a.rang !== null ? texteRangSur(a.rang, total) : texteNumero(a.rang),
    segments: carteAlbum(a).segments, marques: [], rouge: ligneRouge(a), aVerifier: a.a_verifier,
  }))
}
