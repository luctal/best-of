// BO6 D : titres d'albums manquants de 2006 à 2010, proposés à partir de Deezer. LECTURE SEULE : aucune écriture en base (clé publique), Deezer sans clé.
// Relançable : les réponses Deezer sont gardées dans un fichier de cache (hors dépôt) ; un passage s'arrête après le budget de temps et le prochain reprend où il en était.
// Usage : node scripts/bo6/titres_2006_2010.mjs [--cache fichier.json] [--budget-minutes 8] [--annee 2008]
// Sortie : scripts/bo6/titres_2006_2010.csv (séparateur ;, UTF-8) ; le CSV n'est complet que si le passage affiche « terminé ».
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ligneCsv } from '../../src/morceauxLogic.ts'
import { ENTETE_TITRES, lienArtiste, proposer, texteGroupe } from '../../src/titresLogic.ts'

const arg = (nom, defaut) => { const i = process.argv.indexOf(nom); return i >= 0 ? process.argv[i + 1] : defaut }
const CACHE = resolve(arg('--cache', `${process.env.HOME}/bench_bo6/cache_deezer_titres.json`))
const BUDGET_MS = Number(arg('--budget-minutes', '8')) * 60000
const SEULE_ANNEE = arg('--annee', null) === null ? null : Number(arg('--annee'))
const SORTIE = new URL('./titres_2006_2010.csv', import.meta.url)
const BASE = 'https://vjvqyiaoipwxxnnrzmxt.supabase.co/rest/v1/albums'
const CLE_PUBLIQUE = 'sb_publishable_xJjf7GbfAQpFQKXYf4szQA_xVyoJ8G4'
const debut = Date.now()
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms))
class Budget extends Error {}

const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {}
let sale = false
const sauver = () => { if (sale) { writeFileSync(CACHE, JSON.stringify(cache)); sale = false } }

async function deezer(chemin) {
  if (cache[chemin] !== undefined) return cache[chemin]
  if (Date.now() - debut > BUDGET_MS) throw new Budget()
  for (let essai = 0; essai < 6; essai++) {
    await pause(130)
    let r
    try { r = await (await fetch(chemin.startsWith('http') ? chemin : `https://api.deezer.com${chemin}`)).json() } catch { await pause(1500); continue }
    if (r.error?.code === 4) { await pause(2500); continue }
    if (r.error) { cache[chemin] = { erreur: r.error.message ?? 'erreur' }; sale = true; return cache[chemin] }
    cache[chemin] = r; sale = true
    return r
  }
  throw new Error('quota ou réseau Deezer : ' + chemin)
}

const lignes = await (await fetch(`${BASE}?select=id,annee,artiste,album,note,rang_historique,donnees_brutes&annee=gte.2006&annee=lte.2010&or=(album.is.null,album.eq.)&order=annee,id&limit=2000`, { headers: { apikey: CLE_PUBLIQUE, Authorization: `Bearer ${CLE_PUBLIQUE}` } })).json()
if (!Array.isArray(lignes)) throw new Error('lecture de la base : ' + JSON.stringify(lignes))
// rang dans l'année : rang_historique (2006-2009), sinon note décroissante, ex aequo au même rang (2010)
const rang = (l) => l.annee <= 2009 ? l.rang_historique : (l.note === null ? null : 1 + lignes.filter((x) => x.annee === l.annee && x.note !== null && x.note > l.note).length)
console.error(`${lignes.length} lignes sans album (2006-2010), cache : ${Object.keys(cache).length} réponses`)

async function artisteDeezer(nom) {
  const r = await deezer(`/search/artist?q=${encodeURIComponent(nom)}&limit=25`)
  const c = (r.data ?? []).map((a) => ({ id: a.id, nom: a.name, fans: a.nb_fan ?? 0, lien: lienArtiste(nom, a.name ?? '') })).filter((a) => a.lien !== null)
  const exacts = c.filter((a) => a.lien === 'exact').sort((x, y) => y.fans - x.fans)
  const variantes = c.filter((a) => a.lien === 'variante').sort((x, y) => y.fans - x.fans)
  return { exacts, variantes }
}

