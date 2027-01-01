import { describe, expect, it } from 'vitest'
import {
  anneeDeDate, appliquerSurcharges, argumentsChoix, corrigerNomParDefaut, doublonDeezer, ecrireChoixEnCours, elaguerSurcharges, erreurChoix, estArtisteCollectif,
  libelleMorceaux, libelleType, lireChoixEnCours, lireLienDeezer, messageDoublonDeezer, MSG_FONCTION_ABSENTE, ordonnerResultats, phraseRecherche, tentativesDeRecherche, texteInitial,
} from './choixPochetteLogic'
import type { ItemCarte } from './pochetteLogic'
import type { AlbumLeger } from './types'

describe('lien Deezer collé', () => {
  it('adresse longue d\'album, avec ou sans langue, avec ou sans paramètres', () => {
    expect(lireLienDeezer('https://www.deezer.com/album/4090')).toEqual({ genre: 'album', id: 4090 })
    expect(lireLienDeezer('https://www.deezer.com/fr/album/4090')).toEqual({ genre: 'album', id: 4090 })
    expect(lireLienDeezer('https://www.deezer.com/en/album/4090?utm_source=deezer&utm_content=album-4090')).toEqual({ genre: 'album', id: 4090 })
    expect(lireLienDeezer('https://deezer.com/pt-br/album/123/')).toEqual({ genre: 'album', id: 123 })
    expect(lireLienDeezer('  http://www.deezer.com/album/77#x  ')).toEqual({ genre: 'album', id: 77 })
  })
  it('lien noyé dans un texte de partage', () => {
    expect(lireLienDeezer('Écoute cet album sur Deezer : https://www.deezer.com/fr/album/4093?utm_source=deezer. Bonne écoute !')).toEqual({ genre: 'album', id: 4093 })
    expect(lireLienDeezer('Help (2) — War Child (https://www.deezer.com/album/4093)')).toEqual({ genre: 'album', id: 4093 })
  })
  it('lien de piste : genre piste (l\'album se lit ensuite)', () => {
    expect(lireLienDeezer('https://www.deezer.com/fr/track/3135556?utm_source=x')).toEqual({ genre: 'piste', id: 3135556 })
  })
  it('lien court reconnu par son domaine seulement', () => {
    expect(lireLienDeezer('https://link.deezer.com/s/32abcDEF12')).toEqual({ genre: 'court', url: 'https://link.deezer.com/s/32abcDEF12' })
    expect(lireLienDeezer('Regarde ça https://deezer.page.link/abcDEF, merci')).toEqual({ genre: 'court', url: 'https://deezer.page.link/abcDEF' })
    expect(lireLienDeezer('https://link.deezer.com/')).toEqual({ genre: 'aucun' })
    expect(lireLienDeezer('https://evil.example/link.deezer.com/s/abc')).toEqual({ genre: 'aucun' })
    expect(lireLienDeezer('http://link.deezer.com/s/abc')).toEqual({ genre: 'aucun' }) // jamais en clair
  })
  it('un lien long du même texte passe avant un lien court', () => {
    expect(lireLienDeezer('https://link.deezer.com/s/abc puis https://www.deezer.com/album/5')).toEqual({ genre: 'album', id: 5 })
  })
  it('textes qui ne sont pas un lien d\'album', () => {
    for (const t of ['', 'bonjour', 'https://www.deezer.com/artist/27', 'https://www.deezer.com/album/', 'https://www.deezer.com/album/abc', 'https://www.deezer.com/album/0', 'https://www.deezer.com.evil.org/album/4090', 'https://example.com/album/4090', 'https://www.deezer.com/playlist/123']) {
      expect(lireLienDeezer(t)).toEqual({ genre: 'aucun' })
    }
  })
})

