// BO6 : recherche de la pochette d'un album sur Deezer, avec mémoire sur l'appareil (identifiants seulement). Impur : réseau, localStorage.
import { chercherAlbumsDeezer } from './deezer'
import type { Candidat } from './morceauxLogic'
import { choisirPochette, CLE_CACHE, cleCache, ecrireCache, lireCache, requetesDeezer, type Cache, type ChoixPochette } from './pochetteLogic'

let cache: Cache | null = null

function lireStockage(): Cache {
  if (cache) return cache
  try {
    cache = lireCache(window.localStorage.getItem(CLE_CACHE))
  } catch {
    cache = {} // stockage absent ou refusé : on travaille sans mémoire
  }
  return cache
}

function ecrireStockage() {
  try {
    window.localStorage.setItem(CLE_CACHE, ecrireCache(lireStockage()))
  } catch {
    /* tolérer l'absence de localStorage */
  }
}

// Identifiant déjà connu (0 = cherché sans succès sûr), sinon undefined.
export const idMemorise = (artiste: string, album: string): number | undefined => lireStockage()[cleCache(artiste, album)]

// Cherche sur Deezer. Résultat : identifiant sûr, ou null (confiance insuffisante). Une panne lève une erreur et ne mémorise rien.
export async function chercherPochette(artiste: string, album: string): Promise<number | null> {
  const connu = idMemorise(artiste, album)
  if (connu !== undefined) return connu === 0 ? null : connu
  let candidats: Candidat[] = []
  let choix: ChoixPochette | null = null
  for (const requete of requetesDeezer(artiste, album)) {
    candidats = [...candidats, ...(await chercherAlbumsDeezer(requete))]
    choix = choisirPochette(artiste, album, candidats)
    if (choix) break
  }
  lireStockage()[cleCache(artiste, album)] = choix ? choix.id : 0
  ecrireStockage()
  return choix ? choix.id : null
}

// Pour le banc : oublier la mémoire.
export function viderMemoire() {
  cache = {}
}
