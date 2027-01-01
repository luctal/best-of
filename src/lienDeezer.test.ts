import { describe, expect, it } from 'vitest'
import { cleAlbum, detecterAppareil, indiceSuivi, lienDeezer } from './pochetteLogic'

describe('lienDeezer (BO9, ordinateur)', () => {
  it('identifiant de la base ou trouvé : page de l’album', () => {
    expect(lienDeezer('Beck', 'Sea Change', 123)).toEqual({ href: 'https://www.deezer.com/album/123', libelle: 'Écouter sur Deezer', identifie: true, nouvelOnglet: true })
  })
  it('rien de sûr (0), absent ou invalide : recherche', () => {
    for (const id of [0, null, undefined, -4, 1.5, NaN]) {
      const l = lienDeezer('Beck', 'Sea Change', id)
      expect(l.href).toBe('https://www.deezer.com/search/Beck%20Sea%20Change')
      expect(l.libelle).toBe('Chercher sur Deezer')
      expect(l.identifie).toBe(false)
      expect(l.nouvelOnglet).toBe(true)
    }
  })
  it('sans titre : recherche sur l’artiste seul', () => {
    expect(lienDeezer('Daft Punk', null, null).href).toBe('https://www.deezer.com/search/Daft%20Punk')
    expect(lienDeezer('Daft Punk', '  ', 0).href).toBe('https://www.deezer.com/search/Daft%20Punk')
  })
  it('caractères spéciaux encodés', () => {
    expect(lienDeezer('Simon & Garfunkel', 'Bridge/Over "Troubled" Water', null).href).toBe('https://www.deezer.com/search/Simon%20%26%20Garfunkel%20Bridge%2FOver%20%22Troubled%22%20Water')
    expect(lienDeezer('Étienne Daho', 'Éden', null).href).toBe('https://www.deezer.com/search/%C3%89tienne%20Daho%20%C3%89den')
    expect(lienDeezer('A?B#C', "L'album", undefined).href).toBe('https://www.deezer.com/search/A%3FB%23C%20L\'album')
  })
})

const UA_IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'
const UA_MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15'
const UA_ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36'
const UA_PC = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130 Safari/537.36'

describe('detecterAppareil (BO10)', () => {
  it('iPhone, iPad, iPad déguisé en Mac tactile, Mac sans écran tactile, Android, ordinateur', () => {
    expect(detecterAppareil({ userAgent: UA_IPHONE, maxTouchPoints: 5 })).toBe('ios')
    expect(detecterAppareil({ userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)', maxTouchPoints: 5 })).toBe('ios')
    expect(detecterAppareil({ userAgent: UA_MAC, platform: 'MacIntel', maxTouchPoints: 5 })).toBe('ios')
    expect(detecterAppareil({ userAgent: UA_MAC, platform: 'MacIntel', maxTouchPoints: 0 })).toBe('ordinateur')
    expect(detecterAppareil({ userAgent: UA_ANDROID, maxTouchPoints: 5 })).toBe('android')
    expect(detecterAppareil({ userAgent: UA_PC, maxTouchPoints: 0 })).toBe('ordinateur')
    expect(detecterAppareil({})).toBe('ordinateur')
  })
})

describe('lienDeezer selon l’appareil (BO10)', () => {
  it('iPhone / iPad : deezer:// dans la même fenêtre', () => {
    const l = lienDeezer('Beck', 'Sea Change', 123, 'ios')
    expect(l.href).toBe('deezer://www.deezer.com/album/123')
    expect(l.nouvelOnglet).toBe(false)
    expect(lienDeezer('Simon & Garfunkel', 'Bridge/Over', null, 'ios').href).toBe('deezer://www.deezer.com/search/Simon%20%26%20Garfunkel%20Bridge%2FOver')
  })
  it('Android : intent avec paquet Deezer et repli sur la page web encodée', () => {
    const l = lienDeezer('Beck', 'Sea Change', 123, 'android')
    expect(l.href).toBe('intent://www.deezer.com/album/123#Intent;scheme=deezer;package=deezer.android.app;S.browser_fallback_url=https%3A%2F%2Fwww.deezer.com%2Falbum%2F123;end')
    expect(l.nouvelOnglet).toBe(false)
    expect(lienDeezer('A?B#C', 'D E', 0, 'android').href).toBe('intent://www.deezer.com/search/A%3FB%23C%20D%20E#Intent;scheme=deezer;package=deezer.android.app;S.browser_fallback_url=https%3A%2F%2Fwww.deezer.com%2Fsearch%2FA%253FB%2523C%2520D%2520E;end')
  })
  it('ordinateur : lien https, nouvel onglet', () => {
    expect(lienDeezer('Beck', 'Sea Change', 123, 'ordinateur')).toMatchObject({ href: 'https://www.deezer.com/album/123', nouvelOnglet: true })
  })
})

describe('cleAlbum et indiceSuivi (BO10)', () => {
  const a = { id: 4071, artiste: 'The Sophs', album: 'gold star', deezer_album_id: null as number | null }
  it('rien de changé : même clé (pas de nouvelle recherche)', () => {
    expect(cleAlbum({ ...a })).toBe(cleAlbum(a))
  })
  it('titre, artiste, identifiant ou id changé : autre clé (nouvelle recherche)', () => {
    expect(cleAlbum({ ...a, album: 'goldstar' })).not.toBe(cleAlbum(a))
    expect(cleAlbum({ ...a, artiste: 'The Sophs!' })).not.toBe(cleAlbum(a))
    expect(cleAlbum({ ...a, deezer_album_id: 5 })).not.toBe(cleAlbum(a))
    expect(cleAlbum({ ...a, id: 4072 })).not.toBe(cleAlbum(a))
    expect(cleAlbum({ ...a, album: null })).not.toBe(cleAlbum({ ...a, album: 'null' }))
  })
  it('la carte suit l’album quand l’ordre change ; absent : position gardée, bornée', () => {
    expect(indiceSuivi([{ id: 1 }, { id: 2 }, { id: 3 }], 3, 0)).toBe(2)
    expect(indiceSuivi([{ id: 3 }, { id: 1 }], 3, 2)).toBe(0)
    expect(indiceSuivi([{ id: 1 }, { id: 2 }], 9, 5)).toBe(1)
    expect(indiceSuivi([{ id: 1 }, { id: 2 }], null, 1)).toBe(1)
    expect(indiceSuivi([], null, 3)).toBe(0)
  })
})
