import { describe, expect, it } from 'vitest'
import { anneesDisponibles, basculerTri, carteAlbum, colonnesPourAnnee, ligneRouge, texteCellule, trier, triNaturel, triParDefaut } from './anneeLogic'
import type { Album } from './types'

let n = 0
const alb = (p: Partial<Album>): Album => ({ id: ++n, annee: 2026, artiste: 'A', album: 'B', deezer_album_id: null, coeurs: 1, morceaux: 1, score: 1, note: 5, date_ecoute: '2026-08-01', rang_historique: null, format_source: '2023-2026', donnees_brutes: {}, a_verifier: false, ...p })
const cles = (a: number) => colonnesPourAnnee(a).map((c) => c.cle)

describe('colonnes par format', () => {
  it('2006-2007 : rang, artiste', () => {
    expect(cles(2006)).toEqual(['rang', 'artiste'])
    expect(cles(2007)).toEqual(['rang', 'artiste'])
  })
  it('2008-2009 : plus les deux nombres', () => {
    expect(cles(2008)).toEqual(['rang', 'artiste', 'adores', 'pas_mal'])
    expect(cles(2009)).toEqual(['rang', 'artiste', 'adores', 'pas_mal'])
  })
  it('2010-2020 : artiste, album, note, mois', () => {
    expect(cles(2010)).toEqual(['artiste', 'album', 'note', 'mois'])
    expect(cles(2020)).toEqual(['artiste', 'album', 'note', 'mois'])
  })
  it('2021 : artiste, album, cœurs, mois', () => {
    expect(cles(2021)).toEqual(['artiste', 'album', 'coeurs', 'mois'])
  })
  it('2022 et après : cœurs, morceaux, note', () => {
    expect(cles(2022)).toEqual(['artiste', 'album', 'coeurs', 'morceaux', 'note', 'mois'])
    expect(cles(2026)).toEqual(cles(2022))
  })
})

describe('tri', () => {
  it('défaut : note décroissante, rang croissant pour 2006-2009', () => {
    expect(triParDefaut(2026)).toEqual({ cle: 'note', sens: 'desc' })
    expect(triParDefaut(2008)).toEqual({ cle: 'rang', sens: 'asc' })
  })
  it('note décroissante, absentes en dernier', () => {
    const l = [alb({ note: 5 }), alb({ note: null }), alb({ note: 19.9 })]
    expect(trier(l, { cle: 'note', sens: 'desc' }).map((a) => a.note)).toEqual([19.9, 5, null])
    expect(trier(l, { cle: 'note', sens: 'asc' }).map((a) => a.note)).toEqual([5, 19.9, null])
  })
  it('rang croissant', () => {
    const l = [alb({ rang_historique: 3 }), alb({ rang_historique: 1 }), alb({ rang_historique: 2 })]
    expect(trier(l, { cle: 'rang', sens: 'asc' }).map((a) => a.rang_historique)).toEqual([1, 2, 3])
  })
  it('texte : ordre français insensible à la casse et aux accents', () => {
    const l = [alb({ artiste: 'zèbre' }), alb({ artiste: 'Étienne' }), alb({ artiste: 'abel' })]
    expect(trier(l, { cle: 'artiste', sens: 'asc' }).map((a) => a.artiste)).toEqual(['abel', 'Étienne', 'zèbre'])
  })
  it('clic : même colonne inverse, nouvelle colonne nombre décroissante, texte croissant', () => {
    expect(basculerTri({ cle: 'note', sens: 'desc' }, 'note')).toEqual({ cle: 'note', sens: 'asc' })
    expect(basculerTri({ cle: 'note', sens: 'desc' }, 'coeurs')).toEqual({ cle: 'coeurs', sens: 'desc' })
    expect(basculerTri({ cle: 'note', sens: 'desc' }, 'artiste')).toEqual({ cle: 'artiste', sens: 'asc' })
  })
})

