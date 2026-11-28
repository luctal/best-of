// Écran « All time » : filtres, tranches, répartition, formats, lien direct. Sans React, sans DOM, sans réseau.
// Le centile et le rang viennent de la vue de la base : rien n'est recalculé ici.
import type { SegmentCarte } from './anneeLogic'
import { formaterNombre } from './calculLogic'
import type { LigneAllTime } from './types'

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

// Minuscules, sans accents : « beyonce » trouve « Beyoncé ».
export const simplifier = (s: string | null | undefined): string =>
  String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

export function trierParRang(lignes: readonly LigneAllTime[]): LigneAllTime[] {
  return [...lignes].sort((x, y) => x.rang_all_time - y.rang_all_time || x.id - y.id)
}

// Top N : les ex aequo au rang N restent (donc au moins N lignes). Période : bornes incluses, de/a inversés tolérés.
// Recherche : tous les mots saisis doivent se trouver dans « artiste album ». Le rang affiché reste celui de la vue.
export function filtrer(lignes: readonly LigneAllTime[], f: Filtres): LigneAllTime[] {
  const bas = f.de !== null && f.a !== null ? Math.min(f.de, f.a) : f.de
  const haut = f.de !== null && f.a !== null ? Math.max(f.de, f.a) : f.a
  const mots = simplifier(f.recherche).split(/\s+/).filter(Boolean)
  return lignes.filter((l) => {
    if (f.top !== 'tout' && l.rang_all_time > f.top) return false
    if (bas !== null && l.annee < bas) return false
    if (haut !== null && l.annee > haut) return false
    if (mots.length > 0) {
      const texte = simplifier(`${l.artiste} ${l.album ?? ''}`)
      if (!mots.every((m) => texte.includes(m))) return false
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
