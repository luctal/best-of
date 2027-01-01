// Banc navigateur BO13 : « un geste, une action » sur la carte Pochettes (écran Année et All time), bouton Modifier, modification depuis All time.
// Base ENTIÈREMENT simulée en mémoire (tables albums, annees, vue classement_all_time, rpc modifier_album / supprimer_album / recalculer_annee / verifier_code) :
// aucune écriture réelle, aucun appel à la vraie base. Deezer simulé. 360, 390 et 1100 px, appareils simulés (Android, iPhone, ordinateur).
// Variables : PW_DIR, CHROME_BIN, SORTIE. Serveur : vite preview sur le port 5199.
// Usage : node scripts/bo13/banc.mjs [partie ...]  parties : geste, modifier, alltime, edition, page  (défaut : toutes)
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
const { chromium } = createRequire(process.env.PW_DIR + '/')('playwright-core')
const SORTIE = process.env.SORTIE
mkdirSync(SORTIE, { recursive: true })
const PARTIES = process.argv.slice(2).length ? process.argv.slice(2) : ['geste', 'modifier', 'alltime', 'edition', 'page']
const APP = 'http://localhost:5199/best-of/'
const res = []
let ko = 0
const noter = (test, attendu, mesure, ok) => { if (!ok) ko++; res.push(`| ${test} | ${attendu} | ${mesure} | ${ok ? 'OK' : 'KO'} |`); console.error(ok ? 'ok ' : 'KO ', test, '|', mesure) }
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')
const UA = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  android: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36',
  ordinateur: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
}
const TAILLES = [{ largeur: 360, ua: UA.android, nom: 'android' }, { largeur: 390, ua: UA.iphone, nom: 'iphone' }, { largeur: 1100, ua: UA.ordinateur, nom: 'ordinateur' }].filter((t) => !process.env.LARGEUR || String(t.largeur) === process.env.LARGEUR) // LARGEUR : une seule taille (mutations)
const WEB = (chemin) => `https://www.deezer.com/${chemin}`
const forme = (nom, chemin) => nom === 'iphone' ? `deezer://www.deezer.com/${chemin}` : nom === 'android' ? `intent://www.deezer.com/${chemin}#Intent;scheme=deezer;package=deezer.android.app;S.browser_fallback_url=${encodeURIComponent(WEB(chemin))};end` : WEB(chemin)
const lienAlbum = (t, a) => forme(t.nom, a.deezer_album_id ? `album/${a.deezer_album_id}` : `search/${encodeURIComponent(`${a.artiste} ${a.album ?? ''}`.trim())}`)

// ---- Base simulée ----
const MEILLEUR = 1.59
const scoreDe = (c, m) => c / Math.pow(m, 0.8)
function donnees() {
  const rows = []
  const c26 = [9, 8, 8, 7, 6, 5, 5, 4, 3, 3, 2, 1]
  c26.forEach((c, k) => rows.push(ligne(101 + k, 2026, c)))
  ;[9, 7, 5, 4, 2, 1].forEach((c, k) => rows.push(ligne(201 + k, 2025, c)))
  return rows
}
function ligne(id, annee, c) {
  const sc = scoreDe(c, 10)
  return { id, annee, artiste: `Artiste ${id}`, album: `Titre ${id}`, deezer_album_id: id % 3 === 0 ? 5000 + id : null, coeurs: c, morceaux: 10, score: sc, note: (sc * 20) / MEILLEUR, date_ecoute: `${annee}-03-01`, rang_historique: null, format_source: 'appli', donnees_brutes: {}, a_verifier: false }
}
const vueDe = (rows) => [...rows].sort((a, b) => b.note - a.note || a.id - b.id).map((a, _, tous) => ({ id: a.id, annee: a.annee, artiste: a.artiste, album: a.album, note: a.note, centile: Number((100 * (1 - tous.filter((x) => x.note > a.note).length / tous.length)).toFixed(2)), rang_all_time: 1 + tous.filter((x) => x.note > a.note).length, approximatif: false, provisoire: false }))
const lireCorps = (r) => { try { return JSON.parse(r.request().postData() ?? '{}') } catch { return {} } }

