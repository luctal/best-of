// Banc navigateur BO8 : référence provisoire en début d'année, mention « Notes provisoires », « déjà en base » avec l'année.
// AUCUNE écriture : playlist Deezer, cœurs, fiches, table annees et lignes simulés par interception ; verifier_code, ajouter_album et recalculer_annee
// simulés (jamais envoyés à la base) ; le reste de la base est lu pour de vrai. Horloge fixée au 05/01/2027. Variables : PW_DIR, CHROME_BIN, SORTIE.
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
const { chromium } = createRequire(process.env.PW_DIR + '/')('playwright-core')
const SORTIE = process.env.SORTIE
mkdirSync(SORTIE, { recursive: true })
const URL_APP = 'http://localhost:5199/best-of/'
const res = []
const noter = (test, attendu, mesure, ok) => { res.push(`| ${test} | ${attendu} | ${mesure} | ${ok ? 'OK' : 'KO'} |`); console.error(ok ? 'ok ' : 'KO ', test, '|', mesure) }
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const virgule = (n) => n.toFixed(2).replace('.', ',')

const REEL = { 2022: 1.59, 2023: 1.59, 2024: 1.59, 2025: 1.62, 2026: 1.7 }
const ajoutJanvier = Date.parse('2027-01-03T09:00:00+01:00') / 1000
const ajoutDejaEnBase = Date.parse('2026-12-10T09:00:00+01:00') / 1000
const albums = [
  { id: 9001, titre: 'Petit score', artiste: 'Essai Petit', coeurs: 6, ajout: ajoutJanvier },
  { id: 9002, titre: 'Grand score', artiste: 'Essai Grand', coeurs: 20, morceaux: 20, ajout: ajoutJanvier },
  { id: 9010, titre: 'Album déjà là', artiste: 'Essai Déjà', coeurs: 2, ajout: ajoutDejaEnBase },
]
const pistes = [], coeurs = []
let idPiste = 800000
for (const a of albums) for (let k = 0; k < (a.morceaux ?? 10); k++) {
  const id = idPiste++
  if (k < a.coeurs) coeurs.push({ id, title: `c${id}`, artist: { name: a.artiste } })
  pistes.push({ id, title: `titre ${id}`, time_add: a.ajout, artist: { name: a.artiste }, album: { id: a.id, title: a.titre } })
}
const score = (c, m = 10) => c / Math.pow(m, 0.8)
const note = (c, ref, m = 10) => (score(c, m) * 20) / Math.max(ref, Math.ceil(score(c, m) * 100 - 1e-9) / 100)

