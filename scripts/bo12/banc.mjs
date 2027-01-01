// Banc navigateur BO12 : grande pochette (taille mesurée), lien « Deezer » retiré, choix de la pochette à la main. Session et base simulée copiées du banc BO13.
// Base ENTIÈREMENT simulée en mémoire (tables albums, annees, vue classement_all_time, rpc modifier_album / supprimer_album / recalculer_annee / verifier_code) :
// aucune écriture réelle, aucun appel à la vraie base. Deezer simulé. 360, 390 et 1100 px, appareils simulés (Android, iPhone, ordinateur).
// Variables : PW_DIR, CHROME_BIN, SORTIE. Serveur : vite preview sur le port 5199.
// Usage : node scripts/bo12/banc.mjs [partie ...]  parties : taille, ... (voir plus bas)
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
const { chromium } = createRequire(process.env.PW_DIR + '/')('playwright-core')
const SORTIE = process.env.SORTIE
mkdirSync(SORTIE, { recursive: true })
const PARTIES = process.argv.slice(2).length ? process.argv.slice(2) : ['taille']
const APP = 'http://localhost:5199/best-of/'
const MESURE = process.env.MESURE === '1' // mesure seule (avant les changements) : aucun verdict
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
const TAILLES = [{ largeur: 360, hauteur: 740, ua: UA.android, nom: 'android' }, { largeur: 390, hauteur: 800, ua: UA.iphone, nom: 'iphone' }, { largeur: 1100, hauteur: 800, ua: UA.ordinateur, nom: 'ordinateur' }].filter((t) => !process.env.LARGEUR || String(t.largeur) === process.env.LARGEUR) // LARGEUR : une seule taille (mutations)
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
  const ctx = await b.newContext({ viewport: { width: t.largeur, height: t.hauteur }, hasTouch: t.largeur < 640, userAgent: t.ua })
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
      const el = e.target instanceof Element ? e.target.closest('a[data-testid=lien-nom]') : null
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
const carte = (p) => p.evaluate(() => { const c = document.querySelector('[data-testid=carte-pochette]'); if (!c) return null; const n = document.querySelector('[data-testid=lien-nom]'); const a = document.querySelector('[data-testid=lien-deezer]'); return { id: Number(c.dataset.id), indice: Number(c.dataset.indice), rang: Number(c.dataset.rang), hrefNom: n.getAttribute('href'), targetNom: n.getAttribute('target'), image: document.querySelector('[data-testid=pochette-image]')?.getAttribute('src') ?? null, titre: document.querySelector('[data-testid=album-pochette]')?.textContent ?? null, modifier: !!document.querySelector('[data-testid=modifier]'), dialog: !!document.querySelector('[role=dialog]'), hNom: Math.round(n.getBoundingClientRect().height), lNom: Math.round(n.getBoundingClientRect().width), lCarte: Math.round(c.getBoundingClientRect().width) } })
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


// ---- Taille de la pochette et visibilité, aux trois largeurs, deux écrans, modes admin et hors admin ----
if (PARTIES.includes('taille')) {
  for (const t of TAILLES) for (const ecran of ['annee', 'alltime']) for (const admin of [false, true]) {
    const T = `${t.largeur} × ${t.hauteur} ${ecran === 'annee' ? 'Année' : 'All time'} ${admin ? 'admin' : 'hors admin'}`
    const s = await session(t)
    try {
      await ouvrir(s, { ecran, admin, mode: 'pochettes' }); await pause(900)
      const g = await s.p.evaluate(() => {
        const r = (sel) => document.querySelector(sel)?.getBoundingClientRect().toJSON() ?? null
        const img = r('[data-testid=pochette-image]') ?? r('[data-testid=pochette-neutre]')
        return { img, rang: r('[data-testid=rang-pochette]'), nom: r('[data-testid=lien-nom]'), infos: r('[data-testid=infos-pochette]'), suiv: r('[data-testid=suivant]'), mod: r('[data-testid=modifier]'), sh: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth, vh: innerHeight, src: document.querySelector('[data-testid=pochette-image]')?.getAttribute('src') ?? null }
      })
      const bas = (x) => (x ? Math.round(x.bottom) : 0)
      const visibleSansDefiler = bas(g.nom) <= g.vh && bas(g.infos) <= g.vh && bas(g.rang) <= g.vh && bas(g.img) <= g.vh
      const cible = t.largeur === 1100 ? 380 : t.largeur === 390 ? 300 : 270
      const taille = Math.round(g.img.width)
      res.push(`| ${T} | pochette ${taille} × ${Math.round(g.img.height)} px (cible ≥ ${cible}) ; bas de la pochette ${bas(g.img)}, numéro ${bas(g.rang)}, nom ${bas(g.nom)}, infos ${bas(g.infos)}, Suivant ${bas(g.suiv)}${g.mod ? `, Modifier ${bas(g.mod)}` : ''} ; page ${g.sh}/${g.vh} ; ${g.src ?? 'neutre'} |  | ${MESURE ? 'mesure' : (taille >= cible && visibleSansDefiler && g.sw <= g.vw ? 'OK' : 'KO')} |`)
      if (!MESURE && !(taille >= cible && visibleSansDefiler && g.sw <= g.vw)) ko++
      console.error(`${T} : pochette ${taille} px, nom ${bas(g.nom)}, infos ${bas(g.infos)}, Suivant ${bas(g.suiv)}, page ${g.sh}/${g.vh}`)
      await s.p.screenshot({ path: `${SORTIE}/bo12_${MESURE ? 'avant' : 'apres'}_${t.largeur}_${ecran}_${admin ? 'admin' : 'public'}.png` })
    } catch (e) { noter(`${T} : erreur du banc`, 'aucune', String(e.message).split('\n')[0], false) }
    await s.ctx.close()
  }
}
await b.close()
console.log(res.join('\n'))
process.exit(ko ? 1 : 0)
