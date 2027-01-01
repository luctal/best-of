import { describe, expect, it } from 'vitest'
import { anneesPresentes, filtreReplieActif, itemsAllTime, calculerRangs, construireIndex, detailCarteAllTime, estAdresseAllTime, filtrer, FILTRES_VIDES, formaterCentile, formaterEntier, marques, nomAlbum, repartition, resteAAfficher, simplifier, texteTotal, trancheSuivante, trierParRang, versLigneAllTime } from './allTimeLogic'
import type { LigneAllTime } from './types'

let n = 0
const l = (p: Partial<LigneAllTime>): LigneAllTime => ({ id: ++n, annee: 2019, artiste: 'A', album: 'B', note: 10, centile: 50, rang_all_time: 100, approximatif: false, provisoire: false, ...p })

const jeu = [
  l({ artiste: 'Vampire Weekend', album: 'Father of The Bride', annee: 2019, rang_all_time: 1, centile: 99.97 }),
  l({ artiste: 'Beyoncé', album: 'Lemonade', annee: 2016, rang_all_time: 2 }),
  l({ artiste: 'Weezer', album: 'Weezer (Blue Album)', annee: 2010, rang_all_time: 50 }),
  l({ artiste: 'Weezer', album: 'Pacific Daydream', annee: 2022, rang_all_time: 50 }),
  l({ artiste: 'The Coral', album: '388', annee: 2026, rang_all_time: 51, provisoire: true }),
  l({ artiste: 'Beirut', album: null, annee: 2006, rang_all_time: 100, approximatif: true, note: null }),
  l({ artiste: 'Z', album: 'Y', annee: 2008, rang_all_time: 101 }),
]

describe('filtrer', () => {
  it('sans filtre : tout', () => expect(filtrer(jeu, FILTRES_VIDES)).toHaveLength(7))
  it('Top 50 : rang <= 50, ex aequo gardés (au moins 50 lignes en vrai)', () => {
    expect(filtrer(jeu, { ...FILTRES_VIDES, top: 50 }).map((x) => x.rang_all_time)).toEqual([1, 2, 50, 50])
  })
  it('Top 100 : rang 100 inclus, 101 exclu', () => {
    const r = filtrer(jeu, { ...FILTRES_VIDES, top: 100 }).map((x) => x.rang_all_time)
    expect(r).toContain(100)
    expect(r).not.toContain(101)
  })
  it('période : bornes incluses, de/a inversés tolérés, une seule borne possible', () => {
    expect(filtrer(jeu, { ...FILTRES_VIDES, de: 2022, a: 2026 }).map((x) => x.annee).sort()).toEqual([2022, 2026])
    expect(filtrer(jeu, { ...FILTRES_VIDES, de: 2026, a: 2022 }).map((x) => x.annee).sort()).toEqual([2022, 2026])
    expect(filtrer(jeu, { ...FILTRES_VIDES, de: 2022, a: null })).toHaveLength(2)
    expect(filtrer(jeu, { ...FILTRES_VIDES, de: null, a: 2008 }).map((x) => x.annee).sort()).toEqual([2006, 2008])
  })
  it('recherche : artiste ou album, sans accents ni casse, tous les mots', () => {
    expect(filtrer(jeu, { ...FILTRES_VIDES, recherche: 'weezer' })).toHaveLength(2)
    expect(filtrer(jeu, { ...FILTRES_VIDES, recherche: 'BEYONCE' })).toHaveLength(1)
    expect(filtrer(jeu, { ...FILTRES_VIDES, recherche: 'blue weezer' })).toHaveLength(1)
    expect(filtrer(jeu, { ...FILTRES_VIDES, recherche: 'lemonade' })).toHaveLength(1)
    expect(filtrer(jeu, { ...FILTRES_VIDES, recherche: '   ' })).toHaveLength(7)
  })
  it('filtres combinés ; le rang reste celui de la vue', () => {
    const r = filtrer(jeu, { top: 50, de: 2020, a: null, recherche: 'weezer' })
    expect(r).toHaveLength(1)
    expect(r[0].rang_all_time).toBe(50)
  })
})

