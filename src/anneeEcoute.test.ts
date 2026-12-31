// BO7 : l'année d'un album = l'année de son premier ajout dans la playlist (heure de Paris), pas celle de l'enregistrement.
import { describe, expect, it } from 'vitest'
import { referenceDeLAnnee } from './calculLogic'
import { anneeEnCours, anneeProposee, apercu, regrouperParAlbum, type AlbumEcoute, type TitreDeezer } from './ecouteLogic'

// Instant donné en heure de Paris (hiver : UTC+1, décembre et janvier) -> secondes Unix.
const parisHiver = (a: number, m: number, j: number, h: number, mi: number): number => Date.UTC(a, m - 1, j, h - 1, mi) / 1000
const t = (id: number, albumId: number, timeAdd: number): TitreDeezer => ({ id, titre: `t${id}`, albumId, albumTitre: `Album ${albumId}`, artiste: 'X', timeAdd })
const aimes = new Map<number, 'id' | 'version'>()
const propose = (titres: TitreDeezer[], maintenant: Date): number => anneeProposee(regrouperParAlbum(titres, aimes)[0], maintenant)
const JANVIER_2027 = new Date(Date.UTC(2027, 0, 5, 12))

describe('année proposée', () => {
  it('ajout le 31/12/2026 à 23 h 59 (Paris) = 2026', () => {
    expect(propose([t(1, 1, parisHiver(2026, 12, 31, 23, 59))], JANVIER_2027)).toBe(2026)
  })
  it('ajout le 01/01/2027 à 0 h 01 (Paris, encore le 31/12 en UTC) = 2027', () => {
    expect(propose([t(1, 1, parisHiver(2027, 1, 1, 0, 1))], JANVIER_2027)).toBe(2027)
  })
  it('album ajouté le 28/12/2026 et enregistré le 5 janvier 2027 = 2026', () => {
    expect(propose([t(1, 1, parisHiver(2026, 12, 28, 10, 0))], JANVIER_2027)).toBe(2026)
    expect(anneeEnCours(JANVIER_2027)).toBe(2027) // l'ancienne règle aurait proposé 2027
  })
  it('titres ajoutés à cheval sur les deux années = année du premier ajout, quel que soit l\'ordre de lecture', () => {
    const avant = t(1, 1, parisHiver(2026, 12, 30, 20, 0))
    const apres = t(2, 1, parisHiver(2027, 1, 2, 9, 0))
    expect(propose([avant, apres], JANVIER_2027)).toBe(2026)
    expect(propose([apres, avant], JANVIER_2027)).toBe(2026)
  })
  it('album de janvier = 2027, album de décembre = 2026, dans la même lecture (horloge au 05/01/2027)', () => {
    const r = regrouperParAlbum([t(1, 1, parisHiver(2026, 12, 20, 9, 0)), t(2, 2, parisHiver(2027, 1, 3, 9, 0))], aimes)
    expect(Object.fromEntries(r.map((a) => [a.albumId, anneeProposee(a, JANVIER_2027)]))).toEqual({ 1: 2026, 2: 2027 })
  })
  it('date d\'ajout absente : année en cours (heure de Paris)', () => {
    expect(propose([t(1, 1, 0)], JANVIER_2027)).toBe(2027)
    expect(anneeProposee({ moisEcoute: null }, new Date(Date.UTC(2026, 11, 31, 22, 30)))).toBe(2026)
    expect(anneeProposee({ moisEcoute: null }, new Date(Date.UTC(2026, 11, 31, 23, 30)))).toBe(2027)
  })
  it('l\'année vient de la date d\'ajout, pas de l\'horloge', () => {
    expect(anneeProposee({ moisEcoute: '2025-03-01' }, JANVIER_2027)).toBe(2025)
    expect(anneeProposee({ moisEcoute: 'n\'importe quoi' }, JANVIER_2027)).toBe(2027)
  })
})

describe('aperçu de la note : meilleur score de l\'année de l\'album', () => {
  const a: AlbumEcoute = { albumId: 1, artiste: 'X', titre: 'T', morceaux: 10, coeurs: 5, autreVersion: 0, moisEcoute: '2026-12-01', premierAjout: 1, dernierAjout: 1 }
  const meilleurs = { 2026: 2, 2027: 1.2 } // BO8 : la référence de 2027 est max(1,2 ; 2) = 2
  it('le meilleur score est celui de l\'année saisie', () => {
    expect(referenceDeLAnnee(meilleurs, 2026)).toBe(2)
    expect(referenceDeLAnnee(meilleurs, 2027)).toBe(2) // BO8 : héritée de 2026
    expect(referenceDeLAnnee(meilleurs, 2030)).toBeNull() // année sans album : pas de meilleur score
    expect(referenceDeLAnnee(meilleurs, null)).toBeNull()
  })
  it('la note change quand l\'année change', () => {
    const en2026 = apercu(a, referenceDeLAnnee(meilleurs, 2026), null)
    const en2027 = apercu(a, referenceDeLAnnee(meilleurs, 2027), null)
    expect(en2026.meilleur).toBe(2)
    expect(en2027.meilleur).toBe(2)
    expect(en2027.note).toBe(en2026.note) // BO8 : 2027 hérite du meilleur score de 2026
    expect(apercu(a, referenceDeLAnnee({ 2025: 2, 2026: 1.2 }, 2026), null).meilleur).toBe(1.2) // avant 2027 : réel de l'année seul
  })
})
