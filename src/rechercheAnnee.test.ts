import { describe, expect, it } from 'vitest'
import { construireIndex, detailCarteRecherche, filtrer, FILTRES_VIDES, rechercheActive, rechercher } from './allTimeLogic'
import type { LigneAllTime, LigneRecherche } from './types'

let n = 0
const r = (p: Partial<LigneRecherche>): LigneRecherche => ({ id: ++n, annee: 2019, artiste: 'A', album: 'B', note: 10, coeurs: null, rang_historique: null, a_verifier: false, ...p })

const index = construireIndex([
  r({ artiste: 'Clara Luciani', album: 'Cœur', annee: 2021, note: null }),
  r({ artiste: 'Weezer', album: 'SZNZ', annee: 2022, note: 19.79 }),
  r({ artiste: 'Black Country, New Road', album: 'Ants From Up There', annee: 2022, note: 19.93 }),
  r({ artiste: 'Weezer', album: 'Weezer (Blue Album)', annee: 2010, note: 15 }),
  r({ artiste: 'Weezer', album: 'Pinkerton', annee: 2010, note: 17 }),
  r({ artiste: 'Beirut', album: null, annee: 2006, note: null, rang_historique: 1 }),
  r({ artiste: 'Fiery Furnaces', album: null, annee: 2006, note: null, rang_historique: 2 }),
  r({ artiste: 'Beyoncé', album: 'Lemonade', annee: 2016, note: 12 }),
])
const noms = (q: string) => rechercher(index, q).map((e) => `${e.artiste}|${e.annee}`)

describe('recherche sur toutes les années', () => {
  it('accent : « coeur » trouve « Cœur »… et « Cœur » trouve « coeur »', () => {
    expect(noms('coeur')).toEqual(['Clara Luciani|2021'])
    expect(noms('CŒUR')).toEqual(['Clara Luciani|2021'])
  })
  it('casse ignorée, accent de l’artiste ignoré', () => {
    expect(noms('WEEZER')).toHaveLength(3)
    expect(noms('beyonce')).toEqual(['Beyoncé|2016'])
  })
  it('un mot au milieu de l’artiste ou de l’album', () => {
    expect(noms('country')).toEqual(['Black Country, New Road|2022'])
    expect(noms('from up')).toEqual(['Black Country, New Road|2022'])
    expect(noms('blue')).toEqual(['Weezer|2010'])
  })
  it('artiste seul en 2006-2007 (sans album) trouvé', () => {
    expect(noms('beirut')).toEqual(['Beirut|2006'])
    expect(noms('furnaces')).toEqual(['Fiery Furnaces|2006'])
  })
  it('tri : année décroissante puis rang dans l’année', () => {
    expect(rechercher(index, 'weezer').map((e) => [e.annee, e.rang])).toEqual([[2022, 2], [2010, 1], [2010, 2]])
  })
  it('rang dans l’année : par note décroissante, ex aequo au même rang ; rang_historique avant 2010', () => {
    const e = construireIndex([r({ annee: 2015, note: 18 }), r({ annee: 2015, note: 18 }), r({ annee: 2015, note: 12 }), r({ annee: 2015, note: null }), r({ annee: 2008, note: null, rang_historique: 7 }), r({ annee: 2009, note: 15, rang_historique: 3 }), r({ annee: 2009, note: 18, rang_historique: 5 })])
    expect(e.map((x) => x.rang)).toEqual([1, 1, 3, null, 7, 3, 5])
  })
  it('sans rang : en dernier dans son année', () => {
    const e = construireIndex([r({ artiste: 'zz', annee: 2021, note: null, id: 9001 }), r({ artiste: 'zz', annee: 2021, note: null, coeurs: 5, id: 9002 })])
    expect(rechercher(e, 'zz').map((x) => x.id)).toEqual([9002, 9001])
  })
  it('BO6 : 2021 a un rang par les cœurs (ex aequo au même rang), sans cœurs : pas de rang', () => {
    const e = construireIndex([r({ annee: 2021, note: null, coeurs: 4 }), r({ annee: 2021, note: null, coeurs: 9 }), r({ annee: 2021, note: null, coeurs: 4 }), r({ annee: 2021, note: null, coeurs: null })])
    expect(e.map((x) => x.rang)).toEqual([2, 1, 2, null])
  })
  it('moins de 2 caractères : pas de recherche', () => {
    expect(rechercheActive('w')).toBe(false)
    expect(rechercheActive(' é ')).toBe(false)
    expect(rechercheActive('we')).toBe(true)
    expect(rechercher(index, 'w')).toEqual([])
    expect(rechercher(index, '')).toEqual([])
  })
  it('plusieurs mots : tous requis', () => {
    expect(noms('weezer pinkerton')).toEqual(['Weezer|2010'])
    expect(noms('weezer lemonade')).toEqual([])
  })
  it('même logique que All time (partagée)', () => {
    const l: LigneAllTime = { id: 1, annee: 2021, artiste: 'Clara Luciani', album: 'Cœur', note: null, centile: 1, rang_all_time: 1, approximatif: false, provisoire: false }
    expect(filtrer([l], { ...FILTRES_VIDES, recherche: 'coeur' })).toHaveLength(1)
    expect(filtrer([l], { ...FILTRES_VIDES, recherche: 'coeur luciani' })).toHaveLength(1)
    expect(filtrer([l], { ...FILTRES_VIDES, recherche: 'coeur zzz' })).toHaveLength(0)
  })
  it('carte : année, rang, note en gras ; 2006-2009 sans note', () => {
    expect(detailCarteRecherche({ annee: 2019, rang: 3, note: 17.05 })).toEqual([{ texte: '2019' }, { texte: 'rang 3' }, { texte: 'note 17,05', gras: true }])
    expect(detailCarteRecherche({ annee: 2008, rang: 4, note: 9 })).toEqual([{ texte: '2008' }, { texte: 'rang 4' }])
  })
})