const b = await chromium.launch({ executablePath: process.env.CHROME_BIN })
async function session(t) {
  const ctx = await b.newContext({ viewport: { width: t.largeur, height: 800 }, hasTouch: t.largeur < 640, userAgent: t.ua })
  const p = await ctx.newPage()
  p.setDefaultTimeout(20000)
  const etat = { rows: donnees(), interdits: [], ecritures: [], rpc: [] }
  await p.addInitScript(() => { try { localStorage.clear() } catch { /* rien */ } window.__ouverts = [] })
  await ctx.route(/\/\/api\.deezer\.com\/search\/album/, (r) => {
    const u = new URL(r.request().url()); const cb = u.searchParams.get('callback'); const q = u.searchParams.get('q') ?? ''
    const data = /Corrigé/.test(q) ? [{ id: 9999, title: 'Titre Corrigé', nb_tracks: 10, record_type: 'album', artist: { name: 'Artiste 101' } }] : []
    return r.fulfill({ status: 200, contentType: 'application/javascript', body: `${cb}(${JSON.stringify({ data })})` })
  })
  await ctx.route(/\/\/api\.deezer\.com\/album\/\d+\/image/, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PNG }))
  await ctx.route(/\/\/(www\.)?deezer\.com\//, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>Deezer (simulé)</body></html>' }))
  await ctx.route(/\/rest\/v1\/rpc\//, async (r) => {
    const url = r.request().url(); const nom = /rpc\/(\w+)/.exec(url)[1]; const a = lireCorps(r)
    etat.rpc.push(nom)
    const ok = (corps) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(corps) })
    if (nom === 'verifier_code') return ok(true)
    if (nom === 'recalculer_annee') return ok(MEILLEUR)
    if (nom === 'modifier_album') {
      const x = etat.rows.find((y) => y.id === a.p_id)
      if (x) Object.assign(x, { annee: a.p_annee, artiste: a.p_artiste, album: a.p_album, coeurs: a.p_coeurs, morceaux: a.p_morceaux, score: a.p_score, note: a.p_note, date_ecoute: a.p_date_ecoute })
      etat.ecritures.push(`modifier ${a.p_id}`)
      return ok(null)
    }
    if (nom === 'supprimer_album') { etat.rows = etat.rows.filter((y) => y.id !== a.p_id); etat.ecritures.push(`supprimer ${a.p_id}`); return ok(null) }
    etat.interdits.push(url); return r.abort()
  })
  await ctx.route(/\/rest\/v1\/(albums|annees|classement_all_time)\?/, (r) => {
    const u = new URL(r.request().url()); const table = u.pathname.split('/').pop(); const q = u.searchParams
    let rows
    if (table === 'annees') rows = [2025, 2026].map((an) => ({ annee: an, meilleur_score: MEILLEUR }))
    else if (table === 'classement_all_time') rows = vueDe(etat.rows)
    else {
      rows = [...etat.rows].sort((x, y) => x.id - y.id)
      for (const [k, v] of q.entries()) { const m = /^eq\.(.*)$/.exec(v); if (m && (k === 'annee' || k === 'id')) rows = rows.filter((x) => String(x[k]) === m[1]) }
      const cols = q.get('select')
      if (cols && cols !== '*') rows = rows.map((x) => Object.fromEntries(cols.split(',').map((c) => [c, x[c]])))
    }
    const off = Number(q.get('offset') ?? 0); const lim = q.get('limit') ? Number(q.get('limit')) : 1000
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rows.slice(off, off + lim)) })
  })
  return { ctx, p, etat, t }
}
async function poserEcouteur(p) {
  await p.evaluate(() => {
    document.getElementById('root').addEventListener('click', (e) => {
      const el = e.target instanceof Element ? e.target.closest('a[data-testid=lien-deezer], a[data-testid=lien-nom]') : null
      if (!el) return
      if (!e.defaultPrevented) window.__ouverts.push({ href: el.getAttribute('href'), target: el.getAttribute('target'), qui: el.dataset.testid })
      e.preventDefault()
    })
  })
}
async function ouvrir(s, { ecran, admin, mode }) {
  const p = s.p
  await p.goto(ecran === 'alltime' ? `${APP}#all-time` : APP)
  await p.waitForSelector(ecran === 'alltime' ? '[data-testid=choix-mode]' : '#annee')
  if (admin) {
    await p.getByRole('button', { name: 'Admin', exact: true }).click()
    await p.locator('input').first().fill('essai')
    await p.getByRole('button', { name: /Entrer|Valider|Ouvrir/ }).first().click()
    await p.waitForSelector('#annee')
    if (ecran === 'alltime') { await p.getByRole('button', { name: 'All time', exact: true }).click() }
  }
  if (ecran === 'annee') { await p.selectOption('#annee', '2026') }
  await p.waitForSelector('[data-testid=choix-mode]')
  await poserEcouteur(p)
  if (mode === 'pochettes') { await p.click('[data-testid=mode-pochettes]'); await p.waitForSelector('[data-testid=carte-pochette]') }
  else if (ecran === 'annee') await p.waitForSelector('[data-testid=nombre-albums]')
  else await p.waitForSelector('[data-testid=tableau-all-time], [data-testid=cartes-all-time]')
}
const carte = (p) => p.evaluate(() => { const c = document.querySelector('[data-testid=carte-pochette]'); if (!c) return null; const n = document.querySelector('[data-testid=lien-nom]'); const a = document.querySelector('[data-testid=lien-deezer]'); return { id: Number(c.dataset.id), indice: Number(c.dataset.indice), rang: Number(c.dataset.rang), hrefNom: n.getAttribute('href'), targetNom: n.getAttribute('target'), href: a.getAttribute('href'), image: document.querySelector('[data-testid=pochette-image]')?.getAttribute('src') ?? null, titre: document.querySelector('[data-testid=album-pochette]')?.textContent ?? null, modifier: !!document.querySelector('[data-testid=modifier]'), dialog: !!document.querySelector('[role=dialog]'), hNom: Math.round(n.getBoundingClientRect().height), lNom: Math.round(n.getBoundingClientRect().width), lCarte: Math.round(c.getBoundingClientRect().width) } })
const attendreId = (p, id) => p.waitForFunction((n) => Number(document.querySelector('[data-testid=carte-pochette]')?.dataset.id) === n, id)
const suivant = async (s, id) => { await s.p.click('[data-testid=suivant]'); await attendreId(s.p, id); await pause(250) }
const ouverts = (p) => p.evaluate(() => window.__ouverts)
const videOuverts = (p) => p.evaluate(() => { window.__ouverts.length = 0 })
const dialog = (p) => p.locator('[role=dialog]').count()
async function toucher(s, sel, dx = 0, dy = 0) { // toucher (tactile) ou cliquer (souris) au centre d'un élément, sans l'interpréter
  const r = await s.p.locator(sel).first().boundingBox()
  const x = r.x + r.width / 2 + dx, y = r.y + r.height / 2 + dy
  if (s.t.largeur < 640) {
    const cdp = await s.ctx.newCDPSession(s.p)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await pause(40)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await cdp.detach()
  } else await s.p.mouse.click(x, y)
  await pause(300)
}
async function balayerDepuis(s, sel) { // balayage tactile vers la gauche, parti du centre d'un élément
  const r = await s.p.locator(sel).first().boundingBox()
  const cdp = await s.ctx.newCDPSession(s.p)
  const x0 = Math.min(r.x + r.width / 2 + 40, s.t.largeur - 20), y = r.y + r.height / 2
  const tc = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  await tc('touchStart', x0)
  for (let i = 1; i <= 8; i++) { await tc('touchMove', x0 - i * 25); await pause(20) }
  await tc('touchEnd', 0); await cdp.detach(); await pause(500)
}
const rangAttendu = (rows, id) => { const x = rows.find((y) => y.id === id); return x ? 1 + rows.filter((y) => y.note > x.note).length : null }

