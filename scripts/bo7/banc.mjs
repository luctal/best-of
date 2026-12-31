// Banc navigateur BO7 : année proposée à l'écran Écoute = année du premier ajout dans la playlist (heure de Paris).
// AUCUNE écriture : playlist Deezer, cœurs, fiches et « annees » simulés par interception ; verifier_code, ajouter_album et recalculer_annee simulés
// (ajouter_album ne part jamais vers la base). Horloge fixée au 05/01/2027. Variables : PW_DIR, CHROME_BIN, SORTIE. Serveur : vite preview, port 5199.
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
const { chromium } = createRequire(process.env.PW_DIR + '/')('playwright-core')
const SORTIE = process.env.SORTIE
mkdirSync(SORTIE, { recursive: true })
const URL_APP = 'http://localhost:5199/best-of/'
const res = []
const noter = (test, attendu, mesure, ok) => { res.push(`| ${test} | ${attendu} | ${mesure} | ${ok ? 'OK' : 'KO'} |`); console.error(ok ? 'ok ' : 'KO ', test, '|', mesure) }
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const paris = (iso) => Date.parse(iso) / 1000 // iso avec décalage explicite

// Playlist simulée : 10 titres par album, 3 cœurs sur le premier album de chaque cas
const albums = [
  { id: 9001, titre: 'Album de décembre', artiste: 'Essai Décembre', ajouts: ['2026-12-20T09:00:00+01:00'], attendu: 2026 },
  { id: 9002, titre: 'Album de janvier', artiste: 'Essai Janvier', ajouts: ['2027-01-03T09:00:00+01:00'], attendu: 2027 },
  { id: 9003, titre: 'Album à cheval', artiste: 'Essai Cheval', ajouts: ['2027-01-02T09:00:00+01:00', '2026-12-30T21:00:00+01:00'], attendu: 2026 },
  { id: 9004, titre: 'Album de minuit', artiste: 'Essai Minuit', ajouts: ['2027-01-01T00:01:00+01:00'], attendu: 2027 },
  { id: 9005, titre: 'Album de fin d\'année', artiste: 'Essai Fin', ajouts: ['2026-12-31T23:59:00+01:00'], attendu: 2026 },
  { id: 9006, titre: 'Album sans date', artiste: 'Essai Sans Date', ajouts: [null], attendu: 2027 },
]
const pistes = []
let idPiste = 700000
const coeurs = []
for (const a of albums) for (let k = 0; k < 10; k++) {
  const ajout = a.ajouts[k % a.ajouts.length]
  const id = idPiste++
  if (k < 3) coeurs.push({ id, title: `c${id}`, artist: { name: a.artiste } })
  pistes.push({ id, title: `titre ${id}`, time_add: ajout === null ? undefined : paris(ajout), artist: { name: a.artiste }, album: { id: a.id, title: a.titre } })
}
// vérité du calcul : score = cœurs / morceaux^0,8 ; note = score × 20 / meilleur (le meilleur de l'année est le plus grand de la base simulée et du score de l'album)
const score = 3 / Math.pow(10, 0.8)
const noteAttendue = (meilleurBase) => ((score * 20) / Math.max(meilleurBase, Math.ceil(score * 100 - 1e-9) / 100)).toFixed(2).replace('.', ',')
const MEILLEURS = { 2026: 5, 2027: 2 }

