// BO6 D : proposition des titres d'albums manquants (2006-2010) à partir de Deezer. Logique pure, sans réseau.
// Importé aussi par scripts/bo6/titres_2006_2010.mjs (Node, import avec extension .ts).
import { normaliserNom } from './ecouteLogic.ts'
import { motVersion } from './morceauxLogic.ts'

export interface AlbumDeezer {
  id: number
  titre: string
  recordType: string // album, ep, single, compile
  releaseDate: string // AAAA-MM-JJ
  nbTracks: number | null
}

export type LienArtiste = 'exact' | 'variante'

const sansArticle = (s: string): string => s.replace(/^the /, '')

// Nom d'artiste de la base / de Deezer : égal après normalisation (exact), ou variante signalée :
// « Fiery Furnaces » / « The Fiery Furnaces » ; « Two Door Cinema » / « Two Door Cinema Club » (le nom le plus court a au moins deux mots).
export function lienArtiste(base: string, deezer: string): LienArtiste | null {
  const x = normaliserNom(base)
  const y = normaliserNom(deezer)
  if (x === '' || y === '') return null
  if (x === y) return 'exact'
  const a = sansArticle(x)
  const b = sansArticle(y)
  if (a === b) return 'variante'
  const [court, long] = a.length <= b.length ? [a, b] : [b, a]
  if (court.split(' ').length >= 2 && ` ${long} `.startsWith(` ${court} `)) return 'variante'
  return null
}

// Titre sans les mentions d'édition : « Album (Deluxe) », « Album - Remastered », « Album [Expanded Edition] » -> « album ».
export function titreDeBase(titre: string): string {
  return normaliserNom(titre.replace(/\s[-–—:]\s.*\b(deluxe|edition|édition|remaster\w*|expanded|bonus|anniversary|version|reissue)\b.*$/i, ''))
}

const MOTS_ECARTES = new Set(['instrumental', 'remix', 'live', 'karaoke', 'sped up'])
const TITRE_COMPILATION = /\b(greatest hits|best of|the best|anthology|collection|b[- ]sides|rarities|essentials)\b/i

// Raison d'écarter un album Deezer : single, compilation, live, remix, version instrumentale. Une édition deluxe n'est pas écartée (variante du même album).
export function raisonEcart(a: Pick<AlbumDeezer, 'titre' | 'recordType'>): string | null {
  if (a.recordType === 'single') return 'single'
  if (a.recordType === 'compile') return 'compilation'
  if (TITRE_COMPILATION.test(a.titre)) return 'compilation'
  const mot = motVersion(a.titre, '')
  return mot !== null && MOTS_ECARTES.has(mot) ? mot : null
}

export const anneeDe = (date: string): number | null => {
  const m = /^(\d{4})/.exec(date)
  return m ? Number(m[1]) : null
}

// Fenêtre : l'année du classement ou l'année d'avant (l'année de la base est l'année d'écoute, pas de sortie).
export const dansFenetre = (date: string, annee: number): boolean => {
  const a = anneeDe(date)
  return a !== null && (a === annee || a === annee - 1)
}

const estEdition = (titre: string): boolean => /\b(deluxe|expanded|bonus|remaster\w*|anniversary|reissue|edition|édition|version)\b/i.test(titre)

export interface Groupe {
  cle: string
  principal: AlbumDeezer // l'édition simple, sinon la plus ancienne
  variantes: AlbumDeezer[] // autres éditions du même album (deluxe, remaster...)
}

// Les éditions d'un même album (même titre de base) forment un groupe.
export function regrouper(albums: readonly AlbumDeezer[]): Groupe[] {
  const m = new Map<string, AlbumDeezer[]>()
  for (const a of albums) {
    const k = titreDeBase(a.titre)
    m.set(k, [...(m.get(k) ?? []), a])
  }
  const ordre = (x: AlbumDeezer, y: AlbumDeezer) => Number(estEdition(x.titre)) - Number(estEdition(y.titre)) || (x.releaseDate || '9999').localeCompare(y.releaseDate || '9999') || x.id - y.id
  return [...m].map(([cle, l]) => { const t = [...l].sort(ordre); return { cle, principal: t[0], variantes: t.slice(1) } }).sort((a, b) => Number(a.principal.recordType !== 'album') - Number(b.principal.recordType !== 'album') || (a.principal.releaseDate || '9999').localeCompare(b.principal.releaseDate || '9999') || a.principal.id - b.principal.id)
}

