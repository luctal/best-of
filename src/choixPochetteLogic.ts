// BO12 partie 2 : choisir la pochette à la main (mode admin). Logique pure : lecture d'un lien collé, recherches prévues,
// ordre des résultats, contenu envoyé à la base, doublon dans l'année. Sans React, sans DOM, sans réseau.
import type { ItemCarte } from './pochetteLogic'
import type { AlbumLeger } from './types'

// ---- Lien Deezer collé ----
export type LienLu =
  | { genre: 'album'; id: number }
  | { genre: 'piste'; id: number } // une piste : l'album se lit ensuite sur Deezer
  | { genre: 'court'; url: string } // link.deezer.com, deezer.page.link : l'identifiant n'est pas dans l'adresse
  | { genre: 'aucun' }

const HOTES_COURTS = ['link.deezer.com', 'deezer.page.link']
const LANGUE = '(?:[a-z]{2}(?:-[a-z]{2})?/)?'
const RE_DEEZER = new RegExp(`^(?:https?://|deezer://)(?:www\\.|m\\.)?deezer\\.com/${LANGUE}(album|track)/(\\d{1,12})(?:[/?#].*)?$`, 'i')

// Le texte peut être un lien seul ou un message de partage qui contient le lien : le premier lien reconnu l'emporte (long avant court).
export function lireLienDeezer(texte: string): LienLu {
  const liens = (texte.match(/(?:https?:\/\/|deezer:\/\/)[^\s<>"'«»]+/gi) ?? []).map((l) => l.replace(/[).,;!?]+$/, ''))
  let court: string | null = null
  for (const l of liens) {
    const m = RE_DEEZER.exec(l)
    if (m) {
      const id = Number(m[2])
      if (!Number.isSafeInteger(id) || id <= 0) continue
      return m[1].toLowerCase() === 'album' ? { genre: 'album', id } : { genre: 'piste', id }
    }
    if (court === null) {
      try {
        const u = new URL(l)
        if (u.protocol === 'https:' && HOTES_COURTS.includes(u.hostname.toLowerCase()) && u.pathname.length > 1) court = `https://${u.hostname.toLowerCase()}${u.pathname}${u.search}`
      } catch {
        /* pas une adresse */
      }
    }
  }
  return court !== null ? { genre: 'court', url: court } : { genre: 'aucun' }
}

// ---- Recherches prévues ----
const sansAccent = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
const COLLECTIFS = new Set(['va', 'v a', 'v.a.', 'v.a', 'various', 'various artists', 'divers', 'compilation', 'artistes varies', 'multi-interpretes'])
export const estArtisteCollectif = (artiste: string): boolean => COLLECTIFS.has(sansAccent(artiste))

export type NomRecherche = 'artiste et titre' | 'titre seul' | 'artiste seul'
export interface Tentative { requete: string; nom: NomRecherche }

// Première tentative = texte prérempli. Les suivantes ne servent que si la précédente ne rend rien.
export function tentativesDeRecherche(artiste: string, album: string | null): Tentative[] {
  const a = artiste.trim()
  const t = (album ?? '').trim()
  const liste: Tentative[] = []
  const ajoute = (requete: string, nom: NomRecherche) => {
    if (requete !== '' && !liste.some((x) => x.requete.toLowerCase() === requete.toLowerCase())) liste.push({ requete, nom })
  }
  if (t === '') {
    ajoute(a, 'artiste seul')
  } else if (estArtisteCollectif(a)) {
    ajoute(t, 'titre seul')
    ajoute(`${a} ${t}`, 'artiste et titre')
  } else {
    ajoute(`${a} ${t}`, 'artiste et titre')
    ajoute(t, 'titre seul')
    ajoute(a, 'artiste seul')
  }
  return liste
}

export const texteInitial = (artiste: string, album: string | null): string => tentativesDeRecherche(artiste, album)[0]?.requete ?? ''

export const phraseRecherche = (t: Tentative, saisieLibre: boolean): string => (saisieLibre ? `Recherche : « ${t.requete} »` : `Recherche affichée : « ${t.requete} » (${t.nom})`)

// ---- Résultats ----
export interface Resultat {
  id: number
  titre: string
  artiste: string
  nbTracks: number | null
  recordType: string
  annee: number | null // lue sur la fiche de l'album, pas dans la recherche
  prioritaire: boolean
}

export const anneeDeDate = (date: string | null | undefined): number | null => {
  const m = /^(\d{4})/.exec(date ?? '')
  return m ? Number(m[1]) : null
}

export const ANNEES_AVEC_ANTERIEUR = { min: 2006, max: 2010 }
export const estAnneeAvecAnterieur = (annee: number | null | undefined): boolean => typeof annee === 'number' && annee >= ANNEES_AVEC_ANTERIEUR.min && annee <= ANNEES_AVEC_ANTERIEUR.max

// 2006-2010 : les albums sortis l'année du classement ou l'année d'avant passent devant, marqués ; le reste garde l'ordre de Deezer. Les autres années : rien ne change.
export function ordonnerResultats<T extends { annee: number | null }>(resultats: readonly T[], anneeClassement: number | null): (T & { prioritaire: boolean })[] {
  const avec = estAnneeAvecAnterieur(anneeClassement)
  const marques = resultats.map((r) => ({ ...r, prioritaire: avec && r.annee !== null && (r.annee === anneeClassement || r.annee === (anneeClassement as number) - 1) }))
  return avec ? [...marques.filter((r) => r.prioritaire), ...marques.filter((r) => !r.prioritaire)] : marques
}

export function libelleType(recordType: string): string {
  switch (recordType.toLowerCase()) {
    case 'album': return 'Album'
    case 'ep': return 'EP'
    case 'single': return 'Single'
    case 'compile': return 'Compilation'
    default: return recordType === '' ? 'Album' : recordType
  }
}

export const libelleMorceaux = (n: number | null): string => (n === null ? '? morceaux' : `${n} morceau${n > 1 ? 'x' : ''}`)

// ---- Contenu envoyé à la base ----
export interface NomsDeezer { artiste: string; album: string }

// null = retirer le choix (retour à la recherche automatique). Les noms ne partent que si la case est cochée ET que Deezer en donne un.
export function argumentsChoix(code: string, id: number, deezerAlbumId: number | null, noms: NomsDeezer | null) {
  return {
    p_code: code,
    p_id: id,
    p_deezer_album_id: deezerAlbumId,
    p_artiste: noms && noms.artiste.trim() !== '' ? noms.artiste.trim() : null,
    p_album: noms && noms.album.trim() !== '' ? noms.album.trim() : null,
  }
}

// « Corriger aussi le nom » : cochée d'emblée seulement si le titre manque dans la base.
export const corrigerNomParDefaut = (album: string | null): boolean => (album ?? '').trim() === ''

export const memeNom = (a: string | null | undefined, b: string | null | undefined): boolean => sansAccent(a ?? '') === sansAccent(b ?? '')

// ---- Doublon dans l'année ----
// Renvoie la ligne de la même année qui utilise déjà cet album Deezer (pas la ligne elle-même).
export function doublonDeezer(legers: readonly AlbumLeger[], idLigne: number, deezerAlbumId: number): AlbumLeger | null {
  const moi = legers.find((l) => l.id === idLigne)
  if (!moi) return null
  return legers.find((l) => l.id !== idLigne && l.annee === moi.annee && l.deezer_album_id === deezerAlbumId) ?? null
}

export function messageDoublonDeezer(l: AlbumLeger): string {
  const nom = l.album ? `${l.artiste} — ${l.album}` : l.artiste
  return `Cet album Deezer est déjà utilisé par la ligne « ${nom} » (n° ${l.id}) de la même année. Rien n'a été écrit.`
}

// ---- Effet immédiat sur la carte ----
export interface Surcharge { deezer_album_id: number | null; artiste?: string; album?: string }

export function appliquerSurcharges(items: readonly ItemCarte[], s: Readonly<Record<number, Surcharge>>): ItemCarte[] {
  if (Object.keys(s).length === 0) return items as ItemCarte[]
  return items.map((it) => {
    const o = s[it.id]
    return o ? { ...it, deezer_album_id: o.deezer_album_id, artiste: o.artiste ?? it.artiste, album: o.album ?? it.album } : it
  })
}

// Les données relues de la base disent déjà la même chose : la surcharge n'a plus lieu d'être.
export function elaguerSurcharges(s: Readonly<Record<number, Surcharge>>, items: readonly ItemCarte[]): Record<number, Surcharge> {
  const sortie: Record<number, Surcharge> = {}
  for (const [k, o] of Object.entries(s)) {
    const it = items.find((x) => x.id === Number(k))
    const faite = it && it.deezer_album_id === o.deezer_album_id && (o.artiste === undefined || it.artiste === o.artiste) && (o.album === undefined || it.album === o.album)
    if (!faite) sortie[Number(k)] = o
  }
  return sortie
}

// ---- Fenêtre gardée sur l'appareil (aller-retour dans l'appli Deezer) ----
export const CLE_CHOIX_EN_COURS = 'bestof.choix-pochette'
export type OrigineChoix = 'carte' | 'edition'
export interface ChoixEnCours { id: number; origine: OrigineChoix }

export function lireChoixEnCours(brut: string | null | undefined): ChoixEnCours | null {
  if (!brut) return null
  try {
    const o = JSON.parse(brut) as Partial<ChoixEnCours>
    if (typeof o.id === 'number' && Number.isInteger(o.id) && o.id > 0 && (o.origine === 'carte' || o.origine === 'edition')) return { id: o.id, origine: o.origine }
  } catch {
    /* contenu illisible : ignoré */
  }
  return null
}
export const ecrireChoixEnCours = (c: ChoixEnCours): string => JSON.stringify(c)

// ---- Erreurs propres à ce geste ----
export const MSG_FONCTION_ABSENTE = "Le choix de pochette n'est pas encore installé dans la base. Rien n'a été changé."
export const MSG_LIEN_INCONNU = "Ce texte ne contient pas de lien d'album Deezer (https://www.deezer.com/album/…)."
export const MSG_LIEN_COURT = "Ce lien court ne peut pas être lu ici. Ouvre-le dans Deezer, copie l'adresse de l'album (deezer.com/album/…) puis colle-la."
export const MSG_PRESSE_PAPIERS = "Le presse-papiers n'est pas accessible : colle le lien dans le champ ci-dessous."

export function erreurChoix(e: unknown): string | null {
  const t = (e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : String(e ?? '')).toLowerCase()
  if (t.includes('choisir_album_deezer') && (t.includes('could not find') || t.includes('not found') || t.includes('schema cache') || t.includes('does not exist'))) return MSG_FONCTION_ABSENTE
  if (t.includes('album introuvable')) return "Cette ligne n'existe plus."
  if (t.includes('identifiant invalide')) return "Identifiant Deezer refusé par la base. Rien n'a été changé."
  return null
}
