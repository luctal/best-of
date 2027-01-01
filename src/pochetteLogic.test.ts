import { describe, expect, it } from 'vitest'
import { choisirPochette, clesAGarder, cleAlbum, elaguer, RAYON_MEMOIRE, mentions, mentionsCompatibles, cleCache, decalage, decision, ecrireCache, estToucher, indicePourId, indicesACharger, lireCache, lireMode, nouvelIndice, requetesDeezer, toucheNavigation, urlPochetteDeezer, type Geste } from './pochetteLogic'
import type { Candidat } from './morceauxLogic'

const g = (p: Partial<Geste>): Geste => ({ dx: 0, dy: 0, dureeMs: 300, largeur: 390, indice: 5, total: 20, ...p })
const cand = (p: Partial<Candidat>): Candidat => ({ id: 1, titre: 'Pinkerton', artiste: 'Weezer', nbTracks: 10, recordType: 'album', releaseDate: '', ...p })

describe('décision du geste', () => {
  it('tirer à gauche (assez loin) = suivant ; à droite = précédent', () => {
    expect(decision(g({ dx: -150 }))).toBe('suivant')
    expect(decision(g({ dx: 150 }))).toBe('precedent')
  })
  it('petit geste lent : retour', () => {
    expect(decision(g({ dx: -30, dureeMs: 400 }))).toBe('retour')
    expect(decision(g({ dx: 59, dureeMs: 400 }))).toBe('retour')
  })
  it('geste surtout vertical : retour, même long', () => {
    expect(decision(g({ dx: -150, dy: 200 }))).toBe('retour')
    expect(decision(g({ dx: -150, dy: 150 }))).toBe('retour')
  })
  it('petit lancer rapide : accepté ; trop court : refusé', () => {
    expect(decision(g({ dx: -45, dureeMs: 50 }))).toBe('suivant')
    expect(decision(g({ dx: -30, dureeMs: 20 }))).toBe('retour')
  })
  it('bornes : au n° 1 on ne remonte pas, au dernier on n’avance pas', () => {
    expect(decision(g({ dx: 200, indice: 0 }))).toBe('retour')
    expect(decision(g({ dx: -200, indice: 19 }))).toBe('retour')
    expect(decision(g({ dx: -200, indice: 0 }))).toBe('suivant')
    expect(decision(g({ dx: 200, indice: 19 }))).toBe('precedent')
  })
  it('un seul album restant : jamais de changement', () => {
    expect(decision(g({ dx: -200, indice: 0, total: 1 }))).toBe('retour')
    expect(decision(g({ dx: 200, indice: 0, total: 1 }))).toBe('retour')
  })
  it('le seuil suit la largeur de la carte (grand écran)', () => {
    expect(decision(g({ dx: -100, largeur: 800, dureeMs: 600 }))).toBe('retour')
    expect(decision(g({ dx: -210, largeur: 800, dureeMs: 600 }))).toBe('suivant')
  })
  it('un geste = un album', () => {
    expect(nouvelIndice('suivant', 3)).toBe(4)
    expect(nouvelIndice('precedent', 3)).toBe(2)
    expect(nouvelIndice('retour', 3)).toBe(3)
  })
})

describe('suivre le doigt, résister aux bornes', () => {
  it('au milieu : la carte suit exactement le doigt', () => {
    expect(decalage(-80, 5, 20)).toBe(-80)
    expect(decalage(80, 5, 20)).toBe(80)
  })
  it('aux bornes : elle résiste (déplacement réduit)', () => {
    expect(Math.abs(decalage(80, 0, 20))).toBeLessThan(80)
    expect(Math.abs(decalage(-80, 19, 20))).toBeLessThan(80)
    expect(decalage(80, 0, 20)).toBeGreaterThan(0)
  })
  it('un toucher n’est pas un geste', () => {
    expect(estToucher(2, 3)).toBe(true)
    expect(estToucher(40, 0)).toBe(false)
  })
})