describe('tri, années, répartition', () => {
  it('trierParRang : rang puis id', () => {
    const t = trierParRang([jeu[3], jeu[0], jeu[2]])
    expect(t.map((x) => x.id)).toEqual([jeu[0].id, jeu[2].id, jeu[3].id])
    const inverse = trierParRang([l({ id: 1, rang_all_time: 9 }), l({ id: 2, rang_all_time: 3 })])
    expect(inverse.map((x) => x.id)).toEqual([2, 1])
  })
  it('anneesPresentes croissantes', () => expect(anneesPresentes(jeu)).toEqual([2006, 2008, 2010, 2016, 2019, 2022, 2026]))
  it('répartition : récentes d\'abord, comptes exacts', () => {
    expect(repartition([...jeu, l({ annee: 2019 })]).slice(0, 2)).toEqual([{ annee: 2026, n: 1 }, { annee: 2022, n: 1 }])
    expect(repartition([...jeu, l({ annee: 2019 })]).find((r) => r.annee === 2019)?.n).toBe(2)
    expect(repartition([])).toEqual([])
  })
})

describe('tranches', () => {
  it('suivante : +200, plafonnée au total', () => {
    expect(trancheSuivante(200, 3225)).toBe(400)
    expect(trancheSuivante(3200, 3225)).toBe(3225)
    expect(trancheSuivante(200, 50)).toBe(50)
  })
  it('reste', () => {
    expect(resteAAfficher(200, 3225)).toBe(3025)
    expect(resteAAfficher(300, 100)).toBe(0)
  })
})

describe('formats', () => {
  it('centile à la française', () => {
    expect(formaterCentile(99.97)).toBe('99,97')
    expect(formaterCentile(50)).toBe('50,00')
    expect(formaterCentile(0.5)).toBe('0,50')
  })
  it('entier avec espace insécable', () => {
    expect(formaterEntier(3225)).toBe('3 225')
    expect(formaterEntier(999)).toBe('999')
    expect(formaterEntier(1234567)).toBe('1 234 567')
  })
  it('total : brut, ou filtré sur total', () => {
    expect(texteTotal(3225, 3225)).toBe('3 225 albums')
    expect(texteTotal(1, 1)).toBe('1 album')
    expect(texteTotal(120, 3225)).toBe('120 albums sur 3 225')
    expect(texteTotal(0, 3225)).toBe('0 album sur 3 225')
  })
  it('nom et marques', () => {
    expect(nomAlbum({ artiste: 'A', album: 'B' })).toBe('A — B')
    expect(nomAlbum({ artiste: 'A', album: null })).toBe('A')
    expect(marques({ provisoire: true, approximatif: false })).toEqual(['provisoire'])
    expect(marques({ provisoire: false, approximatif: true })).toEqual(['approx.'])
    expect(marques({ provisoire: false, approximatif: false })).toEqual([])
  })
  it('détail de carte : rang, année, centile, note en gras ; sans note, pas de note', () => {
    expect(detailCarteAllTime(l({ rang_all_time: 12, annee: 2019, centile: 99.74, note: 16.25 }))).toEqual([{ texte: 'n° 12' }, { texte: '2019' }, { texte: 'centile 99,74' }, { texte: 'note 16,25', gras: true }])
    expect(detailCarteAllTime(l({ note: null })).map((s) => s.texte).join(' ')).not.toContain('note')
  })
  it('simplifier', () => expect(simplifier('  Beyoncé ')).toBe('beyonce'))
})

describe('lecture de la vue et lien direct', () => {
  it('numeric en texte, booléens stricts', () => {
    const r = versLigneAllTime({ id: 5, annee: '2019', artiste: 'X', album: null, note: '18.69', centile: '99.97', rang_all_time: '1', approximatif: false, provisoire: true })
    expect(r).toEqual({ id: 5, annee: 2019, artiste: 'X', album: null, note: 18.69, centile: 99.97, rang_all_time: 1, approximatif: false, provisoire: true })
    expect(versLigneAllTime({ id: 1, annee: 2006, artiste: 'X', note: null, centile: 1, rang_all_time: 3, approximatif: null, provisoire: undefined }).approximatif).toBe(false)
  })
  it('adresse #all-time', () => {
    expect(estAdresseAllTime('#all-time')).toBe(true)
    expect(estAdresseAllTime('')).toBe(false)
    expect(estAdresseAllTime('#annee')).toBe(false)
  })
})