const b = await chromium.launch({ executablePath: process.env.CHROME_BIN })
async function session(largeur, { enregistres = [] } = {}) {
  const ctx = await b.newContext({ viewport: { width: largeur, height: 900 } })
  const p = await ctx.newPage()
  p.setDefaultTimeout(60000)
  await p.clock.setFixedTime(new Date('2027-01-05T12:00:00+01:00'))
  const etat = { lignes: [...enregistres], ajouts: [], recalculs: [], interdits: [] }
  const reel2027 = () => (etat.lignes.length ? Math.ceil(Math.max(...etat.lignes.map((l) => l.score)) * 100 - 1e-9) / 100 : null)
  await ctx.route(/api\.deezer\.com/, (r) => {
    const u = new URL(r.request().url()); const cb = u.searchParams.get('callback')
    let corps
    if (/\/playlist\/\d+\/tracks/.test(u.pathname)) corps = { data: pistes, total: pistes.length }
    else if (/\/user\/\d+\/tracks/.test(u.pathname)) corps = { data: coeurs, total: coeurs.length }
    else if (/\/album\/\d+$/.test(u.pathname)) corps = { nb_tracks: albums.find((a) => String(a.id) === u.pathname.split('/').pop())?.morceaux ?? 10 }
    else corps = { data: [] }
    return r.fulfill({ status: 200, contentType: 'application/javascript', body: `${cb}(${JSON.stringify(corps)})` })
  })
  await ctx.route(/\/rest\/v1\/rpc\//, (r) => {
    const u = r.request().url()
    if (/verifier_code/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: 'true' })
    if (/ajouter_album/.test(u)) {
      const c = JSON.parse(r.request().postData()); etat.ajouts.push(c)
      etat.lignes.push({ id: 999000 + etat.lignes.length, annee: c.p_annee, artiste: c.p_artiste, album: c.p_album, deezer_album_id: c.p_deezer_album_id, coeurs: c.p_coeurs, morceaux: c.p_morceaux, score: c.p_score, note: c.p_note, date_ecoute: c.p_date_ecoute, rang_historique: null, format_source: 'appli', donnees_brutes: {}, a_verifier: false })
      return r.fulfill({ status: 200, contentType: 'application/json', body: String(999000 + etat.lignes.length - 1) })
    }
    if (/recalculer_annee/.test(u)) { etat.recalculs.push(JSON.parse(r.request().postData()).p_annee); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(reel2027()) }) }
    etat.interdits.push(u); return r.abort()
  })
  // la table annees porte toujours le meilleur score RÉEL (jamais l'héritage) : 2027 n'y figure que s'il y a des albums de 2027
  await ctx.route(/\/rest\/v1\/annees/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([...Object.entries(REEL).map(([annee, meilleur_score]) => ({ annee: Number(annee), meilleur_score })), ...(reel2027() === null ? [] : [{ annee: 2027, meilleur_score: reel2027() }])]) }))
  await ctx.route(/\/rest\/v1\/albums\?/, async (r) => {
    const u = r.request().url()
    let reponse
    try { reponse = await r.fetch() } catch { return }
    let corps = await reponse.json()
    const deja = { id: 999100, annee: 2026, artiste: 'Essai Déjà', album: 'Album déjà là', deezer_album_id: 9010, coeurs: 2, morceaux: 10, score: 0.3, note: 3.5, date_ecoute: '2026-12-01', rang_historique: null, format_source: 'appli', donnees_brutes: {}, a_verifier: false }
    if (Array.isArray(corps)) {
      if (/annee=eq\.2027/.test(u)) corps = etat.lignes.filter((l) => l.annee === 2027)
      else if (/annee=eq\.2026/.test(u)) corps = [...corps, deja]
      else if (/format_source/.test(u) && !/annee=eq/.test(u) && corps.length < 1000) corps = [...corps, deja, ...etat.lignes]
    }
    return r.fulfill({ response: reponse, body: JSON.stringify(corps) })
  })
  return { ctx, p, etat }
}
async function fermer(s) { await s.ctx.unrouteAll({ behavior: 'ignoreErrors' }); await s.ctx.close() }
async function ouvrirEcoute(p) {
  await p.goto(URL_APP); await p.waitForSelector('#annee')
  await p.getByRole('button', { name: 'Admin', exact: true }).click()
  await p.locator('input').first().fill('essai')
  await p.getByRole('button', { name: /Entrer|Valider|Ouvrir/ }).first().click()
  await p.getByRole('button', { name: 'Écoute', exact: true }).click()
  await p.waitForSelector('[data-album="9001"]')
}
const apercu = (p, id) => p.locator(`[data-album="${id}"] [data-testid=apercu]`).textContent().then((t) => t.replace(/\s+/g, ' ').trim())

