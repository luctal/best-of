import { describe, expect, it } from 'vitest'
import { lienDeezer } from './pochetteLogic'

describe('lienDeezer (BO9)', () => {
  it('identifiant de la base ou trouvé : page de l’album', () => {
    expect(lienDeezer('Beck', 'Sea Change', 123)).toEqual({ href: 'https://www.deezer.com/album/123', libelle: 'Écouter sur Deezer', identifie: true })
  })
  it('rien de sûr (0), absent ou invalide : recherche', () => {
    for (const id of [0, null, undefined, -4, 1.5, NaN]) {
      const l = lienDeezer('Beck', 'Sea Change', id)
      expect(l.href).toBe('https://www.deezer.com/search/Beck%20Sea%20Change')
      expect(l.libelle).toBe('Chercher sur Deezer')
      expect(l.identifie).toBe(false)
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
