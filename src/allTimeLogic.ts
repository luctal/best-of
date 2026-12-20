// Écran « All time » : filtres, tranches, répartition, formats, lien direct. Sans React, sans DOM, sans réseau.
// Le centile et le rang viennent de la vue de la base : rien n'est recalculé ici.
import type { SegmentCarte } from './anneeLogic'
import { formaterNombre } from './calculLogic'
import type { EntreeRecherche, LigneAllTime, LigneRecherche } from './types'

export const PAS_TRANCHE = 200
export const HASH_ALL_TIME = '#all-time'
export const EXPLICATION = 'Centile de l’album dans son époque (2010-2020, 2022 et après). Années sans note : centile dans l’année.'

export type Top = 'tout' | 50 | 100

export interface Filtres {
  top: Top
  de: number | null
  a: number | null
  recherche: string
}

export const FILTRES_VIDES: Filtres = { top: 'tout', de: null, a: null, recherche: '' }

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

// Ligne brute de la vue -> ligne typée (les numeric peuvent arriver en texte).
export function versLigneAllTime(r: Record<string, unknown>): LigneAllTime {
  return {
    id: Number(r.id),
    annee: Number(r.annee),
    artiste: String(r.artiste ?? ''),
    album: (r.album as string | null) ?? null,
    note: num(r.note),
    centile: Number(r.centile),
    rang_all_time: Number(r.rang_all_time),
    approximatif: r.approximatif === true,
    provisoire: r.provisoire === true,
  }
}

// Minuscules, sans accents : « beyonce » trouve « Beyoncé » ; les ligatures s'écrivent en deux lettres : « coeur » trouve « Cœur ».
export const simplifier = (s: string | null | undefined): string =>
  String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').trim()

// Mots de la recherche : tous doivent se trouver dans « artiste album » (partagé avec l'écran Année, BO5).
export const motsRecherche = (recherche: string): string[] => simplifier(recherche).split(/\s+/).filter(Boolean)
export const texteRecherche = (artiste: string, album: string | null | undefined): string => simplifier(`${artiste} ${album ?? ''}`)
export const contientTousLesMots = (texte: string, mots: readonly string[]): boolean => mots.every((m) => texte.includes(m))

export function trierParRang(lignes: readonly LigneAllTime[]): LigneAllTime[] {
  return [...lignes].sort((x, y) => x.rang_all_time - y.rang_all_time || x.id - y.id)
}

// Top N : les ex aequo au rang N restent (donc au moins N lignes). Période : bornes incluses, de/a inversés tolérés.
// Recherche : tous les mots saisis doivent se trouver dans « artiste album ». Le rang affiché reste celui de la vue.
export function filtrer(lignes: readonly LigneAllTime[], f: Filtres): LigneAllTime[] {
  const bas = f.de !== null && f.a !== null ? Math.min(f.de, f.a) : f.de
  const haut = f.de !== null && f.a !== null ? Math.max(f.de, f.a) : f.a
  const mots = motsRecherche(f.recherche)
  return lignes.filter((l) => {
    if (f.top !== 'tout' && l.rang_all_time > f.top) return false
    if (bas !== null && l.annee < bas) return false
    if (haut !== null && l.annee > haut) return false
    if (mots.length > 0) {
      if (!contientTousLesMots(texteRecherche(l.artiste, l.album), mots)) return false
    }
    return true
  })
}

export const anneesPresentes = (lignes: readonly LigneAllTime[]): number[] => [...new Set(lignes.map((l) => l.annee))].sort((a, b) => a - b)

// Nombre d'albums par année, années récentes d'abord.
export function repartition(lignes: readonly LigneAllTime[]): { annee: number; n: number }[] {
  const m = new Map<number, number>()
  for (const l of lignes) m.set(l.annee, (m.get(l.annee) ?? 0) + 1)
  return [...m].map(([annee, n]) => ({ annee, n })).sort((x, y) => y.annee - x.annee)
}

// Rendu par tranches : nombre de lignes affichées après « Afficher la suite ».
export const trancheSuivante = (affichees: number, total: number): number => Math.min(affichees + PAS_TRANCHE, total)
export const resteAAfficher = (affichees: number, total: number): number => Math.max(total - affichees, 0)

