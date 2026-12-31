import { describe, expect, it } from 'vitest'
import { dansFenetre, lienArtiste, proposer, raisonEcart, regrouper, titreDeBase, type AlbumDeezer } from './titresLogic'

let n = 0
const alb = (p: Partial<AlbumDeezer>): AlbumDeezer => ({ id: ++n, titre: 'Album', recordType: 'album', releaseDate: '2008-05-01', nbTracks: 10, ...p })

describe('artiste Deezer', () => {
  it('égal après normalisation : exact', () => {
    expect(lienArtiste('Beyoncé', 'BEYONCE')).toBe('exact')
    expect(lienArtiste('Sigur Rós', 'Sigur Ros')).toBe('exact')
  })
  it('variantes signalées', () => {
    expect(lienArtiste('Fiery Furnaces', 'The Fiery Furnaces')).toBe('variante')
    expect(lienArtiste('Two Door Cinema', 'Two Door Cinema Club')).toBe('variante')
    expect(lienArtiste('The National', 'National')).toBe('variante')
  })
  it('un nom d’un mot n’est pas une variante d’un nom plus long', () => {
    expect(lienArtiste('Phoenix', 'Phoenix Jones')).toBeNull()
    expect(lienArtiste('Weezer', 'Weezer Tribute Band')).toBeNull()
  })
  it('noms différents', () => {
    expect(lienArtiste('Beirut', 'Beyonce')).toBeNull()
    expect(lienArtiste('', 'Beirut')).toBeNull()
  })
})

describe('versions écartées, éditions gardées', () => {
  it('single, compilation, live, remix, instrumental écartés', () => {
    expect(raisonEcart({ titre: 'X', recordType: 'single' })).toBe('single')
    expect(raisonEcart({ titre: 'X', recordType: 'compile' })).toBe('compilation')
    expect(raisonEcart({ titre: 'Greatest Hits', recordType: 'album' })).toBe('compilation')
    expect(raisonEcart({ titre: 'X (Live at Y)', recordType: 'album' })).toBe('live')
    expect(raisonEcart({ titre: 'X (Remixes)', recordType: 'album' })).toBe('remix')
    expect(raisonEcart({ titre: 'X (Instrumental)', recordType: 'album' })).toBe('instrumental')
  })
  it('une édition deluxe n’est pas écartée', () => {
    expect(raisonEcart({ titre: 'X (Deluxe Edition)', recordType: 'album' })).toBeNull()
    expect(raisonEcart({ titre: 'X', recordType: 'album' })).toBeNull()
    expect(raisonEcart({ titre: 'X', recordType: 'ep' })).toBeNull()
  })
  it('titre de base', () => {
    expect(titreDeBase('Fleet Foxes (Deluxe)')).toBe(titreDeBase('Fleet Foxes'))
    expect(titreDeBase('Fleet Foxes - Remastered')).toBe(titreDeBase('Fleet Foxes'))
    expect(titreDeBase('Fleet Foxes [Expanded Edition]')).toBe('fleet foxes')
    expect(titreDeBase('Live and Let Die')).toBe('live and let die')
  })
  it('regroupement : l’édition simple est le principal', () => {
    const g = regrouper([alb({ id: 1, titre: 'X (Deluxe)', releaseDate: '2008-01-01' }), alb({ id: 2, titre: 'X', releaseDate: '2008-06-01' })])
    expect(g).toHaveLength(1)
    expect(g[0].principal.id).toBe(2)
    expect(g[0].variantes.map((a) => a.id)).toEqual([1])
  })
})

describe('fenêtre de date', () => {
  it('l’année du classement ou l’année d’avant', () => {
    expect(dansFenetre('2008-03-01', 2008)).toBe(true)
    expect(dansFenetre('2007-12-31', 2008)).toBe(true)
    expect(dansFenetre('2006-12-31', 2008)).toBe(false)
    expect(dansFenetre('2009-01-01', 2008)).toBe(false)
    expect(dansFenetre('', 2008)).toBe(false)
  })
})