describe('recherches prévues', () => {
  it('artiste normal : « artiste titre », puis titre seul, puis artiste seul', () => {
    expect(tentativesDeRecherche('Weezer', 'Pinkerton')).toEqual([
      { requete: 'Weezer Pinkerton', nom: 'artiste et titre' },
      { requete: 'Pinkerton', nom: 'titre seul' },
      { requete: 'Weezer', nom: 'artiste seul' },
    ])
    expect(texteInitial('Weezer', 'Pinkerton')).toBe('Weezer Pinkerton')
  })
  it('titre absent : artiste seul', () => {
    expect(tentativesDeRecherche('Weezer', null)).toEqual([{ requete: 'Weezer', nom: 'artiste seul' }])
    expect(tentativesDeRecherche('Weezer', '  ')).toEqual([{ requete: 'Weezer', nom: 'artiste seul' }])
  })
  it('artistes collectifs : titre seul d\'abord', () => {
    for (const a of ['VA', 'Various', 'Various Artists', 'Divers', 'Compilation', 'various artists', ' va ']) {
      expect(estArtisteCollectif(a)).toBe(true)
      expect(texteInitial(a, 'Help! A Day In The Life')).toBe('Help! A Day In The Life')
    }
    expect(tentativesDeRecherche('VA', 'Help! A Day In The Life')[1]).toEqual({ requete: 'VA Help! A Day In The Life', nom: 'artiste et titre' })
    expect(estArtisteCollectif('Vampire Weekend')).toBe(false)
    expect(estArtisteCollectif('Diverse')).toBe(false)
  })
  it('pas de doublon quand artiste et titre sont identiques', () => {
    expect(tentativesDeRecherche('Weezer', 'Weezer').map((t) => t.requete)).toEqual(['Weezer Weezer', 'Weezer'])
  })
  it('la phrase dit quelle recherche est affichée', () => {
    expect(phraseRecherche({ requete: 'Pinkerton', nom: 'titre seul' }, false)).toBe('Recherche affichée : « Pinkerton » (titre seul)')
    expect(phraseRecherche({ requete: 'abc', nom: 'titre seul' }, true)).toBe('Recherche : « abc »')
  })
})

describe('ordre des résultats', () => {
  const r = (id: number, annee: number | null) => ({ id, annee })
  const liste = [r(1, 2012), r(2, 2007), r(3, null), r(4, 2006), r(5, 2008), r(6, 2009)]
  it('2008 : sortis en 2008 ou 2007 d\'abord, marqués, ordre de Deezer conservé', () => {
    const o = ordonnerResultats(liste, 2008)
    expect(o.map((x) => x.id)).toEqual([2, 5, 1, 3, 4, 6])
    expect(o.map((x) => x.prioritaire)).toEqual([true, true, false, false, false, false])
  })
  it('2006 : 2006 et 2005', () => {
    const o = ordonnerResultats([r(1, 2005), r(2, 2010), r(3, 2006), r(4, 2004)], 2006)
    expect(o.map((x) => x.id)).toEqual([1, 3, 2, 4])
    expect(o.filter((x) => x.prioritaire).length).toBe(2)
  })
  it('2010 : 2010 et 2009 ; 2011 et 2005 : rien ne bouge', () => {
    expect(ordonnerResultats(liste, 2010).map((x) => x.id)).toEqual([6, 1, 2, 3, 4, 5])
    for (const a of [2011, 2005, 2026, null]) {
      const o = ordonnerResultats(liste, a)
      expect(o.map((x) => x.id)).toEqual([1, 2, 3, 4, 5, 6])
      expect(o.every((x) => !x.prioritaire)).toBe(true)
    }
  })
  it('une compilation ou une édition n\'est jamais retirée', () => {
    expect(ordonnerResultats([r(1, 2008), r(2, 1999)], 2008).length).toBe(2)
  })
})

describe('libellés', () => {
  it('année, type, morceaux', () => {
    expect(anneeDeDate('2008-03-04')).toBe(2008)
    expect(anneeDeDate('')).toBeNull()
    expect(anneeDeDate(undefined)).toBeNull()
    expect(libelleType('album')).toBe('Album')
    expect(libelleType('ep')).toBe('EP')
    expect(libelleType('single')).toBe('Single')
    expect(libelleType('compile')).toBe('Compilation')
    expect(libelleMorceaux(19)).toBe('19 morceaux')
    expect(libelleMorceaux(1)).toBe('1 morceau')
    expect(libelleMorceaux(null)).toBe('? morceaux')
  })
})

const CODE = 'code-de-test'
describe('contenu envoyé à la base', () => {
  it('sans correction de nom : les noms partent à null (inchangés)', () => {
    expect(argumentsChoix(CODE, 4090, 86258482, null)).toEqual({ p_code: CODE, p_id: 4090, p_deezer_album_id: 86258482, p_artiste: null, p_album: null })
  })
  it('avec correction : noms de Deezer, sans espaces autour', () => {
    expect(argumentsChoix(CODE, 4090, 5, { artiste: ' Various Artists ', album: ' Help! A Day In The Life ' })).toEqual({ p_code: CODE, p_id: 4090, p_deezer_album_id: 5, p_artiste: 'Various Artists', p_album: 'Help! A Day In The Life' })
  })
  it('un nom vide de Deezer ne remplace rien', () => {
    expect(argumentsChoix(CODE, 1, 5, { artiste: '', album: 'X' })).toEqual({ p_code: CODE, p_id: 1, p_deezer_album_id: 5, p_artiste: null, p_album: 'X' })
  })
  it('retirer le choix : identifiant null, noms inchangés', () => {
    expect(argumentsChoix(CODE, 1, null, null)).toEqual({ p_code: CODE, p_id: 1, p_deezer_album_id: null, p_artiste: null, p_album: null })
  })
  it('case « Corriger aussi le nom » : cochée seulement si le titre manque', () => {
    expect(corrigerNomParDefaut(null)).toBe(true)
    expect(corrigerNomParDefaut('')).toBe(true)
    expect(corrigerNomParDefaut('  ')).toBe(true)
    expect(corrigerNomParDefaut('Pinkerton')).toBe(false)
  })
})