// ---- 1. Principe « un geste, une action » sur les deux écrans, admin et hors admin ----
if (PARTIES.includes('geste') || PARTIES.includes('modifier')) {
  for (const t of TAILLES) for (const ecran of ['annee', 'alltime']) for (const admin of [false, true]) {
    const T = `${t.largeur} px ${ecran === 'annee' ? 'Année' : 'All time'} ${admin ? 'admin' : 'hors admin'}`
    const s = await session(t)
    try {
      await ouvrir(s, { ecran, admin, mode: 'pochettes' })
      await pause(300)
      let c = await carte(s.p)
      const idPremier = c.id
      const premier = s.etat.rows.find((y) => y.id === idPremier)
      const att = lienAlbum(t, premier)
      if (PARTIES.includes('geste')) {
        noter(`${T} : le nom est un vrai lien`, `${att}, ≥ 44 px de haut, limité au texte (largeur < carte)`, `${c.hrefNom} | ${c.hNom} × ${c.lNom} px (carte ${c.lCarte}) | target ${c.targetNom}`, c.hrefNom === att && c.hNom >= 44 && c.lNom < c.lCarte && (t.nom === 'ordinateur' ? c.targetNom === '_blank' : c.targetNom === null))
        await toucher(s, '[data-testid=lien-nom] [data-testid=artiste-pochette]')
        let o = await ouverts(s.p)
        noter(`${T} : toucher l'artiste`, `ouvre ${att}`, JSON.stringify(o.map((x) => x.href)), o.length === 1 && o[0].href === att && o[0].qui === 'lien-nom')
        await videOuverts(s.p)
        await toucher(s, '[data-testid=album-pochette]')
        o = await ouverts(s.p)
        noter(`${T} : toucher le titre`, `ouvre ${att}`, JSON.stringify(o.map((x) => x.href)), o.length === 1 && o[0].href === att)
        await videOuverts(s.p)
        await toucher(s, '[data-testid=lien-deezer]')
        o = await ouverts(s.p)
        noter(`${T} : toucher le petit lien « Deezer »`, `ouvre ${att}`, JSON.stringify(o.map((x) => x.href)), o.length === 1 && o[0].href === att && o[0].qui === 'lien-deezer')
        await videOuverts(s.p)
        // le reste de la carte ne fait rien, même en admin
        for (const [nom, sel] of [['pochette', '[data-testid=pochette-neutre], [data-testid=pochette-image]'], ['numéro', '[data-testid=rang-pochette]'], ['infos', '[data-testid=infos-pochette]']]) {
          await toucher(s, sel, nom === 'numéro' ? -40 : 0)
        }
        o = await ouverts(s.p)
        c = await carte(s.p)
        noter(`${T} : toucher pochette, numéro, infos`, 'rien : ni Deezer, ni fenêtre, même album', `ouvertures ${o.length}, fenêtre ${c.dialog}, album ${c.id}`, o.length === 0 && !c.dialog && c.id === idPremier)
        if (t.largeur < 640) {
          await balayerDepuis(s, '[data-testid=artiste-pochette]')
          o = await ouverts(s.p); c = await carte(s.p)
          noter(`${T} : balayer en partant du nom`, 'album suivant, rien ouvert', `album ${c.id}, ouvertures ${o.length}`, c.id !== idPremier && o.length === 0)
        }
      }
      if (PARTIES.includes('modifier')) {
        c = await carte(s.p)
        noter(`${T} : bouton « Modifier »`, admin ? 'présent' : 'absent', String(c.modifier), c.modifier === admin)
        if (admin) {
          await s.p.click('[data-testid=modifier]'); await pause(400)
          noter(`${T} : « Modifier » ouvre la fenêtre`, 'fenêtre « Modifier la ligne »', `fenêtre ${await dialog(s.p)}`, (await dialog(s.p)) === 1)
          const avant = (await carte(s.p)).id
          await s.p.keyboard.press('ArrowRight'); await pause(400)
          noter(`${T} : flèches pendant la modification`, 'sans effet', `album ${avant} → ${(await carte(s.p)).id}`, (await carte(s.p)).id === avant)
          await s.p.getByRole('button', { name: 'Annuler' }).click(); await pause(200)
          await s.p.keyboard.press('ArrowRight'); await pause(500)
          noter(`${T} : flèches après la fenêtre`, 'album suivant', `album ${(await carte(s.p)).id}`, (await carte(s.p)).id !== avant)
        }
        // Mode Liste : toucher une ligne
        await s.p.click('[data-testid=mode-liste]'); await pause(500)
        const ligneSel = ecran === 'annee' ? '[data-id]:not([data-testid])' : 'tr[data-id], li[data-id]'
        const nb = await s.p.locator(ligneSel).count()
        if (nb > 0) {
          await s.p.locator(ligneSel).first().click(); await pause(400)
          noter(`${T} : Liste, toucher une ligne`, admin ? 'ouvre la modification' : 'rien', `fenêtre ${await dialog(s.p)}`, (await dialog(s.p)) === (admin ? 1 : 0))
        } else noter(`${T} : Liste, ligne introuvable`, 'au moins une', '0', false)
      }
      if (s.etat.interdits.length) noter(`${T} : appels interdits`, 'aucun', s.etat.interdits.join(','), false)
    } catch (e) { noter(`${T} : erreur du banc`, 'aucune', String(e.message).split('\n')[0], false); await s.p.screenshot({ path: `${SORTIE}/echec_${t.largeur}_${ecran}_${admin}.png` }).catch(() => {}) }
    await s.ctx.close()
  }
}