export type ConfianceTitre = 'unique' | 'plusieurs' | 'introuvable'

export interface Proposition {
  confiance: ConfianceTitre
  propose: Groupe | null
  autres: Groupe[]
  remarques: string[]
}

export const texteGroupe = (g: Groupe): string => `${g.principal.titre} (${g.principal.releaseDate || 'date inconnue'}${g.principal.nbTracks !== null ? `, ${g.principal.nbTracks} morceaux` : ''})`

// albums : tous les albums de l'artiste sur Deezer. nbrTrack : nombre de morceaux de la base (2010), sinon null.
export function proposer(annee: number, albums: readonly AlbumDeezer[], nbrTrack: number | null): Proposition {
  const remarques: string[] = []
  const gardes: AlbumDeezer[] = []
  const ecartes: string[] = []
  for (const a of albums) {
    if (!dansFenetre(a.releaseDate, annee)) continue
    const r = raisonEcart(a)
    if (r) ecartes.push(`${a.titre} (${r})`)
    else gardes.push(a)
  }
  if (ecartes.length > 0) remarques.push(`écarté : ${[...new Set(ecartes)].join(', ')}`)
  const groupes = regrouper(gardes)
  const horsFenetre = regrouper(albums.filter((a) => !dansFenetre(a.releaseDate, annee) && raisonEcart(a) === null && anneeDe(a.releaseDate) !== null))
  if (groupes.length === 0) {
    const proches = [...horsFenetre].sort((x, y) => Math.abs((anneeDe(x.principal.releaseDate) ?? 0) - annee) - Math.abs((anneeDe(y.principal.releaseDate) ?? 0) - annee)).slice(0, 3)
    remarques.push(`aucun album daté de ${annee - 1} ou ${annee}`)
    return { confiance: 'introuvable', propose: null, autres: proches, remarques: [...remarques, ...(proches.length ? ['albums voisins hors fenêtre listés (une réédition peut porter une date plus récente que la sortie)'] : [])] }
  }
  let propose = groupes[0]
  let confiance: ConfianceTitre = groupes.length === 1 ? 'unique' : 'plusieurs'
  if (groupes.length > 1 && nbrTrack !== null) {
    const concordants = groupes.filter((g) => [g.principal, ...g.variantes].some((a) => a.nbTracks === nbrTrack))
    if (concordants.length === 1) {
      propose = concordants[0]
      remarques.push(`départagé par nbr_track = ${nbrTrack}`)
    }
  }
  if (nbrTrack !== null) {
    const nb = [propose.principal, ...propose.variantes].map((a) => a.nbTracks).filter((n): n is number => n !== null)
    remarques.push(nb.includes(nbrTrack) ? `nbr_track ${nbrTrack} : concorde` : nb.length ? `nbr_track ${nbrTrack} : ne concorde pas (Deezer ${[...new Set(nb)].join(' ou ')})` : `nbr_track ${nbrTrack} : nombre de morceaux Deezer inconnu`)
  }
  if (propose.principal.recordType === 'ep') remarques.push('seul candidat de type EP (pas un album complet)')
  if (estEdition(propose.principal.titre)) remarques.push('seule édition trouvée : la date peut être celle d\'une réédition')
  if (propose.variantes.length > 0) remarques.push(`éditions du même album : ${propose.variantes.map((a) => a.titre).join(', ')}`)
  return { confiance, propose, autres: groupes.filter((g) => g !== propose), remarques }
}

export const ENTETE_TITRES = ['id', 'annee', 'rang', 'artiste', 'artiste_deezer', 'album_propose', 'deezer_album_id', 'date_sortie', 'nb_morceaux', 'confiance', 'autres_candidats', 'remarque']
