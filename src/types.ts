export interface Album {
  id: number
  annee: number
  artiste: string
  album: string | null
  deezer_album_id: number | null
  coeurs: number | null
  morceaux: number | null
  score: number | null
  note: number | null
  date_ecoute: string | null // AAAA-MM-01
  rang_historique: number | null
  format_source: string
  donnees_brutes: Record<string, unknown> | null
  a_verifier: boolean
}

export type AlbumLeger = Pick<Album, 'id' | 'annee' | 'artiste' | 'album' | 'deezer_album_id' | 'format_source'>

// Une ligne de la vue publique classement_all_time (BO4).
export interface LigneAllTime {
  id: number
  annee: number
  artiste: string
  album: string | null
  note: number | null
  centile: number
  rang_all_time: number
  approximatif: boolean
  provisoire: boolean
}

// Recherche sur toutes les années (BO5) : colonnes légères de la table albums.
export type LigneRecherche = Pick<Album, 'id' | 'annee' | 'artiste' | 'album' | 'note' | 'coeurs' | 'rang_historique' | 'a_verifier'>

// BO6 : colonnes qui servent au rang dans l'année.
export type LigneRang = Pick<Album, 'annee' | 'note' | 'coeurs' | 'rang_historique'>

// BO6 : un album de l'année avec son rang dans le classement (null = non classé).
export type AlbumClasse = Album & { rang: number | null }

export interface EntreeRecherche extends LigneRecherche {
  rang: number | null // rang dans l'année
  texte: string // « artiste album » simplifié
}