// ---- 2. Modification depuis All time : Pochettes et Liste, note qui déplace, suppression, filtre ----
if (PARTIES.includes('edition') || PARTIES.includes('alltime')) {
  for (const t of TAILLES) {
    const T = `${t.largeur} px All time`
    const ouvrirFiltres = async (s) => { if (t.largeur < 640) { const bt = s.p.locator('[data-testid=filtres-bouton]'); if ((await bt.getAttribute('aria-expanded')) !== 'true') await bt.click() } }
    const remplir = async (s, label, v) => s.p.getByLabel(label).fill(String(v))
    const enregistrer = async (s) => { await s.p.getByRole('button', { name: 'Enregistrer' }).click(); await s.p.waitForSelector('[role=dialog]', { state: 'detached' }); await pause(700) }
    // a) correction d'un nom en Pochettes, filtre période 2026 actif
    {
      const s = await session(t)
      try {
        await ouvrir(s, { ecran: 'alltime', admin: true, mode: 'pochettes' })
        await ouvrirFiltres(s); await s.p.selectOption('[data-testid=periode-de]', '2026'); await pause(300)
        const avant = await carte(s.p)
        await s.p.click('[data-testid=modifier]'); await s.p.waitForSelector('[role=dialog]')
        const ecr = await s.p.evaluate(() => document.querySelector('[role=dialog] h2').textContent)
        await remplir(s, 'Titre', 'Titre Corrigé'); await remplir(s, 'Artiste', 'Artiste 101')
        await enregistrer(s)
        await s.p.waitForFunction(() => /\/album\/9999/.test(document.querySelector('[data-testid=pochette-image]')?.getAttribute('src') ?? ''), null, { timeout: 8000 }).catch(() => {})
        const apres = await carte(s.p)
        const nDe = await s.p.inputValue('[data-testid=periode-de]').catch(() => '2026')
        noter(`${T} : corriger un nom (Pochettes, filtre 2026)`, `même album ${avant.id}, même rang, nouvelle pochette 9999 et lien /album/9999 ou recherche au nouveau nom`, `album ${apres.id} indice ${apres.indice} rang ${apres.rang} | image ${apres.image} | ${apres.titre}`, apres.id === avant.id && apres.titre === 'Titre Corrigé' && /album\/9999/.test(apres.image ?? '') && ecr.includes('Modifier'))
        noter(`${T} : filtre gardé après l'enregistrement`, 'période « de » = 2026, même position', `de ${nDe}, indice ${apres.indice} (avant ${avant.indice})`, nDe === '2026' && apres.indice === avant.indice)
        noter(`${T} : écritures simulées seules`, `modifier ${avant.id}, aucun appel interdit`, `${s.etat.ecritures.join(';')} | interdits ${s.etat.interdits.length}`, s.etat.ecritures.join(';') === `modifier ${avant.id}` && s.etat.interdits.length === 0)
        await s.p.screenshot({ path: `${SORTIE}/bo13_${t.largeur}_alltime_apres_correction.png` })
        // b) note qui déplace l'album : un album du milieu (106) passe à 10 cœurs sur 10 -> tête du classement
        for (const k of [102, 103, 104, 105, 106]) await suivant(s, k)
        const apres0 = await carte(s.p)
        const id = apres0.id
        await s.p.click('[data-testid=modifier]'); await s.p.waitForSelector('[role=dialog]')
        await remplir(s, 'Cœurs', 10); await remplir(s, 'Morceaux', 10)
        await enregistrer(s)
        await pause(500)
        const c2 = await carte(s.p)
        const attendu = rangAttendu(s.etat.rows, id)
        noter(`${T} : note modifiée, l'album se déplace`, `même album ${id}, nouveau rang ${attendu} (l'ancien était ${apres0.rang})`, `album ${c2.id}, rang ${c2.rang}, indice ${c2.indice}`, c2.id === id && c2.rang === attendu && c2.rang !== apres0.rang)
        // c) sortie du filtre : un album en 3e position passe en 2025 alors que le filtre est 2026 -> même position, un autre album
        await s.p.click('[data-testid=suivant]'); await pause(450); await s.p.click('[data-testid=suivant]'); await pause(450)
        const avantC = await carte(s.p)
        await s.p.click('[data-testid=modifier]'); await s.p.waitForSelector('[role=dialog]')
        await remplir(s, 'Année', 2025)
        await enregistrer(s)
        const c3 = await carte(s.p)
        noter(`${T} : l'album ne répond plus au filtre`, 'reste à la même position (3e) dans la liste filtrée, un autre album', `indice ${avantC.indice} → ${c3.indice}, album ${avantC.id} → ${c3.id}`, avantC.indice === 2 && c3.indice === avantC.indice && c3.id !== avantC.id)
        // d) suppression
        const totalAvant = await s.p.evaluate(() => Number(document.querySelector('[data-testid=nombre-albums]').dataset.total))
        const aSupprimer = c3.id
        await s.p.click('[data-testid=modifier]'); await s.p.waitForSelector('[role=dialog]')
        await s.p.getByRole('button', { name: 'Supprimer' }).click(); await s.p.getByRole('button', { name: 'Confirmer la suppression' }).click()
        await s.p.waitForSelector('[role=dialog]', { state: 'detached' }); await pause(800)
        const c4 = await carte(s.p)
        const totalApres = await s.p.evaluate(() => Number(document.querySelector('[data-testid=nombre-albums]').dataset.total))
        noter(`${T} : suppression`, 'même position, album suivant, un album de moins', `indice ${c3.indice} → ${c4.indice}, album ${aSupprimer} → ${c4.id}, total ${totalAvant} → ${totalApres}`, c4.indice === c3.indice && c4.id !== aSupprimer && totalApres === totalAvant - 1 && s.etat.ecritures.includes(`supprimer ${aSupprimer}`))
        if (s.etat.interdits.length) noter(`${T} : appels interdits`, 'aucun', s.etat.interdits.join(','), false)
      } catch (e) { noter(`${T} : édition Pochettes, erreur du banc`, 'aucune', String(e.message).split('\n')[0], false); await s.p.screenshot({ path: `${SORTIE}/echec_edition_${t.largeur}.png` }).catch(() => {}) }
      await s.ctx.close()
    }
    // e) correction d'un nom en Liste, filtre actif
    {
      const s = await session(t)
      try {
        await ouvrir(s, { ecran: 'alltime', admin: true, mode: 'liste' })
        await s.p.fill('[data-testid=recherche]', 'Artiste 10'); await pause(500)
        const n0 = await s.p.evaluate(() => Number(document.querySelector('[data-testid=nombre-albums]').dataset.total))
        await s.p.locator('tr[data-id="103"], li[data-id="103"]').first().click(); await s.p.waitForSelector('[role=dialog]')
        const prerempli = await s.p.getByLabel('Titre').inputValue()
        const coeurs = await s.p.getByLabel('Cœurs').inputValue()
        await s.p.getByLabel('Titre').fill('Titre Liste Corrigé')
        await s.p.getByRole('button', { name: 'Enregistrer' }).click(); await s.p.waitForSelector('[role=dialog]', { state: 'detached' }); await pause(800)
        const texte = await s.p.locator('tr[data-id="103"], li[data-id="103"]').first().textContent()
        const n1 = await s.p.evaluate(() => Number(document.querySelector('[data-testid=nombre-albums]').dataset.total))
        const recherche = await s.p.inputValue('[data-testid=recherche]')
        noter(`${T} : corriger un nom (Liste, recherche active)`, 'fenêtre préremplie (ligne complète lue par id), nouveau nom dans la liste, recherche gardée', `titre lu « ${prerempli} », cœurs lus « ${coeurs} » ; ligne « ${texte.trim().slice(0, 50)} » ; recherche « ${recherche} », ${n0} → ${n1}`, prerempli === 'Titre 103' && coeurs === '8' && texte.includes('Titre Liste Corrigé') && recherche === 'Artiste 10' && n0 === n1)
      } catch (e) { noter(`${T} : édition Liste, erreur du banc`, 'aucune', String(e.message).split('\n')[0], false) }
      await s.ctx.close()
    }
  }
}

