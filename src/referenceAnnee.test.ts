// BO8 : référence provisoire en début d'année (à partir de 2027), indépendance du réel, doublons d'identifiant Deezer d'une année à l'autre.
import { describe, expect, it } from 'vitest'
import { doublonDansAnnee, messageDoublon } from './adminLogic'
import { meilleursApresRecalcul, referenceDeLAnnee, referenceProvisoire, score } from './calculLogic'
import { anneesEnBase, apercu, indexerBase, libelleDejaEnBase, ligneAEnregistrer, messageMeilleur, type AlbumEcoute } from './ecouteLogic'
import { MSG_DOUBLON, traduireErreur } from './erreursLogic'

const REEL = { 2022: 1.59, 2023: 1.59, 2024: 1.59, 2025: 1.62, 2026: 1.7 }
const alb = (coeurs: number, morceaux: number): AlbumEcoute => ({ albumId: 1, artiste: 'X', titre: 'T', morceaux, coeurs, autreVersion: 0, moisEcoute: '2027-01-01', premierAjout: 1, dernierAjout: 1 })

describe('référence de l\'année', () => {
  it('avant 2027 : le réel de l\'année seul (2022 à 2026 inchangés)', () => {
    for (const a of [2022, 2023, 2024, 2025, 2026]) expect(referenceDeLAnnee(REEL, a)).toBe(REEL[a as keyof typeof REEL])
    expect(referenceDeLAnnee({ 2025: 9, 2026: 1 }, 2026)).toBe(1) // jamais l'année précédente avant 2027
    expect(referenceDeLAnnee({ 2025: 9 }, 2026)).toBeNull()
  })
  it('2027 sans album : hérite de 2026', () => {
    expect(referenceDeLAnnee(REEL, 2027)).toBe(1.7)
  })
  it('2027 sous 1,70 : reste 1,70 ; au-dessus : le réel de 2027', () => {
    expect(referenceDeLAnnee({ ...REEL, 2027: 0.96 }, 2027)).toBe(1.7)
    expect(referenceDeLAnnee({ ...REEL, 2027: 1.75 }, 2027)).toBe(1.75)
    expect(referenceDeLAnnee({ ...REEL, 2027: 1.7 }, 2027)).toBe(1.7)
  })
  it('2028 part du réel de 2027, même sous 1,70', () => {
    expect(referenceDeLAnnee({ ...REEL, 2027: 0.96 }, 2028)).toBe(0.96)
    expect(referenceDeLAnnee({ ...REEL, 2027: 0.96, 2028: 0.5 }, 2028)).toBe(0.96)
    expect(referenceDeLAnnee({ ...REEL, 2027: 0.96, 2028: 1.2 }, 2028)).toBe(1.2)
  })
  it('valeur absente ignorée ; rien du tout : null', () => {
    expect(referenceDeLAnnee({ 2027: 1.3 }, 2027)).toBe(1.3)
    expect(referenceDeLAnnee({}, 2027)).toBeNull()
    expect(referenceDeLAnnee({}, 2026)).toBeNull()
    expect(referenceDeLAnnee(REEL, null)).toBeNull()
  })
})

describe('aperçu et enregistrement en 2027', () => {
  it('6 cœurs sur 10 seul en 2027 : score 0,951, référence 1,70, note 11,19', () => {
    expect(score(6, 10)).toBeCloseTo(0.9509, 3)
    const ap = apercu(alb(6, 10), referenceDeLAnnee(REEL, 2027), null)
    expect(ap.meilleur).toBe(1.7)
    expect(ap.note).toBeCloseTo(11.1875, 3)
    expect(ap.note!.toFixed(2)).toBe('11.19')
  })
  it('album de 2027 à 1,75 : la référence devient 1,75, notes recalculées', () => {
    const ap = apercu(alb(12, 10), referenceDeLAnnee(REEL, 2027), null) // score 1,9017 : plus haut que 1,70, déjà la nouvelle référence à l'aperçu
    expect(ap.meilleur).toBe(1.91)
    const apres = meilleursApresRecalcul(REEL, 2027, 1.75)
    expect(referenceDeLAnnee(apres, 2027)).toBe(1.75)
    expect(apercu(alb(6, 10), referenceDeLAnnee(apres, 2027), null).note!.toFixed(2)).toBe(((score(6, 10)! * 20) / 1.75).toFixed(2))
  })
  it('ligne enregistrée : note sur la référence', () => {
    const l = ligneAEnregistrer(alb(6, 10), { titre: 'T', annee: 2027 }, referenceDeLAnnee(REEL, 2027), null)
    expect(l?.note?.toFixed(2)).toBe('11.19')
    const l26 = ligneAEnregistrer(alb(6, 10), { titre: 'T', annee: 2026 }, referenceDeLAnnee(REEL, 2026), null)
    expect(l26?.note?.toFixed(2)).toBe(((score(6, 10)! * 20) / 1.7).toFixed(2)) // 2026 : même calcul qu'avant
  })
  it('année sans aucune valeur : comportement actuel (l\'album est son propre meilleur)', () => {
    const ap = apercu(alb(6, 10), referenceDeLAnnee({}, 2030), null)
    expect(ap.meilleur).toBe(0.96)
    expect(ap.note!.toFixed(2)).toBe(((score(6, 10)! * 20) / 0.96).toFixed(2))
  })
})