describe('proposition', () => {
  it('un seul album dans la fenêtre : unique', () => {
    const p = proposer(2008, [alb({ titre: 'Fleet Foxes', releaseDate: '2008-06-03' }), alb({ titre: 'Autre', releaseDate: '2003-01-01' })], null)
    expect(p.confiance).toBe('unique')
    expect(p.propose?.principal.titre).toBe('Fleet Foxes')
    expect(p.autres).toEqual([])
  })
  it('deux éditions du même album : un seul album, pas « plusieurs »', () => {
    const p = proposer(2008, [alb({ titre: 'X', releaseDate: '2008-06-03' }), alb({ titre: 'X (Deluxe)', releaseDate: '2008-09-01' })], null)
    expect(p.confiance).toBe('unique')
    expect(p.remarques.join(' ')).toMatch(/éditions du même album/)
  })
  it('deux albums différents : plusieurs, les autres listés', () => {
    const p = proposer(2008, [alb({ titre: 'A', releaseDate: '2007-06-03' }), alb({ titre: 'B', releaseDate: '2008-09-01' })], null)
    expect(p.confiance).toBe('plusieurs')
    expect(p.propose?.principal.titre).toBe('A')
    expect(p.autres.map((g) => g.principal.titre)).toEqual(['B'])
  })
  it('un album complet passe avant un EP, même plus récent', () => {
    const p = proposer(2008, [alb({ titre: 'Petit EP', recordType: 'ep', releaseDate: '2007-02-01' }), alb({ titre: 'Grand', releaseDate: '2008-09-01' })], null)
    expect(p.propose?.principal.titre).toBe('Grand')
    expect(proposer(2008, [alb({ titre: 'Petit EP', recordType: 'ep' })], null).remarques.join(' ')).toMatch(/type EP/)
  })
  it('singles, lives et remix ne comptent pas', () => {
    const p = proposer(2008, [alb({ titre: 'A', releaseDate: '2008-01-01' }), alb({ titre: 'S', recordType: 'single', releaseDate: '2008-02-01' }), alb({ titre: 'A (Live)', releaseDate: '2008-03-01' })], null)
    expect(p.confiance).toBe('unique')
    expect(p.remarques.join(' ')).toMatch(/écarté : S \(single\), A \(Live\) \(live\)/)
  })
  it('rien dans la fenêtre : introuvable, albums voisins listés', () => {
    const p = proposer(2008, [alb({ titre: 'Vieux', releaseDate: '2001-01-01' }), alb({ titre: 'Récent', releaseDate: '2013-01-01' })], null)
    expect(p.confiance).toBe('introuvable')
    expect(p.propose).toBeNull()
    expect(p.autres.length).toBe(2)
    expect(p.remarques.join(' ')).toMatch(/aucun album daté de 2007 ou 2008/)
  })
  it('2010 : le nombre de morceaux départage et concorde', () => {
    const p = proposer(2010, [alb({ titre: 'A', releaseDate: '2009-06-03', nbTracks: 9 }), alb({ titre: 'B', releaseDate: '2010-09-01', nbTracks: 12 })], 12)
    expect(p.confiance).toBe('plusieurs')
    expect(p.propose?.principal.titre).toBe('B')
    expect(p.remarques.join(' ')).toMatch(/départagé par nbr_track = 12/)
    expect(p.remarques.join(' ')).toMatch(/nbr_track 12 : concorde/)
  })
  it('2010 : le nombre de morceaux ne concorde pas', () => {
    const p = proposer(2010, [alb({ titre: 'A', releaseDate: '2010-06-03', nbTracks: 9 })], 12)
    expect(p.remarques.join(' ')).toMatch(/ne concorde pas \(Deezer 9\)/)
  })
  it('avant 2010 : pas de comparaison de morceaux', () => {
    const p = proposer(2008, [alb({ titre: 'A', releaseDate: '2008-06-03' })], null)
    expect(p.remarques.join(' ')).not.toMatch(/nbr_track/)
  })
})