describe('clavier', () => {
  it('flèches : droite = suivant, gauche = précédent', () => {
    expect(toucheNavigation('ArrowRight', null, false)).toBe('suivant')
    expect(toucheNavigation('ArrowLeft', null, false)).toBe('precedent')
    expect(toucheNavigation('a', null, false)).toBeNull()
  })
  it('sans effet pendant la saisie dans un champ, ou avec un modificateur', () => {
    expect(toucheNavigation('ArrowRight', { balise: 'INPUT', editable: false }, false)).toBeNull()
    expect(toucheNavigation('ArrowLeft', { balise: 'textarea', editable: false }, false)).toBeNull()
    expect(toucheNavigation('ArrowLeft', { balise: 'SELECT', editable: false }, false)).toBeNull()
    expect(toucheNavigation('ArrowLeft', { balise: 'DIV', editable: true }, false)).toBeNull()
    expect(toucheNavigation('ArrowRight', { balise: 'BUTTON', editable: false }, false)).toBe('suivant')
    expect(toucheNavigation('ArrowRight', null, true)).toBeNull()
  })
})

describe('chargement : affiché, deux suivants, précédent', () => {
  it('au milieu : 4 indices', () => {
    expect(indicesACharger(5, 20).sort((a, b) => a - b)).toEqual([4, 5, 6, 7])
  })
  it('bornes : jamais hors de la liste, jamais toute l’année', () => {
    expect(indicesACharger(0, 20).sort((a, b) => a - b)).toEqual([0, 1, 2])
    expect(indicesACharger(19, 20).sort((a, b) => a - b)).toEqual([18, 19])
    expect(indicesACharger(0, 1)).toEqual([0])
    expect(indicesACharger(100, 140)).toHaveLength(4)
  })
  it('l’album affiché passe en premier', () => {
    expect(indicesACharger(5, 20)[0]).toBe(5)
  })
  it('position d’un album dans l’ordre (ouverture depuis la recherche)', () => {
    expect(indicePourId([{ id: 9 }, { id: 4 }, { id: 7 }], 7)).toBe(2)
    expect(indicePourId([{ id: 9 }], 3)).toBe(-1)
  })
})

describe('pochette : jamais celle d’un autre album', () => {
  it('même artiste et même titre : acceptée', () => {
    expect(choisirPochette('Weezer', 'Pinkerton', [cand({ id: 42 })])?.id).toBe(42)
  })
  it('accents et casse ignorés', () => {
    expect(choisirPochette('beyonce', 'LEMONADE', [cand({ id: 7, artiste: 'Beyoncé', titre: 'Lemonade' })])?.id).toBe(7)
  })
  it('titre voisin (« Coeur » / « Coeur Encore ») : refusé, image neutre', () => {
    expect(choisirPochette('Clara Luciani', 'Coeur', [cand({ artiste: 'Clara Luciani', titre: 'Coeur Encore' })])).toBeNull()
  })
  it('autre artiste : refusé', () => {
    expect(choisirPochette('Weezer', 'Pinkerton', [cand({ artiste: 'Weezer Tribute Band' })])).toBeNull()
  })
  it('version instrumentale ou remix écartée', () => {
    expect(choisirPochette('Weezer', 'Pinkerton', [cand({ id: 1, titre: 'Pinkerton (Instrumental)' }), cand({ id: 2 })])?.id).toBe(2)
    expect(choisirPochette('Weezer', 'Pinkerton', [cand({ id: 1, titre: 'Pinkerton (Remix)' })])).toBeNull()
  })
  it('mentions entre parenthèses ignorées quand elles ne distinguent rien', () => {
    expect(choisirPochette('Weezer', 'Pinkerton (1996)', [cand({ id: 5 })])?.id).toBe(5)
    expect(choisirPochette('Weezer', 'Pinkerton', [cand({ id: 6, titre: 'Pinkerton (Deluxe Edition)' })])?.id).toBe(6)
    expect(choisirPochette('Weezer', 'Pinkerton', [cand({ id: 6, titre: 'Pinkerton [Remastered]' })])?.id).toBe(6)
  })
  it('deux albums qui ne diffèrent que par la mention : refusés (Weezer Blue / White)', () => {
    expect(choisirPochette('Weezer', 'Weezer (White Album)', [cand({ titre: 'Weezer (Blue Album)' })])).toBeNull()
    expect(choisirPochette('Weezer', 'Weezer (White Album)', [cand({ id: 3, titre: 'Weezer (Blue Album)' }), cand({ id: 4, titre: 'Weezer (White Album)' })])?.id).toBe(4)
  })
  it('mention de version de Deezer absente de la base : refusée', () => {
    expect(choisirPochette('Moby', 'Always centered at night', [cand({ artiste: 'Moby', titre: 'always centered at night (3rd Street DJ Mix)' })])).toBeNull()
  })
  it('mentions : lecture', () => {
    expect(mentions('A (B c) [D]')).toEqual(['b c', 'd'])
    expect(mentionsCompatibles('A', 'A')).toBe(true)
    expect(mentionsCompatibles('A (x)', 'A (X)')).toBe(true)
    expect(mentionsCompatibles('A (x)', 'A')).toBe(true)
  })
  it('aucun candidat : refusé', () => {
    expect(choisirPochette('Weezer', 'Pinkerton', [])).toBeNull()
  })
  it('adresse de l’image par identifiant', () => {
    expect(urlPochetteDeezer(302127)).toBe('https://api.deezer.com/album/302127/image?size=big')
  })
  it('recherches : ciblée puis libre', () => {
    expect(requetesDeezer('Weezer', 'Pinkerton')).toEqual(['artist:"Weezer" album:"Pinkerton"', 'Weezer Pinkerton'])
    expect(requetesDeezer('A"B', 'C')[0]).toBe('artist:"A B" album:"C"')
  })
})