describe('message « nouveau meilleur score » : seulement si la référence change', () => {
  const ref = (m: Record<number, number>, a: number) => referenceDeLAnnee(m, a)
  it('2027 : un album sous 1,70 n\'affiche rien', () => {
    expect(messageMeilleur(2027, ref(REEL, 2027), ref(meilleursApresRecalcul(REEL, 2027, 0.96), 2027))).toBeNull()
  })
  it('2027 : un album au-dessus l\'affiche', () => {
    expect(messageMeilleur(2027, ref(REEL, 2027), ref(meilleursApresRecalcul(REEL, 2027, 1.75), 2027))).toBe("Nouveau meilleur score 2027 : 1,75, notes de l'année recalculées")
  })
  it('2026 : comportement d\'avant (nouveau record, ou rien)', () => {
    expect(messageMeilleur(2026, ref(REEL, 2026), ref(meilleursApresRecalcul(REEL, 2026, 1.72), 2026))).toContain('1,72')
    expect(messageMeilleur(2026, ref(REEL, 2026), ref(meilleursApresRecalcul(REEL, 2026, 1.7), 2026))).toBeNull()
  })
  it('dernier album d\'une année retiré (réel null) : pas de message', () => {
    // la référence retombe sur 1,70 (héritée de 2026) : c'est un changement de référence, signalé comme avant pour 2026
    expect(ref(meilleursApresRecalcul({ ...REEL, 2027: 1.75 }, 2027, null), 2027)).toBe(1.7)
    expect(messageMeilleur(2027, 1.7, null)).toBeNull()
    expect(meilleursApresRecalcul({ ...REEL, 2027: 1.75 }, 2027, null)[2027]).toBeUndefined()
  })
})

describe('mention « notes provisoires »', () => {
  it('2027 sous 1,70 : présente, avec l\'année et la valeur', () => {
    expect(referenceProvisoire({ ...REEL, 2027: 0.96 }, 2027)).toEqual({ anneeSource: 2026, valeur: 1.7 })
    expect(referenceProvisoire(REEL, 2027)).toEqual({ anneeSource: 2026, valeur: 1.7 }) // pas encore d'album
  })
  it('2027 au-dessus de 1,70 ou égal : absente ; 2026 et avant : absente', () => {
    expect(referenceProvisoire({ ...REEL, 2027: 1.75 }, 2027)).toBeNull()
    expect(referenceProvisoire({ ...REEL, 2027: 1.7 }, 2027)).toBeNull()
    for (const a of [2022, 2025, 2026]) expect(referenceProvisoire(REEL, a)).toBeNull()
  })
  it('2028 : provisoire tant qu\'il est sous le réel de 2027', () => {
    expect(referenceProvisoire({ ...REEL, 2027: 1.75, 2028: 1.2 }, 2028)).toEqual({ anneeSource: 2027, valeur: 1.75 })
    expect(referenceProvisoire({ ...REEL, 2027: 1.75, 2028: 1.9 }, 2028)).toBeNull()
  })
})

describe('doublons d\'identifiant Deezer d\'une année à l\'autre', () => {
  const legers = [{ id: 1, annee: 2026, deezer_album_id: 55 }, { id: 2, annee: 2027, deezer_album_id: 55 }, { id: 3, annee: 2026, deezer_album_id: null }]
  it('changer l\'année d\'une ligne vers une année où l\'identifiant existe déjà : refusé', () => {
    expect(doublonDansAnnee(legers, { id: 1, deezer_album_id: 55 }, 2027)).toBe(true)
  })
  it('année libre, même ligne, ou pas d\'identifiant : permis', () => {
    expect(doublonDansAnnee(legers, { id: 1, deezer_album_id: 55 }, 2028)).toBe(false)
    expect(doublonDansAnnee(legers, { id: 1, deezer_album_id: 55 }, 2026)).toBe(false) // c'est elle-même
    expect(doublonDansAnnee(legers, { id: 3, deezer_album_id: null }, 2027)).toBe(false)
  })
  it('messages clairs, jamais l\'erreur brute de la base', () => {
    expect(messageDoublon(2027)).toBe('Cet album est déjà enregistré en 2027 : modifie ou supprime l\'autre ligne.')
    expect(traduireErreur(new Error('duplicate key value violates unique constraint "albums_deezer_unique"'))).toBe(MSG_DOUBLON)
    expect(traduireErreur(new Error('boom'))).toBe('boom')
  })
})

describe('Écoute : un album déjà en base dit dans quelle année', () => {
  const index = indexerBase([
    { artiste: 'Weezer', album: 'Pinkerton', deezer_album_id: 10, annee: 2026 },
    { artiste: 'Weezer', album: 'Pinkerton', deezer_album_id: 10, annee: 2025 },
    { artiste: 'Beirut', album: 'Gulag Orkestar', deezer_album_id: null, annee: 2007 },
  ])
  it('par identifiant : toutes les années, triées', () => {
    expect(anneesEnBase({ albumId: 10, artiste: 'Weezer', titre: 'Pinkerton' }, index)).toEqual([2025, 2026])
  })
  it('par nom', () => {
    expect(anneesEnBase({ albumId: 99, artiste: 'beirut', titre: 'Gulag Orkestar' }, index)).toEqual([2007])
    expect(anneesEnBase({ albumId: 99, artiste: 'Autre', titre: 'Rien' }, index)).toEqual([])
  })
  it('libellés', () => {
    expect(libelleDejaEnBase('id', [2026])).toBe('déjà en base en 2026')
    expect(libelleDejaEnBase('id', [2025, 2026])).toBe('déjà en base en 2025 et 2026')
    expect(libelleDejaEnBase('nom', [2007])).toBe('déjà en base (même nom) en 2007')
    expect(libelleDejaEnBase('id', [])).toBe('déjà en base')
  })
})