const b = await chromium.launch({ executablePath: process.env.CHROME_BIN })
async function session(largeur) {
  const ctx = await b.newContext({ viewport: { width: largeur, height: 900 } })
  const p = await ctx.newPage()
  p.setDefaultTimeout(60000)
  await p.clock.setFixedTime(new Date('2027-01-05T12:00:00+01:00'))
  const interdits = []
  const etat = { avec2027: false, ajouts: [], recalculs: [] }
  await ctx.route(/api\.deezer\.com/, (r) => {
    const u = new URL(r.request().url())
    const cb = u.searchParams.get('callback')
    let corps
    if (/\/playlist\/\d+\/tracks/.test(u.pathname)) corps = { data: pistes, total: pistes.length }
    else if (/\/user\/\d+\/tracks/.test(u.pathname)) corps = { data: coeurs, total: coeurs.length }
    else if (/\/album\/\d+$/.test(u.pathname)) corps = { nb_tracks: 10 }
    else corps = { data: [] }
    return r.fulfill({ status: 200, contentType: 'application/javascript', body: `${cb}(${JSON.stringify(corps)})` })
  })
  await ctx.route(/\/rest\/v1\/rpc\//, async (r) => {
    const u = r.request().url()
    if (/verifier_code/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: 'true' })
    if (/ajouter_album/.test(u)) { etat.ajouts.push(JSON.parse(r.request().postData())); etat.avec2027 = true; return r.fulfill({ status: 200, contentType: 'application/json', body: '999001' }) }
    if (/recalculer_annee/.test(u)) { etat.recalculs.push(JSON.parse(r.request().postData()).p_annee); return r.fulfill({ status: 200, contentType: 'application/json', body: '2' }) }
    interdits.push(u); return r.abort()
  })
  await ctx.route(/\/rest\/v1\/annees/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ annee: 2026, meilleur_score: MEILLEURS[2026] }, ...(etat.avec2027 ? [{ annee: 2027, meilleur_score: MEILLEURS[2027] }] : [])]) }))
  // la base réelle est lue ; seule une ligne simulée de 2027 est ajoutée après l'enregistrement simulé
  await ctx.route(/\/rest\/v1\/albums\?/, async (r) => {
    const u = r.request().url()
    const reponse = await r.fetch()
    let corps = await reponse.json()
    if (etat.avec2027 && Array.isArray(corps)) {
      const ligne = { id: 999001, annee: 2027, artiste: 'Essai Janvier', album: 'Album de janvier', deezer_album_id: 9002, coeurs: 3, morceaux: 10, score: 0.4755, note: 4.75, date_ecoute: '2027-01-01', rang_historique: null, format_source: 'appli', donnees_brutes: {}, a_verifier: false }
      if (/annee=eq\.2027/.test(u)) corps = [ligne]
      else if (/format_source/.test(u) && !/annee=eq/.test(u) && corps.length < 1000) corps = [...corps, ligne]
    }
    return r.fulfill({ response: reponse, body: JSON.stringify(corps) })
  })
  return { ctx, p, etat, interdits }
}
async function ouvrirEcoute(p) {
  await p.goto(URL_APP); await p.waitForSelector('#annee')
  await p.getByRole('button', { name: 'Admin', exact: true }).click()
  await p.locator('input').first().fill('essai')
  await p.getByRole('button', { name: /Entrer|Valider|Ouvrir/ }).first().click()
  await p.getByRole('button', { name: 'Écoute', exact: true }).click()
  await p.waitForSelector('[data-album="9001"]')
}