for (const largeur of [390, 1100]) {
  const L = `${largeur} px`
  // ---- Scénario A : premier album de 2027 sous 1,70 ----
  let s = await session(largeur)
  await ouvrirEcoute(s.p)
  const attA = virgule(note(6, 1.7))
  const apA = await apercu(s.p, 9001)
  noter(`${L} A : aperçu, 6 cœurs sur 10 seul en 2027`, `score 0,95, note ${attA} (référence 1,70 héritée de 2026)`, apA.slice(0, 120), apA.includes('score 0,95') && apA.includes(`note ${attA}`) && attA === '11,19')
  await s.p.locator('[data-album="9001"] input[type=checkbox]').check()
  const champ = s.p.locator('[data-album="9001"] input[inputmode=numeric]')
  await champ.fill('2026')
  const ap26 = await apercu(s.p, 9001)
  noter(`${L} A : même fiche saisie en 2026`, `note ${virgule(note(6, 1.7))} (réel de 2026 seul)`, ap26.slice(-60), ap26.includes(`note ${virgule(note(6, 1.7))}`))
  await champ.fill('2028')
  const ap28 = await apercu(s.p, 9001)
  noter(`${L} A : saisie en 2028, 2027 sans album`, `aucune référence en base : l'album est son propre meilleur, note ${virgule(note(6, 0))}`, ap28.slice(-60), ap28.includes(`note ${virgule(note(6, 0))}`))
  await champ.fill('2027')
  await s.p.getByRole('button', { name: /Enregistrer la sélection/ }).click()
  await s.p.waitForSelector('[data-testid=bilan]')
  const envoi = s.etat.ajouts[0]
  noter(`${L} A : note envoyée = note de l'aperçu`, `p_note ${attA}`, `p_note ${envoi?.p_note?.toFixed(2)}`, envoi?.p_annee === 2027 && Math.abs(envoi.p_note - note(6, 1.7)) < 1e-9)
  const msgs = await s.p.locator('[role=status]').allTextContents()
  noter(`${L} A : aucun message « nouveau meilleur score » sous 1,70`, 'aucun', msgs.filter((m) => /Nouveau meilleur score/.test(m)).join(' | ') || 'aucun', !msgs.some((m) => /Nouveau meilleur score/.test(m)))
  await s.p.getByRole('button', { name: 'Année', exact: true }).click()
  await s.p.waitForSelector('#annee'); await pause(1500)
  await s.p.waitForSelector('[data-testid=nombre-albums]')
  const val = await s.p.inputValue('#annee')
  const prov = await s.p.locator('[data-testid=notes-provisoires]').allTextContents()
  noter(`${L} A : mention sur l'écran Année 2027`, 'Notes provisoires : calculées sur le meilleur score de 2026 (1,70)', `année ${val} ; ${prov.map((x) => x.trim()).join(' | ') || 'absente'}`, val === '2027' && prov.length === 1 && prov[0].trim() === 'Notes provisoires : calculées sur le meilleur score de 2026 (1,70)')
  const noteListe = await s.p.evaluate(() => document.querySelector('[data-testid=cartes-annee] li, [data-testid=tableau-annee] tbody tr')?.textContent.replace(/\s+/g, ' '))
  if (largeur === 390) await s.p.screenshot({ path: `${SORTIE}/bo8_${largeur}_annee_2027_provisoire.png` })
  await s.p.selectOption('#annee', '2026'); await s.p.waitForSelector('[data-testid=nombre-albums]'); await pause(500)
  noter(`${L} A : 2026, pas de mention`, 'absente', String(await s.p.locator('[data-testid=notes-provisoires]').count()), (await s.p.locator('[data-testid=notes-provisoires]').count()) === 0)
  noter(`${L} A : écriture`, 'aucun appel non simulé', `${s.etat.interdits.length}`, s.etat.interdits.length === 0)
  await fermer(s)

  // ---- Scénario B : un album de 2027 au-dessus de 1,70 ----
  s = await session(largeur)
  await ouvrirEcoute(s.p)
  const attB = virgule(note(20, 1.7, 20))
  const apB = await apercu(s.p, 9002)
  const refB = Math.ceil(score(20, 20) * 100 - 1e-9) / 100
  noter(`${L} B : aperçu, 20 cœurs sur 20 (score ${score(20, 20).toFixed(2)})`, `référence ${virgule(refB)} (l'album dépasse 1,70), note ${attB}`, apB.slice(0, 120), apB.includes(`note ${attB}`))
  await s.p.locator('[data-album="9002"] input[type=checkbox]').check()
  await s.p.getByRole('button', { name: /Enregistrer la sélection/ }).click()
  await s.p.waitForSelector('[data-testid=bilan]')
  const msgB = (await s.p.locator('[role=status]').allTextContents()).filter((m) => /Nouveau meilleur score/.test(m))
  noter(`${L} B : message « nouveau meilleur score »`, `Nouveau meilleur score 2027 : ${virgule(refB)}`, msgB.join(' | ') || 'aucun', msgB.length === 1 && msgB[0].includes(`2027 : ${virgule(refB)}`))
  noter(`${L} B : note envoyée = note de l'aperçu`, `p_note ${note(20, 1.7, 20).toFixed(2)}`, `p_note ${s.etat.ajouts[0]?.p_note?.toFixed(2)}`, Math.abs(s.etat.ajouts[0].p_note - note(20, 1.7, 20)) < 1e-9)
  await s.p.getByRole('button', { name: 'Année', exact: true }).click()
  await s.p.waitForSelector('#annee'); await pause(1500)
  await s.p.waitForSelector('[data-testid=nombre-albums]')
  noter(`${L} B : 2027 au-dessus de 1,70, pas de mention`, 'absente', `année ${await s.p.inputValue('#annee')} ; ${await s.p.locator('[data-testid=notes-provisoires]').count()} mention`, (await s.p.inputValue('#annee')) === '2027' && (await s.p.locator('[data-testid=notes-provisoires]').count()) === 0)
  const noteAff = await s.p.evaluate(() => document.querySelector('[data-testid=cartes-annee] li, [data-testid=tableau-annee] tbody tr')?.textContent.replace(/\s+/g, ' '))
  noter(`${L} B : note affichée sur l'écran Année`, `note ${attB} (identique à l'aperçu)`, noteAff?.slice(0, 120) ?? '', !!noteAff && noteAff.includes(attB))
  await fermer(s)

  // ---- Scénario C : album déjà en base, réaffiché ----
  s = await session(largeur)
  await ouvrirEcoute(s.p)
  const avant = await s.p.locator('[data-album="9010"]').count()
  await s.p.getByRole('button', { name: 'Afficher', exact: true }).click()
  await s.p.waitForSelector('[data-album="9010"]')
  const deja = (await s.p.locator('[data-album="9010"] [data-testid=deja]').textContent()).trim()
  noter(`${L} C : album déjà en base, masqué par défaut`, 'absent de la liste au départ', `${avant} ligne(s) au départ`, avant === 0)
  noter(`${L} C : réaffiché : dit dans quelle année`, 'déjà en base en 2026', deja, deja === 'déjà en base en 2026')
  if (largeur === 390) await s.p.screenshot({ path: `${SORTIE}/bo8_${largeur}_deja_en_base.png` })
  await s.p.locator('[data-album="9010"] input[type=checkbox]').check()
  await s.p.locator('[data-album="9010"] input[inputmode=numeric]').fill('2027')
  await s.p.getByRole('button', { name: /Enregistrer la sélection/ }).click()
  await s.p.waitForSelector('[data-testid=bilan]')
  noter(`${L} C : enregistrer dans une autre année`, 'ajouter_album (simulé) appelé avec p_annee 2027 et le même identifiant', `${s.etat.ajouts.length} appel, p_annee ${s.etat.ajouts[0]?.p_annee}, id ${s.etat.ajouts[0]?.p_deezer_album_id}`, s.etat.ajouts.length === 1 && s.etat.ajouts[0].p_annee === 2027 && s.etat.ajouts[0].p_deezer_album_id === 9010)
  await fermer(s)

  // ---- Scénario D : modifier l'année d'une ligne vers une année où l'identifiant existe déjà ----
  s = await session(largeur, { enregistres: [{ id: 999200, annee: 2027, artiste: 'Essai Déjà', album: 'Album déjà là', deezer_album_id: 9010, coeurs: 2, morceaux: 10, score: 0.3, note: 3, date_ecoute: '2027-01-01', rang_historique: null, format_source: 'appli', donnees_brutes: {}, a_verifier: false }] })
  await s.p.goto(URL_APP); await s.p.waitForSelector('#annee')
  await s.p.getByRole('button', { name: 'Admin', exact: true }).click()
  await s.p.locator('input').first().fill('essai')
  await s.p.getByRole('button', { name: /Entrer|Valider|Ouvrir/ }).first().click()
  await s.p.waitForSelector('#annee'); await s.p.selectOption('#annee', '2026'); await s.p.waitForSelector('[data-testid=nombre-albums]')
  const cible = s.p.locator('[data-id="999100"]')
  await cible.scrollIntoViewIfNeeded()
  await cible.click()
  await s.p.waitForSelector('[role=dialog]')
  await s.p.locator('[role=dialog] input[inputmode=numeric]').first().fill('2027')
  await s.p.getByRole('button', { name: 'Enregistrer', exact: true }).click()
  await pause(500)
  const alerte = (await s.p.locator('[role=dialog] [role=alert]').allTextContents()).join(' ')
  noter(`${L} D : changer l'année vers une année où l'album existe déjà`, "message clair, aucun appel d'écriture", `« ${alerte} » ; appels non simulés : ${s.etat.interdits.length}`, alerte === "Cet album est déjà enregistré en 2027 : modifie ou supprime l'autre ligne." && s.etat.interdits.length === 0)
  if (largeur === 390) await s.p.screenshot({ path: `${SORTIE}/bo8_${largeur}_doublon.png` })
  await fermer(s)
}
await b.close()
writeFileSync(`${SORTIE}/resultats_bo8.md`, '| test | attendu | mesuré | verdict |\n|---|---|---|---|\n' + res.join('\n') + '\n')
console.log('| test | attendu | mesuré | verdict |\n|---|---|---|---|\n' + res.join('\n'))
process.exit(res.some((r) => r.endsWith('KO |')) ? 1 : 0)