describe('doublon dans l\'année', () => {
  const l = (id: number, annee: number, d: number | null, artiste = 'A', album: string | null = 'B'): AlbumLeger => ({ id, annee, artiste, album, deezer_album_id: d, format_source: 'x' } as AlbumLeger)
  const legers = [l(1, 2026, 100), l(2, 2026, null), l(3, 2025, 200), l(4, 2026, 300, 'War child record', 'Help (2)')]
  it('même année, même album Deezer : la ligne est nommée', () => {
    const d = doublonDeezer(legers, 2, 300)
    expect(d?.id).toBe(4)
    expect(messageDoublonDeezer(d!)).toContain('War child record — Help (2)')
    expect(messageDoublonDeezer(d!)).toContain('Rien n\'a été écrit')
  })
  it('autre année : autorisé ; la ligne elle-même : autorisé ; inconnu : autorisé', () => {
    expect(doublonDeezer(legers, 2, 200)).toBeNull()
    expect(doublonDeezer(legers, 1, 100)).toBeNull()
    expect(doublonDeezer(legers, 2, 999)).toBeNull()
    expect(doublonDeezer(legers, 99, 100)).toBeNull()
  })
  it('ligne sans titre : nommée par l\'artiste', () => {
    expect(messageDoublonDeezer(l(8, 2026, 1, 'Weezer', null))).toContain('« Weezer »')
  })
})

describe('effet immédiat sur la carte', () => {
  const it1 = (id: number, artiste: string, album: string | null, d: number | null): ItemCarte => ({ id, artiste, album, deezer_album_id: d, rang: 1, numero: 'n° 1', segments: [], marques: [], rouge: false, aVerifier: false })
  const base = [it1(1, 'VA', null, null), it1(2, 'B', 'b', 5)]
  it('applique l\'identifiant et, si demandé, les noms ; le reste ne bouge pas', () => {
    const o = appliquerSurcharges(base, { 1: { deezer_album_id: 9, artiste: 'Various Artists', album: 'Help!' } })
    expect(o[0]).toMatchObject({ id: 1, artiste: 'Various Artists', album: 'Help!', deezer_album_id: 9, rang: 1, numero: 'n° 1' })
    expect(o[1]).toBe(base[1])
    expect(appliquerSurcharges(base, { 2: { deezer_album_id: null } })[1]).toMatchObject({ artiste: 'B', album: 'b', deezer_album_id: null })
    expect(appliquerSurcharges(base, {})).toBe(base)
  })
  it('la surcharge disparaît quand la base relue dit la même chose', () => {
    const s = { 1: { deezer_album_id: 9, album: 'Help!' }, 2: { deezer_album_id: null } }
    const relu = [it1(1, 'VA', 'Help!', 9), it1(2, 'B', 'b', 5)]
    expect(elaguerSurcharges(s, relu)).toEqual({ 2: { deezer_album_id: null } })
    expect(elaguerSurcharges(s, base)).toEqual(s)
  })
})

describe('fenêtre gardée sur l\'appareil', () => {
  it('aller-retour', () => {
    expect(lireChoixEnCours(ecrireChoixEnCours({ id: 4090, origine: 'carte' }))).toEqual({ id: 4090, origine: 'carte' })
    expect(lireChoixEnCours(ecrireChoixEnCours({ id: 7, origine: 'edition' }))).toEqual({ id: 7, origine: 'edition' })
  })
  it('contenu absent ou abîmé : rien', () => {
    for (const b of [null, undefined, '', 'x', '{}', '{"id":0,"origine":"carte"}', '{"id":3,"origine":"autre"}', '{"id":"3","origine":"carte"}']) expect(lireChoixEnCours(b)).toBeNull()
  })
})

describe('erreurs propres au choix', () => {
  it('fonction absente de la base', () => {
    expect(erreurChoix(new Error('Could not find the function public.choisir_album_deezer(p_album, p_artiste, p_code, p_deezer_album_id, p_id) in the schema cache'))).toBe(MSG_FONCTION_ABSENTE)
  })
  it('autres cas', () => {
    expect(erreurChoix(new Error('album introuvable'))).toBe("Cette ligne n'existe plus.")
    expect(erreurChoix(new Error('code invalide'))).toBeNull() // traduit ailleurs
    expect(erreurChoix(new Error('Failed to fetch'))).toBeNull()
  })
})
