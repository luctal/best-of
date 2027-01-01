// Banc navigateur BO9 : lien « Deezer » de la carte du mode Pochettes (360, 390 et 1100 px, gestes tactiles simulés, ouverture interceptée).
// AUCUNE écriture : les listes d'albums 2026, 2024 et 2006 sont remplacées par des lignes d'essai ; Deezer (recherche, image) et deezer.com sont simulés ;
// verifier_code simulé (admin), tout autre appel rpc refusé. Variables : PW_DIR, CHROME_BIN, SORTIE. Serveur : vite preview sur le port 5199.
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
const { chromium } = createRequire(process.env.PW_DIR + '/')('playwright-core')
const SORTIE = process.env.SORTIE
mkdirSync(SORTIE, { recursive: true })
const K = 'sb_publishable_xJjf7GbfAQpFQKXYf4szQA_xVyoJ8G4'
const URL_APP = 'http://localhost:5199/best-of/'
const res = []
const noter = (test, attendu, mesure, ok) => { res.push(`| ${test} | ${attendu} | ${mesure} | ${ok ? 'OK' : 'KO'} |`); console.error(ok ? 'ok ' : 'KO ', test, '|', mesure) }
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')

// Albums d'essai (note décroissante = ordre du classement). Identifiants de la base : 1111 ; trouvés par la recherche simulée : 2222 (2026), 3333 (2024).
const L = (id, annee, artiste, album, note, deezer, extra = {}) => ({ id, annee, artiste, album, note, coeurs: 5, morceaux: 10, score: 1, deezer_album_id: deezer, rang_historique: null, date_ecoute: `${annee}-03-01`, format_source: 'appli', donnees_brutes: {}, a_verifier: false, ...extra })
const ANNEES = {
  2026: [
    L(9101, 2026, 'Beck', 'Sea Change', 19, 1111),
    L(9102, 2026, 'Simon & Garfunkel', 'Bridge/Over "Troubled" Water', 18, null),
    L(9103, 2026, 'Artiste Introuvable', 'Album Introuvable', 17, null),
    L(9104, 2026, 'Étienne Daho', 'Éden', 16, null),
    ...Array.from({ length: 12 }, (_, k) => L(9110 + k, 2026, `Remplissage ${k}`, `Titre ${k}`, 15 - k, 5000 + k)),
  ],
  2024: [L(9201, 2024, 'Radiohead', 'Kid A', 19, null), L(9202, 2024, 'Artiste Introuvable', 'Album Introuvable', 18, null)],
  2006: [L(9301, 2006, 'Daft & Punk/ü', null, null, null, { rang_historique: 1 }), L(9302, 2006, 'Autre Groupe', null, null, null, { rang_historique: 2 })],
}
const TROUVES = { 'Simon & Garfunkel|Bridge/Over "Troubled" Water': 2222, 'Radiohead|Kid A': 3333, 'Étienne Daho|Éden': 4444 }