describe('ex aequo à 0,000001 près (BO10)', () => {
  const l = (id: number, note: number) => ({ annee: 2026, note, coeurs: 10, rang_historique: null, id })
  it('18.6458022642483906 et 18.6458022642483882 : même rang', () => {
    expect(calculerRangs([l(1, 18.6458022642483906), l(2, 18.6458022642483882), l(3, 18.6458022642483882), l(4, 18.6458022642483882)])).toEqual([1, 1, 1, 1])
  })
  it('18,64 et 18,65 : rangs différents', () => {
    expect(calculerRangs([l(1, 18.64), l(2, 18.65)])).toEqual([2, 1])
  })
  it('écart juste sous et juste au-dessus du seuil', () => {
    expect(calculerRangs([l(1, 10.0000009), l(2, 10)])).toEqual([1, 1])
    expect(calculerRangs([l(1, 10.000002), l(2, 10)])).toEqual([1, 2])
  })
  it('un ex aequo pèse comme un seul : le suivant prend le rang 3', () => {
    expect(calculerRangs([l(1, 18.6458022642483906), l(2, 18.6458022642483882), l(3, 15)])).toEqual([1, 1, 3])
  })
  it('la recherche classe avec la même règle', () => {
    const idx = construireIndex([
      { id: 1, annee: 2026, artiste: 'A', album: 'x', note: 18.6458022642483906, coeurs: 10, rang_historique: null, a_verifier: false },
      { id: 2, annee: 2026, artiste: 'A', album: 'y', note: 18.6458022642483882, coeurs: 10, rang_historique: null, a_verifier: false },
    ])
    expect(idx.map((e) => e.rang)).toEqual([1, 1])
  })
})

describe('BO11 : cartes All time', () => {
  const ids = new Map<number, number | null>([[jeu[0].id, 777], [jeu[1].id, null]])
  const items = itemsAllTime(jeu, ids)
  it('numéro du classement général, sans total ; ex aequo : même numéro', () => {
    expect(items.map((i) => i.numero)).toEqual(['n° 1', 'n° 2', 'n° 50', 'n° 50', 'n° 51', 'n° 100', 'n° 101'])
    expect(items.map((i) => i.rang)).toEqual([1, 2, 50, 50, 51, 100, 101])
  })
  it('numéro et ordre restent ceux du classement général quand la liste est filtrée', () => {
    const f = itemsAllTime(filtrer(jeu, { ...FILTRES_VIDES, recherche: 'weezer' }), ids)
    expect(f.map((i) => i.numero)).toEqual(['n° 50', 'n° 50'])
  })
  it('identifiant Deezer rapproché par id ; absent de la liste légère : null', () => {
    expect(items[0].deezer_album_id).toBe(777)
    expect(items[1].deezer_album_id).toBeNull()
    expect(items[2].deezer_album_id).toBeNull()
  })
  it('infos : année, centile, note en gras ; sans note : pas de segment note', () => {
    expect(items[0].segments).toEqual([{ texte: '2019' }, { texte: 'centile 99,97' }, { texte: 'note 10,00', gras: true }])
    expect(items[5].segments.map((g) => g.texte)).toEqual(['2006', 'centile 50,00'])
  })
  it('marques provisoire et approx. ; rouge seulement au-dessus de 10', () => {
    expect(items[4].marques).toEqual(['provisoire'])
    expect(items[5].marques).toEqual(['approx.'])
    expect(items[0].marques).toEqual([])
    const haut = itemsAllTime([l({ note: 10.01 }), l({ note: 10 }), l({ note: null })], new Map())
    expect(haut.map((i) => i.rouge)).toEqual([true, false, false])
  })
  it('filtre replié actif : période ou recherche, pas le Top', () => {
    expect(filtreReplieActif(FILTRES_VIDES)).toBe(false)
    expect(filtreReplieActif({ ...FILTRES_VIDES, top: 50 })).toBe(false)
    expect(filtreReplieActif({ ...FILTRES_VIDES, de: 2010 })).toBe(true)
    expect(filtreReplieActif({ ...FILTRES_VIDES, a: 2015 })).toBe(true)
    expect(filtreReplieActif({ ...FILTRES_VIDES, recherche: 'weezer' })).toBe(true)
    expect(filtreReplieActif({ ...FILTRES_VIDES, recherche: '   ' })).toBe(false)
  })
})