for (const largeur of [390, 1100]) {
  const L = `${largeur} px`
  const s = await session(largeur)
  await ouvrirEcoute(s.p)
  const horloge = await s.p.evaluate(() => new Date().getFullYear() + '-' + (new Date().getMonth() + 1))
  noter(`${L} horloge simulée`, '2027-1', horloge, horloge === '2027-1')
  // année visible sans cocher, pour chaque album
  for (const a of albums) {
    const t = (await s.p.locator(`[data-album="${a.id}"] [data-testid=annee-album]`).textContent()).trim()
    noter(`${L} « ${a.titre} » : année visible sans cocher`, `année ${a.attendu}`, t, t === `année ${a.attendu}`)
  }
  // aperçu de la note : meilleur score de l'année de l'album
  for (const a of albums.filter((x) => [9001, 9002].includes(x.id))) {
    const ap = await s.p.locator(`[data-album="${a.id}"] [data-testid=apercu]`).textContent()
    const att = noteAttendue(a.attendu === 2026 ? MEILLEURS[2026] : 0) // 2027 : aucun album encore, donc pas de meilleur score en base ; l'album est son propre meilleur
    noter(`${L} « ${a.titre} » : note de l'aperçu`, `note ${att} (${a.attendu === 2026 ? 'meilleur score de 2026 : 5' : '2027 sans album : meilleur = score arrondi de l\'album'})`, ap.replace(/\s+/g, ' ').trim().slice(0, 140), ap.includes(`note ${att}`))
  }
  // champ modifiable à la main : l'aperçu suit l'année saisie
  await s.p.locator('[data-album="9001"] input[type=checkbox]').check()
  const champ = s.p.locator('[data-album="9001"] input[inputmode=numeric]')
  const proposee = await champ.inputValue()
  await champ.fill('2027')
  const apres = await s.p.locator('[data-album="9001"] [data-testid=apercu]').textContent()
  noter(`${L} année modifiable à la main`, `proposée 2026 ; saisir 2027 : année 2027 et note ${noteAttendue(0)} (2027 sans album)`, `proposée ${proposee} ; ${apres.replace(/\s+/g, ' ').slice(-60)}`, proposee === '2026' && apres.includes('année 2027') && apres.includes(`note ${noteAttendue(0)}`) && apres.includes('année 2027'))
  await s.p.locator('[data-album="9001"] input[type=checkbox]').uncheck()
  if (largeur === 390) await s.p.screenshot({ path: `${SORTIE}/bo7_${largeur}_ecoute.png` })
  // premier album de 2027 : enregistrement simulé, puis l'écran Année s'ouvre sur 2027
  const avantAnnees = await s.p.evaluate(() => null)
  await s.p.locator('[data-album="9002"] input[type=checkbox]').check()
  await s.p.getByRole('button', { name: /Enregistrer la sélection/ }).click()
  await s.p.waitForSelector('[data-testid=bilan]')
  const envoi = s.etat.ajouts[0]
  noter(`${L} enregistrement simulé : année envoyée`, 'p_annee 2027, date_ecoute 2027-01-01, deezer_album_id 9002', `p_annee ${envoi?.p_annee}, ${envoi?.p_date_ecoute}, ${envoi?.p_deezer_album_id}`, envoi?.p_annee === 2027 && envoi?.p_date_ecoute === '2027-01-01' && envoi?.p_deezer_album_id === 9002)
  noter(`${L} recalcul demandé pour l'année de l'album`, 'recalculer_annee(2027)', JSON.stringify(s.etat.recalculs), s.etat.recalculs.length === 1 && s.etat.recalculs[0] === 2027)
  await s.p.getByRole('button', { name: 'Année', exact: true }).click()
  await s.p.waitForSelector('#annee')
  await pause(1500)
  const opts = await s.p.$$eval('#annee option', (o) => o.map((x) => x.value))
  const val = await s.p.inputValue('#annee')
  noter(`${L} premier album de 2027 (simulé)`, '2027 dans la liste des années, ouverte par défaut', `années ${opts.slice(0, 3).join(', ')}… ; ouverte : ${val}`, opts[0] === '2027' && val === '2027')
  await s.p.waitForSelector('[data-testid=nombre-albums]')
  noter(`${L} écran Année 2027`, '1 album', await s.p.textContent('[data-testid=nombre-albums]'), (await s.p.textContent('[data-testid=nombre-albums]')) === '1 albums')
  if (largeur === 390) await s.p.screenshot({ path: `${SORTIE}/bo7_${largeur}_annee_2027.png` })
  noter(`${L} aucune écriture`, 'aucun appel rpc non simulé ; ajouter_album intercepté (jamais envoyé à la base)', `${s.interdits.length} appel(s) refusé(s)`, s.interdits.length === 0)
  await s.ctx.close()
}
await b.close()
writeFileSync(`${SORTIE}/resultats_bo7.md`, '| test | attendu | mesuré | verdict |\n|---|---|---|---|\n' + res.join('\n') + '\n')
console.log('| test | attendu | mesuré | verdict |\n|---|---|---|---|\n' + res.join('\n'))
process.exit(res.some((r) => r.endsWith('KO |')) ? 1 : 0)