describe('cache sur l’appareil', () => {
  it('clé : artiste et album normalisés', () => {
    expect(cleCache('Beyoncé', 'Lemonade')).toBe(cleCache('BEYONCE', ' lemonade '))
    expect(cleCache('A', 'B')).not.toBe(cleCache('A', 'C'))
  })
  it('aller-retour ; identifiants seulement', () => {
    expect(lireCache(ecrireCache({ 'a|b': 12, 'c|d': 0 }))).toEqual({ 'a|b': 12, 'c|d': 0 })
  })
  it('contenu abîmé ou absent : cache vide', () => {
    expect(lireCache(null)).toEqual({})
    expect(lireCache('{pas du json')).toEqual({})
    expect(lireCache('[1,2]')).toEqual({})
    expect(lireCache('{"a":"http://x/y.jpg","b":-3,"c":1.5,"d":7}')).toEqual({ d: 7 })
  })
})

describe('mode retenu', () => {
  it('liste par défaut, pochettes si retenu, valeur inconnue = liste', () => {
    expect(lireMode(null)).toBe('liste')
    expect(lireMode('pochettes')).toBe('pochettes')
    expect(lireMode('liste')).toBe('liste')
    expect(lireMode('autre')).toBe('liste')
  })
})

describe('BO10 : The Sophs / goldstar (réponse réelle de Deezer, 01/01/2027)', () => {
  const c = (id: number, titre: string, artiste: string, nbTracks: number): Candidat => ({ id, titre, artiste, nbTracks, recordType: 'album', releaseDate: '' })
  const reponse = [c(922568711, 'GOLDSTAR', 'The Sophs', 10), c(950962641, 'Goldstar Music La Familia Reggaeton Hits', 'Héctor "El Father"', 13), c(680021821, 'Goldstar', 'Imperial Triumphant', 9)]
  it('« goldstar » trouve l’album 922568711 ; l’ancien titre « gold star » ne trouve que lui aussi, sans prendre un autre artiste', () => {
    expect(choisirPochette('The Sophs', 'goldstar', reponse)?.id).toBe(922568711)
    expect(choisirPochette('Imperial Triumphant', 'goldstar', reponse)?.id).toBe(680021821)
  })
})

describe('BO11 : mémoire bornée', () => {
  const ordre = Array.from({ length: 3240 }, (_, k) => ({ id: k + 1, artiste: 'A', album: `B${k}`, deezer_album_id: null as number | null }))
  it('ne garde que les albums proches de la carte affichée', () => {
    expect(clesAGarder(ordre, 0).size).toBe(RAYON_MEMOIRE + 1)
    expect(clesAGarder(ordre, 1000).size).toBe(2 * RAYON_MEMOIRE + 1)
    expect(clesAGarder(ordre, 3239).size).toBe(RAYON_MEMOIRE + 1)
    expect(clesAGarder(ordre, 1000).has(cleAlbum(ordre[1000 + RAYON_MEMOIRE]))).toBe(true)
    expect(clesAGarder(ordre, 1000).has(cleAlbum(ordre[1000 + RAYON_MEMOIRE + 1]))).toBe(false)
  })
  it('élaguer retire le reste, et rend le même objet si rien à retirer', () => {
    const m: Record<string, string> = {}
    for (let k = 0; k < 200; k++) m[cleAlbum(ordre[k])] = 'x'
    const r = elaguer(m, clesAGarder(ordre, 100))
    expect(Object.keys(r)).toHaveLength(2 * RAYON_MEMOIRE + 1)
    expect(elaguer(r, clesAGarder(ordre, 100))).toBe(r)
  })
})