async function albumsDe(idArtiste) {
  const sortie = []
  let url = `/artist/${idArtiste}/albums?limit=100`
  for (let page = 0; url && page < 6; page++) {
    const r = await deezer(url)
    for (const a of r.data ?? []) sortie.push({ id: a.id, titre: a.title ?? '', recordType: a.record_type ?? '', releaseDate: a.release_date ?? '', nbTracks: null })
    url = r.next ? r.next.replace('https://api.deezer.com', '') : null
  }
  return sortie
}

const sortie = [ligneCsv(ENTETE_TITRES)]
const stats = {}
let faites = 0
let termine = true
try {
  for (const l of lignes) {
    if (SEULE_ANNEE !== null && l.annee !== SEULE_ANNEE) continue
    const nbrTrack = l.annee === 2010 && typeof l.donnees_brutes?.nbr_track === 'number' ? l.donnees_brutes.nbr_track : null
    const remarques = []
    let { exacts, variantes } = await artisteDeezer(l.artiste)
    const choisis = [...exacts, ...variantes].slice(0, 4) // les variantes ne servent que si les artistes de même nom n'ont rien dans la fenêtre
    if (exacts.length > 1) remarques.push(`${exacts.length} artistes Deezer portent ce nom ; le plus suivi est retenu`)
    let artiste = null, prop = null
    for (const cand of choisis) {
      const albums = await albumsDe(cand.id)
      // fiches (nombre de morceaux) seulement pour les albums de la fenêtre
      const proche = proposer(l.annee, albums, null)
      const aFicher = [proche.propose, ...proche.autres].filter(Boolean).flatMap((g) => [g.principal, ...g.variantes]).filter((a) => a.releaseDate.slice(0, 4) >= String(l.annee - 1) && a.releaseDate.slice(0, 4) <= String(l.annee)).slice(0, 8)
      for (const a of aFicher) { const f = await deezer(`/album/${a.id}`); a.nbTracks = typeof f.nb_tracks === 'number' ? f.nb_tracks : null; if (f.release_date) a.releaseDate = f.release_date }
      const essai = proposer(l.annee, albums, nbrTrack)
      if (prop === null || (prop.confiance === 'introuvable' && essai.confiance !== 'introuvable')) { prop = essai; artiste = cand }
      if (essai.confiance !== 'introuvable') break
    }
    let confiance = 'introuvable', album = '', idAlbum = '', date = '', nb = ''
    let autres = ''
    if (artiste === null) remarques.push('artiste introuvable sur Deezer (aucun nom égal ni voisin)')
    else if (prop) {
      if (artiste.lien === 'variante') remarques.push(`artiste proposé par variante de nom : « ${artiste.nom} » (base : « ${l.artiste} »)`)
      confiance = prop.confiance
      if (prop.propose) { const a = prop.propose.principal; album = a.titre; idAlbum = a.id; date = a.releaseDate; nb = a.nbTracks ?? '' }
      autres = prop.autres.map(texteGroupe).join(' | ')
      remarques.push(...prop.remarques)
    }
    const cle = `${l.annee} ${confiance}`
    stats[cle] = (stats[cle] ?? 0) + 1
    sortie.push(ligneCsv([l.id, l.annee, rang(l), l.artiste, artiste?.nom ?? '', album, idAlbum, date, nb, confiance, autres, remarques.join(' ; ')]))
    if (++faites % 20 === 0) { sauver(); console.error(`${faites} lignes (${l.annee})`) }
  }
} catch (e) {
  if (!(e instanceof Budget)) throw e
  termine = false
}
sauver()
if (!termine) console.error(`budget atteint après ${faites} lignes : relancer la même commande pour continuer (le cache garde le travail fait)`)
writeFileSync(SORTIE, sortie.join('\n') + '\n', 'utf8')
console.error(`${termine ? 'terminé' : 'PARTIEL'} : ${sortie.length - 1} lignes écrites dans scripts/bo6/titres_2006_2010.csv`)
console.error(Object.entries(stats).sort().map(([k, v]) => `${k} : ${v}`).join('\n'))
