// BO12 : lectures RÉELLES de Deezer (aucune écriture nulle part) : quels albums la fenêtre « Choisir la pochette » propose pour deux lignes de 2026.
// Usage : npx vite-node scripts/bo12/lecture_reelle.ts
import { libelleMorceaux, libelleType, ordonnerResultats, phraseRecherche, tentativesDeRecherche } from '../../src/choixPochetteLogic'

const lire = async (u: string) => (await fetch(u)).json() as Promise<Record<string, any>>
const LIGNES = [
  { id: 4090, annee: 2026, artiste: 'VA', album: 'Help! A Day In The Life', morceaux: 19 },
  { id: 4093, annee: 2026, artiste: 'War child record', album: 'Help (2)', morceaux: 23 },
]
for (const l of LIGNES) {
  console.log(`\n=== ligne ${l.id} : « ${l.artiste} » / « ${l.album} » (${l.morceaux} morceaux) ===`)
  const tentatives = tentativesDeRecherche(l.artiste, l.album)
  let affichee = tentatives[tentatives.length - 1]
  let data: Record<string, any>[] = []
  let total = 0
  for (const t of tentatives) {
    const r = await lire(`https://api.deezer.com/search/album?q=${encodeURIComponent(t.requete)}&limit=20&index=0`)
    console.log(`  essai « ${t.requete} » (${t.nom}) : ${r.data?.length ?? 0} résultat(s), total ${r.total}`)
    if ((r.data?.length ?? 0) > 0) { affichee = t; data = r.data; total = r.total; break }
  }
  console.log('  ' + phraseRecherche(affichee, false) + ` — ${total} au total, 20 au plus affichés`)
  const fiches: Record<number, Record<string, any>> = {}
  for (const a of data) fiches[a.id] = await lire(`https://api.deezer.com/album/${a.id}`)
  const items = ordonnerResultats(data.map((a) => ({ id: a.id as number, annee: /^\d{4}/.test(fiches[a.id]?.release_date ?? '') ? Number(fiches[a.id].release_date.slice(0, 4)) : null })), l.annee)
  for (const it of items) {
    const a = data.find((x) => x.id === it.id)!
    const f = fiches[a.id]
    const bon = a.nb_tracks === l.morceaux ? '  <== ' + l.morceaux + ' morceaux' : ''
    console.log(`  - ${a.id} | ${a.title} | ${a.artist?.name} | ${it.annee ?? '?'} | ${libelleMorceaux(f?.nb_tracks ?? a.nb_tracks)} | ${libelleType(f?.record_type ?? a.record_type)}${bon}`)
  }
}
