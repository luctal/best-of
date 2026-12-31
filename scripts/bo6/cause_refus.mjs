// BO6 C : cause de chaque refus de pochette (album sans image trouvée). Lecture seule (Deezer sans clé). Entrée : pochettes_30.json écrit par le banc.
// Usage : node scripts/bo6/cause_refus.mjs fichier.json
import { readFileSync } from 'node:fs'
// pochetteLogic.ts importe sans extension : non chargeable par Node ; les requêtes sont recopiées de requetesDeezer, et seule la cause est classée (le refus vient du banc).
const requetesDeezer = (artiste, album) => [`artist:"${artiste.replace(/"/g, ' ')}" album:"${album.replace(/"/g, ' ')}"`, `${artiste} ${album}`]
const mentionsCompatibles = (album, titre) => { const m = (t) => [...t.matchAll(/\(([^)]*)\)|\[([^\]]*)\]/g)].map((x) => normaliserNom(x[1] ?? x[2])).filter(Boolean); const a = m(album), d = m(titre); return d.length === 0 || (a.length > 0 ? a.join('|') === d.join('|') : d.every((x) => /deluxe|expanded|remaster|bonus|anniversary|edition|reissue/.test(x))) }
import { choisirCandidat } from '../../src/morceauxLogic.ts'
import { normaliserNom } from '../../src/ecouteLogic.ts'
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
async function dz(q) { for (let i = 0; i < 5; i++) { await pause(150); const r = await (await fetch(`https://api.deezer.com/search/album?q=${encodeURIComponent(q)}&limit=25`)).json(); if (r.error?.code === 4) { await pause(2500); continue }; return r.data ?? [] } return [] }
const bilan = JSON.parse(readFileSync(process.argv[2], 'utf8'))
for (const y of bilan) {
  for (const a of y.sansDetail) {
    let cands = []
    for (const q of requetesDeezer(a.artiste, a.album ?? '')) cands = [...cands, ...(await dz(q))]
    const c = cands.map((x) => ({ id: x.id, titre: x.title ?? '', artiste: x.artist?.name ?? '', nbTracks: x.nb_tracks ?? null, recordType: x.record_type ?? '', releaseDate: '' }))
    const memeArtiste = c.filter((x) => normaliserNom(x.artiste) === normaliserNom(a.artiste))
    const artisteProche = c.filter((x) => normaliserNom(x.artiste).includes(normaliserNom(a.artiste)) || normaliserNom(a.artiste).includes(normaliserNom(x.artiste)))
    const brut = choisirCandidat(a.artiste, a.album ?? '', c, true)
    let cause
    if (c.length === 0) cause = 'Deezer ne renvoie aucun album pour cette recherche'
    else if (memeArtiste.length === 0 && artisteProche.length === 0) cause = `aucun album de cet artiste chez Deezer (artistes renvoyés : ${[...new Set(c.map((x) => x.artiste))].slice(0, 3).join(', ')})`
    else {
      const titres = (memeArtiste.length ? memeArtiste : artisteProche).map((x) => x.titre)
      const refuseMention = brut.candidat && !mentionsCompatibles(a.album ?? '', brut.candidat.titre)
      cause = refuseMention ? `titre égal mais mention différente : « ${brut.candidat.titre} »`
        : brut.confiance === 'approche' ? `titre seulement voisin : « ${brut.candidat?.titre} » (confiance insuffisante)`
        : `aucun titre égal ; titres de l'artiste : ${[...new Set(titres)].slice(0, 4).join(' / ') || '(aucun)'}`
    }
    console.log(`${y.annee} n°${a.rang} ${a.artiste} — ${a.album} : ${cause}`)
  }
}