describe('cellules', () => {
  it('note à 2 décimales virgule, mois en français, nombres bruts 2008-2009', () => {
    const a = alb({ note: 15.653, donnees_brutes: { titres_adores: 4, titres_pas_mal: 6 } })
    expect(texteCellule(a, 'note')).toBe('15,65')
    expect(texteCellule(a, 'mois')).toBe('août 2026')
    expect(texteCellule(a, 'adores')).toBe('4')
    expect(texteCellule(a, 'pas_mal')).toBe('6')
    expect(texteCellule(alb({ note: null, album: null }), 'album')).toBe('')
  })
})

describe('ligne rouge', () => {
  it('note > 10', () => {
    expect(ligneRouge({ note: 15.65 })).toBe(true)
    expect(ligneRouge({ note: 6.72 })).toBe(false)
    expect(ligneRouge({ note: null })).toBe(false)
  })
})

describe('années', () => {
  it('toutes, la plus récente d\'abord, sans doublon', () => {
    expect(anneesDisponibles([2006, 2026, 2006, 2010])).toEqual([2026, 2010, 2006])
  })
})

describe('carte d\u2019album sur téléphone', () => {
  const texte = (a: Album) => carteAlbum(a).segments.map((g) => g.texte).join(' \u00b7 ')
  it('2022 et après : « 9 / 11 cœurs · 19,94 · juil. 2026 », note en gras', () => {
    const c = carteAlbum(alb({ artiste: 'The Coral', album: '388', coeurs: 9, morceaux: 11, note: 19.9431, date_ecoute: '2026-07-01' }))
    expect(c.titre).toBe('The Coral \u2014 388')
    expect(c.segments.map((g) => g.texte).join(' \u00b7 ')).toBe('9 / 11 c\u0153urs \u00b7 19,94 \u00b7 juil. 2026')
    expect(c.segments.filter((g) => g.gras).map((g) => g.texte)).toEqual(['19,94'])
  })
  it('2010-2020 : « 16,25 · oct. 2011 »', () => {
    expect(texte(alb({ annee: 2011, note: 16.25, date_ecoute: '2011-10-01' }))).toBe('16,25 \u00b7 oct. 2011')
  })
  it('2021 : cœurs seuls, sans note', () => {
    expect(texte(alb({ annee: 2021, coeurs: 7, morceaux: null, note: null, date_ecoute: '2021-03-01' }))).toBe('7 c\u0153urs \u00b7 mars 2021')
  })
  it('2006-2007 : « rang 3 » ; 2008-2009 : plus « 5 adorés · 4 pas mal »', () => {
    expect(texte(alb({ annee: 2006, album: null, rang_historique: 3, note: null, date_ecoute: null }))).toBe('rang 3')
    expect(carteAlbum(alb({ annee: 2006, album: null, artiste: 'Beirut', rang_historique: 3 })).titre).toBe('Beirut')
    expect(texte(alb({ annee: 2009, rang_historique: 2, donnees_brutes: { titres_adores: 1, titres_pas_mal: 2 }, note: null }))).toBe('rang 2 \u00b7 1 ador\u00e9 \u00b7 2 pas mal')
    expect(texte(alb({ annee: 2008, rang_historique: 3, donnees_brutes: { titres_adores: 5, titres_pas_mal: 4 }, note: null }))).toBe('rang 3 \u00b7 5 ador\u00e9s \u00b7 4 pas mal')
  })
  it('valeurs absentes : segments omis', () => {
    expect(texte(alb({ annee: 2015, note: null, date_ecoute: null }))).toBe('')
  })
  it('ordre naturel du tri : texte croissant, nombre décroissant', () => {
    expect(triNaturel('artiste')).toEqual({ cle: 'artiste', sens: 'asc' })
    expect(triNaturel('note')).toEqual({ cle: 'note', sens: 'desc' })
    expect(triNaturel('rang')).toEqual({ cle: 'rang', sens: 'asc' })
  })
})
