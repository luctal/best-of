// BO7 : albums de la playlist Deezer pas encore en base dont le premier ajout date de 2025 ou avant (ils proposeraient cette ancienne année).
// LECTURE SEULE : playlist publique Deezer (sans clé) et base (clé publique). Aucune écriture.
// Usage : node scripts/bo7/anciens_ajouts.mjs [annee_max=2025]
import { regrouperParAlbum, titreDepuisDeezer, indexerBase, partagerAlbums } from '../../src/ecouteLogic.ts'

const ANNEE_MAX = Number(process.argv[2] ?? 2025)
const PLAYLIST = '10292262522'
const BASE = 'https://vjvqyiaoipwxxnnrzmxt.supabase.co/rest/v1/albums'
const K = 'sb_publishable_xJjf7GbfAQpFQKXYf4szQA_xVyoJ8G4'
const pause = (ms) => new Promise((r) => setTimeout(r, ms))

const brutes = []
let url = `https://api.deezer.com/playlist/${PLAYLIST}/tracks?limit=100`
for (let page = 0; url && page < 100; page++) {
  let r
  for (let essai = 0; essai < 5; essai++) { await pause(150); r = await (await fetch(url)).json(); if (r.error?.code === 4) { await pause(2500); continue }; break }
  if (r.error || !Array.isArray(r.data)) throw new Error('lecture de la playlist : ' + JSON.stringify(r.error))
  brutes.push(...r.data)
  url = r.next
}
const titres = brutes.map(titreDepuisDeezer).filter(Boolean)
const albums = regrouperParAlbum(titres, new Map())

const legers = []
for (let d = 0; ; d += 1000) {
  const page = await (await fetch(`${BASE}?select=artiste,album,deezer_album_id&order=id&limit=1000&offset=${d}`, { headers: { apikey: K, Authorization: `Bearer ${K}` } })).json()
  if (!Array.isArray(page)) throw new Error('lecture de la base')
  legers.push(...page)
  if (page.length < 1000) break
}
const { atraiter } = partagerAlbums(albums, indexerBase(legers), new Set())
const annee = (a) => (a.moisEcoute ? Number(a.moisEcoute.slice(0, 4)) : null)
const parAnnee = {}
for (const a of atraiter) { const y = annee(a) ?? 'sans date'; parAnnee[y] = (parAnnee[y] ?? 0) + 1 }
console.log(`${brutes.length} titres lus, ${titres.length} avec album, ${albums.length} albums, ${legers.length} lignes en base, ${atraiter.length} albums à traiter`)
console.log('À traiter par année d\'ajout :', JSON.stringify(parAnnee))
const anciens = atraiter.filter((a) => annee(a) !== null && annee(a) <= ANNEE_MAX)
console.log(`Ajout en ${ANNEE_MAX} ou avant : ${anciens.length}`)
for (const a of anciens) console.log(`- ${a.moisEcoute.slice(0, 7)} | ${a.artiste} — ${a.titre} (${a.morceaux} titres, ${a.coeurs} cœurs)`)
const sansDate = atraiter.filter((a) => annee(a) === null)
if (sansDate.length) console.log(`Sans date d'ajout (année en cours proposée) : ${sansDate.length}`)