const b = await chromium.launch({ executablePath: process.env.CHROME_BIN })
async function session(largeur, { deezerCoupe = false, imagesRefusees = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: largeur, height: 800 }, hasTouch: largeur < 640 })
  const p = await ctx.newPage()
  p.setDefaultTimeout(60000)
  const etat = { interdits: [], ouverts: [] }
  await ctx.route(/\/\/api\.deezer\.com\/search\/album/, (r) => {
    if (deezerCoupe) return r.abort()
    const u = new URL(r.request().url()); const cb = u.searchParams.get('callback')
    const q = u.searchParams.get('q') ?? ''
    const data = Object.entries(TROUVES).filter(([k]) => { const [ar, al] = k.split('|'); return q.includes(ar.replace(/"/g, ' ')) || q.includes(al.replace(/"/g, ' ')) })
      .map(([k, id]) => { const [ar, al] = k.split('|'); return { id, title: al, nb_tracks: 10, record_type: 'album', artist: { name: ar } } })
    return r.fulfill({ status: 200, contentType: 'application/javascript', body: `${cb}(${JSON.stringify({ data })})` })
  })
  await ctx.route(/\/\/api\.deezer\.com\/album\/\d+\/image/, (r) => (imagesRefusees || deezerCoupe ? r.abort() : r.fulfill({ status: 200, contentType: 'image/png', body: PNG })))
  await ctx.route(/\/\/(www\.)?deezer\.com\//, (r) => { etat.ouverts.push(r.request().url()); return r.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>Deezer (simulé)</body></html>' }) })
  await ctx.route(/\/rest\/v1\/rpc\//, (r) => {
    if (/verifier_code/.test(r.request().url())) return r.fulfill({ status: 200, contentType: 'application/json', body: 'true' })
    etat.interdits.push(r.request().url()); return r.abort()
  })
  await ctx.route(/\/rest\/v1\/albums\?/, async (r) => {
    const u = r.request().url()
    const m = /annee=eq\.(\d{4})/.exec(u)
    let reponse
    try { reponse = await r.fetch() } catch { return }
    let corps = await reponse.json()
    if (m && ANNEES[m[1]] && Array.isArray(corps)) {
      const modele = corps[0] ?? {}
      corps = ANNEES[m[1]].map((l) => ({ ...modele, ...l }))
    }
    return r.fulfill({ response: reponse, body: JSON.stringify(corps) })
  })
  await p.addInitScript(() => { try { localStorage.removeItem('bestof.pochettes.v1') } catch { /* rien */ } })
  const cdp = await ctx.newCDPSession(p)
  return { ctx, p, cdp, etat }
}
async function fermer(s) { await s.ctx.unrouteAll({ behavior: 'ignoreErrors' }); await s.ctx.close() }
async function ouvrir(s, annee, admin = false) {
  const p = s.p
  await p.goto(URL_APP); await p.waitForSelector('#annee')
  if (admin) {
    await p.getByRole('button', { name: 'Admin', exact: true }).click()
    await p.locator('input').first().fill('essai')
    await p.getByRole('button', { name: /Entrer|Valider|Ouvrir/ }).first().click()
    await p.waitForSelector('#annee')
  }
  await p.selectOption('#annee', String(annee))
  await p.waitForSelector('[data-testid=choix-mode]')
  await p.click('[data-testid=mode-pochettes]')
  await p.waitForSelector('[data-testid=carte-pochette]')
}
const toucher = (cdp, type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
async function glisserDepuis(s, x0, y0, dx, ms = 160, etapes = 8) {
  await toucher(s.cdp, 'touchStart', x0, y0)
  for (let i = 1; i <= etapes; i++) { await toucher(s.cdp, 'touchMove', x0 + (dx * i) / etapes, y0); await pause(ms / etapes) }
  await toucher(s.cdp, 'touchEnd')
}
async function tapA(s, x, y) { await toucher(s.cdp, 'touchStart', x, y); await pause(40); await toucher(s.cdp, 'touchEnd') }
const centre = async (loc) => { const r = await loc.boundingBox(); return { ...r, x: r.x + r.width / 2, y: r.y + r.height / 2 } }
const lien = (p) => p.evaluate(() => { const a = document.querySelector('[data-testid=lien-deezer]'); return a && { href: a.getAttribute('href'), libelle: a.getAttribute('aria-label'), target: a.target, rel: a.rel, identifie: a.dataset.identifie, id: Number(document.querySelector('[data-testid=carte-pochette]').dataset.id) } })
const carteId = (p) => p.evaluate(() => Number(document.querySelector('[data-testid=carte-pochette]').dataset.id))
const attendreId = (p, id) => p.waitForFunction((n) => Number(document.querySelector('[data-testid=carte-pochette]')?.dataset.id) === n, id)
const attendreLien = (p, motif) => p.waitForFunction((m) => new RegExp(m).test(document.querySelector('[data-testid=lien-deezer]')?.getAttribute('href') ?? ''), motif)
const suivant = async (s, id) => { await s.p.click('[data-testid=suivant]'); await attendreId(s.p, id); await pause(250) }
const clic = async (s) => { // touche le logo, rend le lien ouvert dans le nouvel onglet
  const c = await centre(s.p.locator('[data-testid=lien-deezer]'))
  const popup = s.p.context().waitForEvent('page', { timeout: 4000 }).catch(() => null)
  if (s.tactile) await tapA(s, c.x, c.y); else await s.p.mouse.click(c.x, c.y)
  const pg = await popup
  if (!pg) return null
  const u = pg.url(); await pg.close().catch(() => {}); return u
}
const ENC = 'https://www.deezer.com/search/'

for (const largeur of [360, 390, 1100]) {
  const T = `${largeur} px`
  const tactile = largeur < 640

  // ---- 1. Les quatre albums de 2026 : identifiant de la base, trouvé, rien de sûr (non identifié), caractères spéciaux ----
  {
    const s = await session(largeur); s.tactile = tactile
    await ouvrir(s, 2026)
    await attendreId(s.p, 9101)
    let l = await lien(s.p)
    noter(`${T} 2026 id de la base : lien`, 'https://www.deezer.com/album/1111, « Écouter sur Deezer », _blank, noopener noreferrer', `${l.href} | ${l.libelle} | ${l.target} | ${l.rel}`, l.href === 'https://www.deezer.com/album/1111' && l.libelle === 'Écouter sur Deezer' && l.target === '_blank' && l.rel === 'noopener noreferrer')
    const g = await s.p.evaluate(() => { const a = document.querySelector('[data-testid=lien-deezer]').getBoundingClientRect(); const r = document.querySelector('[data-testid=rang-pochette]').getBoundingClientRect(); const c = document.querySelector('[data-testid=carte-pochette]').getBoundingClientRect(); const im = document.querySelector('[data-testid=pochette-image]')?.getBoundingClientRect(); const rc = document.createRange(); rc.selectNodeContents(document.querySelector('[data-testid=rang-pochette]')); const t = rc.getBoundingClientRect(); return { a: a.toJSON(), r: r.toJSON(), c: c.toJSON(), im: im?.toJSON() ?? null, t: t.toJSON(), vw: document.documentElement.clientWidth, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, vh: innerHeight } })
    const droite = g.a.right <= g.c.right + 0.5 && g.a.left > g.c.left + g.c.width / 2
    const memeHauteur = Math.abs((g.a.top + g.a.height / 2) - (g.r.top + g.r.height / 2)) < 2
    const sansTexte = g.a.left >= g.t.right + 2
    const centre0 = Math.abs((g.t.left + g.t.right) / 2 - (g.c.left + g.c.right) / 2) < 3
    noter(`${T} emplacement`, 'côté droit, centré sur la ligne du numéro, ne touche pas le texte, numéro centré, zone ≥ 44 px', `droite ${droite}, même hauteur ${memeHauteur}, écart au texte ${(g.a.left - g.t.right).toFixed(0)} px, numéro centré ${centre0}, ${g.a.width.toFixed(0)}×${g.a.height.toFixed(0)} px`, droite && memeHauteur && sansTexte && centre0 && g.a.width >= 44 && g.a.height >= 44)
    noter(`${T} pas de défilement horizontal`, 'aucun', `scrollWidth ${g.sw} ≤ ${g.vw}`, g.sw <= g.vw)
    await s.p.screenshot({ path: `${SORTIE}/bo9_${largeur}_carte_id.png` })
    if (largeur === 390) {
      const tient = g.sh <= g.vh
      noter(`${T} × 800 : la carte tient sans défiler`, 'hauteur de page ≤ 800', `${g.sh} / ${g.vh}`, tient)
    }
    let u = await clic(s)
    noter(`${T} ouverture, id de la base`, 'https://www.deezer.com/album/1111', String(u), u === 'https://www.deezer.com/album/1111')

    // album 2 : trouvé par la recherche (Simon & Garfunkel)
    await suivant(s, 9102)
    await attendreLien(s.p, '/album/2222')
    l = await lien(s.p)
    noter(`${T} 2026 trouvé par la recherche : lien`, 'https://www.deezer.com/album/2222, identifié', `${l.href} | ${l.identifie}`, l.href === 'https://www.deezer.com/album/2222' && l.identifie === 'oui')
    u = await clic(s)
    noter(`${T} ouverture, trouvé`, 'https://www.deezer.com/album/2222', String(u), u === 'https://www.deezer.com/album/2222')
    // album 3 : sans pochette (rien de sûr)
    await suivant(s, 9103)
    await s.p.waitForSelector('[data-testid=pochette-neutre][data-chargement=non]')
    l = await lien(s.p)
    const att3 = ENC + encodeURIComponent('Artiste Introuvable Album Introuvable')
    noter(`${T} sans pochette : recherche`, `${att3}, « Chercher sur Deezer »`, `${l.href} | ${l.libelle}`, l.href === att3 && l.libelle === 'Chercher sur Deezer' && l.identifie === 'non')
    u = await clic(s)
    noter(`${T} ouverture, sans pochette`, att3, String(u), u === att3)
    // album 4 : accents
    await suivant(s, 9104)
    await attendreLien(s.p, '/album/4444')
    l = await lien(s.p)
    noter(`${T} accents (album trouvé)`, 'https://www.deezer.com/album/4444', l.href, l.href === 'https://www.deezer.com/album/4444')

    // ---- 2. Dix balayages rapides puis toucher = album affiché ----
    await s.p.goto(URL_APP); await s.p.waitForSelector('#annee'); await s.p.selectOption('#annee', '2026'); await s.p.waitForSelector('[data-testid=choix-mode]'); await s.p.click('[data-testid=mode-pochettes]'); await s.p.waitForSelector('[data-testid=carte-pochette]')
    await attendreId(s.p, 9101)
    for (let k = 0; k < 10; k++) {
      if (tactile) { const r = await centre(s.p.locator('[data-testid=carte-pochette]')); await glisserDepuis(s, r.x + 90, r.y, -170, 80, 4) }
      else await s.p.click('[data-testid=suivant]')
      await pause(60)
    }
    await pause(600)
    const id10 = await carteId(s.p)
    l = await lien(s.p)
    const attendu10 = ANNEES[2026].find((x) => x.id === id10)
    const lienAttendu10 = attendu10.deezer_album_id ? `https://www.deezer.com/album/${attendu10.deezer_album_id}` : null
    u = await clic(s)
    noter(`${T} dix balayages puis toucher`, `album affiché ${id10} (indice > 0), ouverture = son lien`, `album ${id10}, lien ${l.href}, ouvert ${u}`, id10 !== 9101 && l.id === id10 && (lienAttendu10 ? u === lienAttendu10 : u?.startsWith(ENC)) && u === l.href)
    if (s.etat.interdits.length) noter(`${T} 2026 écriture`, 'aucune', s.etat.interdits.join(','), false)
    await fermer(s)
  }

  // ---- 3. 2024 trouvé par la recherche ----
  {
    const s = await session(largeur); s.tactile = tactile
    await ouvrir(s, 2024)
    await attendreLien(s.p, '/album/3333')
    const u = await clic(s)
    noter(`${T} 2024 trouvé par la recherche`, 'https://www.deezer.com/album/3333', String(u), u === 'https://www.deezer.com/album/3333')
    await fermer(s)
  }

  // ---- 4. 2006 sans titre : recherche sur l'artiste seul ----
  {
    const s = await session(largeur); s.tactile = tactile
    await ouvrir(s, 2006)
    const l = await lien(s.p)
    const att = ENC + encodeURIComponent('Daft & Punk/ü')
    const u = await clic(s)
    noter(`${T} 2006 sans titre`, `${att} (& / ü encodés), « Chercher sur Deezer »`, `${l.href} | ${l.libelle} | ouvert ${u}`, l.href === att && l.libelle === 'Chercher sur Deezer' && u === att)
    await s.p.screenshot({ path: `${SORTIE}/bo9_${largeur}_2006.png` })
    await fermer(s)
  }

  // ---- 5. Image refusée : le lien vers l'album reste ----
  {
    const s = await session(largeur, { imagesRefusees: true }); s.tactile = tactile
    await ouvrir(s, 2026)
    await s.p.waitForSelector('[data-testid=pochette-neutre]'); await pause(500)
    const l = await lien(s.p)
    noter(`${T} image refusée (onError)`, 'pochette neutre, lien vers l\'album 1111 gardé', `neutre ${await s.p.locator('[data-testid=pochette-neutre]').count() === 1} | ${l.href}`, l.href === 'https://www.deezer.com/album/1111' && l.identifie === 'oui')
    await suivant(s, 9102); await attendreLien(s.p, '/album/2222'); await pause(500)
    const l2 = await lien(s.p)
    noter(`${T} image refusée, album trouvé`, 'lien /album/2222 gardé malgré l\'image neutre', l2.href, l2.href === 'https://www.deezer.com/album/2222')
    await fermer(s)
  }

  // ---- 6. Deezer coupé : lien de recherche (l'identifiant de la base reste utilisable) ----
  {
    const s = await session(largeur, { deezerCoupe: true }); s.tactile = tactile
    await ouvrir(s, 2026)
    await suivant(s, 9102)
    await s.p.waitForSelector('[data-testid=pochette-neutre][data-chargement=non]', { timeout: 30000 })
    const l = await lien(s.p)
    const att = ENC + encodeURIComponent('Simon & Garfunkel Bridge/Over "Troubled" Water')
    const u = await clic(s)
    noter(`${T} Deezer coupé`, `recherche ${att}`, `${l.href} | ouvert ${u}`, l.href === att && u === att)
    await fermer(s)
  }

  // ---- 7. Gestes : balayage depuis le logo, toucher en admin (tactile) ----
  if (tactile) {
    const s = await session(largeur); s.tactile = true
    await ouvrir(s, 2026, true)
    await attendreId(s.p, 9101)
    const c = await centre(s.p.locator('[data-testid=lien-deezer]'))
    await glisserDepuis(s, c.x, c.y, -170, 120, 8)
    await pause(700)
    const id = await carteId(s.p)
    await pause(300)
    const popups = s.etat.ouverts.length
    noter(`${T} balayage parti du logo`, 'album suivant (9102), rien ouvert, pas de fenêtre de modification', `album ${id}, requêtes deezer.com ${popups}, fenêtre ${await s.p.locator('[role=dialog]').count()}`, id === 9102 && popups === 0 && (await s.p.locator('[role=dialog]').count()) === 0)
    await s.p.click('[data-testid=precedent]'); await attendreId(s.p, 9101); await pause(400)
    const u = await clic(s)
    noter(`${T} toucher le logo en admin`, 'ouvre Deezer, pas de fenêtre de modification, même album', `ouvert ${u}, fenêtre ${await s.p.locator('[role=dialog]').count()}, album ${await carteId(s.p)}`, u === 'https://www.deezer.com/album/1111' && (await s.p.locator('[role=dialog]').count()) === 0 && (await carteId(s.p)) === 9101)
    const r = await centre(s.p.locator('[data-testid=rang-pochette]'))
    await tapA(s, r.x, r.y - 6); await pause(400)
    // BO13 : toucher le numéro ne fait plus rien ; la modification s'ouvre par le bouton « Modifier »
    noter(`${T} toucher le numéro en admin (BO13)`, 'rien : pas de fenêtre', `fenêtre ${await s.p.locator('[role=dialog]').count()}`, (await s.p.locator('[role=dialog]').count()) === 0)
    await s.p.click('[data-testid=modifier]'); await pause(400)
    noter(`${T} bouton Modifier en admin (BO13)`, 'la fenêtre de modification s\'ouvre', `fenêtre ${await s.p.locator('[role=dialog]').count()}`, (await s.p.locator('[role=dialog]').count()) === 1)
    await s.p.screenshot({ path: `${SORTIE}/bo9_${largeur}_admin.png` })
    if (s.etat.interdits.length) noter(`${T} admin écriture`, 'aucune', s.etat.interdits.join(','), false)
    await fermer(s)
  } else {
    const s = await session(largeur); s.tactile = false
    await ouvrir(s, 2026, true)
    await attendreId(s.p, 9101)
    const u = await clic(s)
    noter(`${T} toucher le logo en admin (souris)`, 'ouvre Deezer, pas de fenêtre de modification', `ouvert ${u}, fenêtre ${await s.p.locator('[role=dialog]').count()}`, u === 'https://www.deezer.com/album/1111' && (await s.p.locator('[role=dialog]').count()) === 0)
    await fermer(s)
  }

  // ---- 8. Mots coupés (artiste, titre) sur la carte avec logo ----
  {
    const s = await session(largeur); s.tactile = tactile
    await ouvrir(s, 2026)
    await suivant(s, 9102)
    const coupes = await s.p.evaluate(() => [...document.querySelectorAll('[data-carte] [data-nom]')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent))
    noter(`${T} aucun texte coupé`, 'aucun', coupes.length ? coupes.join(' ; ') : 'aucun', coupes.length === 0)
    await fermer(s)
  }
}
await b.close()
writeFileSync(`${SORTIE}/resultats_bo9.md`, `| Test | Attendu | Mesuré | Verdict |\n|---|---|---|---|\n${res.join('\n')}\n`)
process.exit(res.some((x) => x.endsWith('| KO |')) ? 1 : 0)