export function formaterEntier(n: number): string {
  return String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

export const formaterCentile = (c: number): string => formaterNombre(c, 2)
export const formaterNote = (n: number | null): string => formaterNombre(n, 2)

// « 3 225 albums » ; filtré : « 120 albums sur 3 225 ».
export function texteTotal(filtres: number, total: number): string {
  const mot = (n: number) => `${formaterEntier(n)} album${n > 1 ? 's' : ''}`
  return filtres === total ? mot(total) : `${mot(filtres)} sur ${formaterEntier(total)}`
}

export const nomAlbum = (l: Pick<LigneAllTime, 'artiste' | 'album'>): string => (l.album ? `${l.artiste} — ${l.album}` : l.artiste)

// Ligne 2 de la carte sur téléphone : « n° 12 · 2019 · centile 99,74 · note 16,25 » (note en gras).
export function detailCarteAllTime(l: LigneAllTime): SegmentCarte[] {
  const s: SegmentCarte[] = [{ texte: `n° ${l.rang_all_time}` }, { texte: String(l.annee) }, { texte: `centile ${formaterCentile(l.centile)}` }]
  if (l.note !== null) s.push({ texte: `note ${formaterNote(l.note)}`, gras: true })
  return s
}

// Marques affichées à côté du nom.
export function marques(l: Pick<LigneAllTime, 'approximatif' | 'provisoire'>): string[] {
  return [...(l.provisoire ? ['provisoire'] : []), ...(l.approximatif ? ['approx.'] : [])]
}

// Lien direct : la page s'ouvre sur « All time » si l'adresse porte #all-time.
export const estAdresseAllTime = (hash: string): boolean => hash === HASH_ALL_TIME

// ---- BO5 : recherche sur toutes les années (écran Année) ----
export const MIN_RECHERCHE = 2
export const DELAI_RECHERCHE_MS = 200
export const DUREE_SURLIGNAGE_MS = 4000

// Moins de 2 caractères (après nettoyage) : pas de recherche.
export const rechercheActive = (recherche: string): boolean => simplifier(recherche).length >= MIN_RECHERCHE

// Ligne brute de la table albums (colonnes légères).
export function versLigneRecherche(r: Record<string, unknown>): LigneRecherche {
  return {
    id: Number(r.id),
    annee: Number(r.annee),
    artiste: String(r.artiste ?? ''),
    album: (r.album as string | null) ?? null,
    note: num(r.note),
    rang_historique: num(r.rang_historique),
    a_verifier: r.a_verifier === true,
  }
}

// Rang dans l'année : rang_historique pour 2006-2009 ; ensuite rang par note décroissante, ex aequo au même rang (1, 2, 2, 4). Sans note : pas de rang.
export function construireIndex(lignes: readonly LigneRecherche[]): EntreeRecherche[] {
  const notesParAnnee = new Map<number, number[]>()
  for (const l of lignes) if (l.annee > 2009 && l.note !== null) (notesParAnnee.get(l.annee) ?? notesParAnnee.set(l.annee, []).get(l.annee)!).push(l.note)
  return lignes.map((l) => {
    let rang: number | null
    if (l.annee <= 2009) rang = l.rang_historique
    else if (l.note === null) rang = null
    else rang = 1 + (notesParAnnee.get(l.annee) ?? []).filter((n) => n > l.note!).length
    return { ...l, rang, texte: texteRecherche(l.artiste, l.album) }
  })
}

// Résultats : année décroissante, puis rang dans l'année (sans rang en dernier), puis id.
export function rechercher(index: readonly EntreeRecherche[], recherche: string): EntreeRecherche[] {
  if (!rechercheActive(recherche)) return []
  const mots = motsRecherche(recherche)
  return index
    .filter((e) => contientTousLesMots(e.texte, mots))
    .sort((x, y) => y.annee - x.annee || (x.rang ?? Infinity) - (y.rang ?? Infinity) || x.id - y.id)
}

// Ligne 2 de la carte de résultat : « 2021 · rang 3 · note 17,05 » (note en gras ; pas de note avant 2010).
export function detailCarteRecherche(e: Pick<EntreeRecherche, 'annee' | 'rang' | 'note'>): SegmentCarte[] {
  const s: SegmentCarte[] = [{ texte: String(e.annee) }]
  if (e.rang !== null) s.push({ texte: `rang ${e.rang}` })
  if (e.annee > 2009 && e.note !== null) s.push({ texte: `note ${formaterNote(e.note)}`, gras: true })
  return s
}