// ---- 3. Mise en page à 390 × 800 : carte, boutons et « Modifier » visibles sans défiler, sur les deux écrans ----
if (PARTIES.includes('page')) {
  for (const t of TAILLES.filter((x) => x.largeur <= 390)) for (const ecran of ['annee', 'alltime']) {
    const T = `${t.largeur} × 800 ${ecran === 'annee' ? 'Année' : 'All time'} admin`
    const s = await session(t)
    try {
      await ouvrir(s, { ecran, admin: true, mode: 'pochettes' }); await pause(800)
      const g = await s.p.evaluate(() => { const r = (sel) => document.querySelector(sel)?.getBoundingClientRect().toJSON(); const cibles = [...document.querySelectorAll('button, a[data-testid]')].filter((e) => e.offsetParent !== null).map((e) => { const b = e.getBoundingClientRect(); return { nom: e.dataset.testid ?? e.textContent.trim().slice(0, 16), h: Math.round(b.height), l: Math.round(b.width) } }); return { mod: r('[data-testid=modifier]'), suiv: r('[data-testid=suivant]'), carte: r('[data-testid=carte-pochette]'), sh: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth, vh: innerHeight, cibles } })
      noter(`${T} : visible sans défiler`, 'carte, Précédent/Suivant et Modifier dans les 800 px ; page ≤ 800', `bas de Modifier ${Math.round(g.mod.bottom)}, bas de la carte ${Math.round(g.carte.bottom)}, bas des boutons ${Math.round(g.suiv.bottom)}, page ${g.sh}/${g.vh}`, g.mod.bottom <= g.vh && g.suiv.bottom <= g.vh && g.carte.bottom <= g.vh && g.sh <= g.vh)
      const petits = g.cibles.filter((c) => c.h < 44 || c.l < 44).filter((c) => c.nom !== 'lien-deezer')
      noter(`${T} : cibles ≥ 44 px et pas de défilement horizontal`, 'aucune plus petite (hors petit lien, inchangé depuis BO9) ; scrollWidth ≤ largeur', `${petits.length ? JSON.stringify(petits) : `${g.cibles.length} cibles`} ; ${g.sw}/${g.vw}`, petits.length === 0 && g.sw <= g.vw)
      await s.p.screenshot({ path: `${SORTIE}/bo13_${t.largeur}_${ecran}_admin_800.png` })
    } catch (e) { noter(`${T} : erreur du banc`, 'aucune', String(e.message).split('\n')[0], false) }
    await s.ctx.close()
  }
}
await b.close()
console.log(res.join('\n'))
process.exit(ko ? 1 : 0)
