// Contenu de l'export Excel : un onglet par année, colonnes comme à l'écran. Sans bibliothèque, sans DOM.
import { trierParRang } from './allTimeLogic'
import { colonnesExport, trier, triExport, valeurCellule, ligneRouge } from './anneeLogic'
import type { Album, LigneAllTime } from './types'

export type CelluleExport = string | number | Date | null

export interface LigneExport {
  valeurs: CelluleExport[]
  rouge: boolean
}

export interface ColonneExport {
  cle: string
  titre: string
}

export interface OngletExport {
  nom: string
  colonnes: ColonneExport[]
  lignes: LigneExport[]
}

// AAAA-MM-01 -> Date (UTC, minuit) : une vraie date Excel, pas un texte.
export function moisEnDate(iso: string | null): Date | null {
  const m = /^(\d{4})-(\d{2})-\d{2}$/.exec(iso ?? '')
  return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1)) : null
}

export function ongletsExport(albums: readonly Album[]): OngletExport[] {
  const parAnnee = new Map<number, Album[]>()
  for (const a of albums) parAnnee.set(a.annee, [...(parAnnee.get(a.annee) ?? []), a])
  return [...parAnnee.keys()]
    .sort((a, b) => a - b)
    .map((annee) => {
      const colonnes = colonnesExport(annee)
      // l'export ne change pas : « Rang » reste le rang_historique de la base
      const lignes = trier(parAnnee.get(annee)!.map((a) => ({ ...a, rang: a.rang_historique })), triExport(annee)).map((a) => ({
        rouge: ligneRouge(a),
        valeurs: colonnes.map((c): CelluleExport => (c.cle === 'mois' ? moisEnDate(a.date_ecoute) : valeurCellule(a, c.cle))),
      }))
      return { nom: String(annee), colonnes, lignes }
    })
}

// BO4 : onglet « All time », mêmes colonnes que l'écran (rang, artiste, album, année, note, centile), trié par rang.
export const NOM_ONGLET_ALL_TIME = 'All time'
export const COLONNES_ALL_TIME: ColonneExport[] = [
  { cle: 'rang', titre: 'Rang' },
  { cle: 'artiste', titre: 'Artiste' },
  { cle: 'album', titre: 'Album' },
  { cle: 'annee', titre: 'Année' },
  { cle: 'note', titre: 'Note' },
  { cle: 'centile', titre: 'Centile' },
]

export function ongletAllTime(lignes: readonly LigneAllTime[]): OngletExport {
  return {
    nom: NOM_ONGLET_ALL_TIME,
    colonnes: COLONNES_ALL_TIME,
    lignes: trierParRang(lignes).map((l) => ({ rouge: false, valeurs: [l.rang_all_time, l.artiste, l.album, l.annee, l.note, l.centile] })),
  }
}
