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
const CODE_ESSAI = 'essai' // code factice saisi dans le banc (la base est simulée)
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
  Object.assign(rows.find((x) => x.id === 105), { artiste: 'Artiste 105' }) // recherche « artiste titre » vide, « titre » seul non vide (repli)
  rows.push({ ...ligne(120, 2026, 3), artiste: 'VA', album: 'Help! A Day In The Life', deezer_album_id: null }) // artiste collectif
  rows.push({ ...ligne(301, 2006, 5), artiste: 'Beirut', album: null, deezer_album_id: null }) // 2006 sans titre
  return rows
}
function ligne(id, annee, c) {
  const sc = scoreDe(c, 10)
  return { id, annee, artiste: `Artiste ${id}`, album: `Titre ${id}`, deezer_album_id: id % 3 === 0 ? 5000 + id : null, coeurs: c, morceaux: 10, score: sc, note: (sc * 20) / MEILLEUR, date_ecoute: `${annee}-03-01`, rang_historique: null, format_source: 'appli', donnees_brutes: {}, a_verifier: false }
}
const vueDe = (rows) => [...rows].sort((a, b) => b.note - a.note || a.id - b.id).map((a, _, tous) => ({ id: a.id, annee: a.annee, artiste: a.artiste, album: a.album, note: a.note, centile: Number((100 * (1 - tous.filter((x) => x.note > a.note).length / tous.length)).toFixed(2)), rang_all_time: 1 + tous.filter((x) => x.note > a.note).length, approximatif: false, provisoire: false }))
// Deezer simulé pour la fenêtre de choix. Fiches : année, morceaux, type ; quelques albums particuliers.
const SPECIAUX = {
  8010: { title: 'Beirut Live 2012', artist: 'Beirut', date: '2012-05-05', nb: 12, type: 'album' },
  8002: { title: 'Lon Gisland', artist: 'Beirut', date: '2005-11-01', nb: 5, type: 'ep' },
  8003: { title: 'The Flying Club Cup', artist: 'Beirut', date: '2007-10-09', nb: 12, type: 'album' },
  8001: { title: 'Gulag Orkestar', artist: 'Beirut', date: '2006-05-16', nb: 10, type: 'album' },
  5102: { title: 'Titre 102', artist: 'Artiste 102', date: '2026-01-01', nb: 10, type: 'album' },
  6001: { title: 'Autre titre 6001', artist: 'Artiste 101', date: '2026-02-02', nb: 11, type: 'album' },
  6002: { title: 'Titre 101 (édition deluxe)', artist: 'Artiste 101', date: '2026-03-03', nb: 19, type: 'compile' },
  6003: { title: 'Titre 101', artist: 'Artiste 101', date: '2026-04-04', nb: 10, type: 'album' },
  6100: { title: 'Help! A Day In The Life', artist: 'War Child Records', date: '2021-01-01', nb: 19, type: 'album' },
}
const ficheDe = (id) => { const f = SPECIAUX[id] ?? (id >= 7000 && id < 7100 ? { title: `Album ${id}`, artist: 'Artiste Many', date: '2020-01-01', nb: 9, type: 'album' } : null); return f ? { id, title: f.title, artist: { name: f.artist }, release_date: f.date, nb_tracks: f.nb, record_type: f.type } : null }
const brut = (id) => { const f = SPECIAUX[id] ?? { title: `Album ${id}`, artist: 'Artiste Many', nb: 9, type: 'album' }; return { id, title: f.title, artist: { name: f.artist }, nb_tracks: f.nb, record_type: f.type } }
function resultatsPour(q) {
  if (/Many/.test(q)) return Array.from({ length: 45 }, (_, k) => brut(7000 + k))
  if (q === 'Beirut') return [8010, 8002, 8003, 8001].map(brut)
  if (q === 'Help! A Day In The Life') return [6100].map(brut)
  if (q === 'Artiste 105 Titre 105') return []
  if (q === 'Titre 105') return [6001, 6003].map(brut)
  if (q === 'Introuvable') return []
  return [6001, 5102, 6002, 6003].map(brut)
}
const lireCorps = (r) => { try { return JSON.parse(r.request().postData() ?? '{}') } catch { return {} } }

const b = await chromium.launch({ executablePath: process.env.CHROME_BIN })
async function session(t) {
  const ctx = await b.newContext({ viewport: { width: t.largeur, height: t.hauteur }, hasTouch: t.largeur < 640, userAgent: t.ua })
  const p = await ctx.newPage()
  p.setDefaultTimeout(20000)
  const etat = { rows: donnees(), interdits: [], ecritures: [], rpc: [], recherches: [], args: [], lecturesFiches: 0, enVol: 0, maxEnVol: 0, appelsLienCourt: 0, reseauCoupe: false, deezerCoupe: false, codeRefuse: false, fonctionAbsente: false, erreurServeur: null, delaiFiche: 0, lienCourtOk: false }
  await p.addInitScript(() => {
    try { if (!sessionStorage.getItem('__init')) { localStorage.clear(); sessionStorage.setItem('__init', '1') } } catch { /* rien */ }
    window.__ouverts = []
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { readText: () => (window.__presse === undefined ? Promise.reject(new Error('refusé')) : Promise.resolve(window.__presse)) } })
  })
  await ctx.route(/\/\/api\.deezer\.com\/search\/album/, (r) => {
    const u = new URL(r.request().url()); const cb = u.searchParams.get('callback'); const q = u.searchParams.get('q') ?? ''
    if (etat.deezerCoupe) return r.abort()
    const limite = Number(u.searchParams.get('limit')); const index = Number(u.searchParams.get('index') ?? 0)
    let data = /Corrigé/.test(q) ? [{ id: 9999, title: 'Titre Corrigé', nb_tracks: 10, record_type: 'album', artist: { name: 'Artiste 101' } }] : []
    let total
    if (limite === 20) { etat.recherches.push(q); const l = resultatsPour(q); total = l.length; data = l.slice(index, index + limite) }
    return r.fulfill({ status: 200, contentType: 'application/javascript', body: `${cb}(${JSON.stringify({ data, total: total ?? data.length })})` })
  })
  await ctx.route(/\/\/api\.deezer\.com\/(album|track)\/\d+(\?|$)/, async (r) => {
    const u = new URL(r.request().url()); const cb = u.searchParams.get('callback'); const [, genre, id] = /\/(album|track)\/(\d+)/.exec(u.pathname)
    if (etat.deezerCoupe) return r.abort()
    etat.lecturesFiches++; etat.enVol++; etat.maxEnVol = Math.max(etat.maxEnVol, etat.enVol)
    if (etat.delaiFiche) await pause(etat.delaiFiche)
    etat.enVol--
    let corps
    if (genre === 'track') corps = Number(id) === 777 ? { id: 777, album: { id: 6002 } } : { error: { type: 'DataException', message: 'no data', code: 800 } }
    else corps = ficheDe(Number(id)) ?? { error: { type: 'DataException', message: 'no data', code: 800 } }
    return r.fulfill({ status: 200, contentType: 'application/javascript', body: `${cb}(${JSON.stringify(corps)})` })
  })
  await ctx.route(/\/functions\/v1\/lien-court/, (r) => {
    etat.appelsLienCourt++
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors })
    if (!etat.lienCourtOk) return r.fulfill({ status: 404, headers: cors, contentType: 'application/json', body: '{"code":"NOT_FOUND"}' })
    return r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ genre: 'album', id: 6003 }) })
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
    if (nom === 'choisir_album_deezer') {
      etat.args.push(a)
      if (etat.reseauCoupe) { etat.args.pop(); return r.abort('connectionfailed') }
      const echec = (statut, message, code) => r.fulfill({ status: statut, contentType: 'application/json', body: JSON.stringify({ message, code: code ?? 'P0001' }) })
      if (etat.fonctionAbsente) return echec(404, 'Could not find the function public.choisir_album_deezer(p_album, p_artiste, p_code, p_deezer_album_id, p_id) in the schema cache', 'PGRST202')
      if (etat.codeRefuse) return echec(400, 'code invalide')
      if (etat.erreurServeur) return echec(etat.erreurServeur.statut, etat.erreurServeur.message, etat.erreurServeur.code)
      const x = etat.rows.find((y) => y.id === a.p_id)
      if (!x) return echec(400, 'album introuvable')
      if (a.p_deezer_album_id !== null && etat.rows.some((y) => y.id !== x.id && y.annee === x.annee && y.deezer_album_id === a.p_deezer_album_id)) return echec(409, 'duplicate key value violates unique constraint "albums_deezer_unique"', '23505')
      x.deezer_album_id = a.p_deezer_album_id
      if (a.p_artiste && a.p_artiste.trim()) x.artiste = a.p_artiste.trim()
      if (a.p_album && a.p_album.trim()) x.album = a.p_album.trim()
      etat.ecritures.push(`choisir ${a.p_id} -> ${a.p_deezer_album_id}`)
      return ok(null)
    }
    if (nom === 'supprimer_album') { etat.rows = etat.rows.filter((y) => y.id !== a.p_id); etat.ecritures.push(`supprimer ${a.p_id}`); return ok(null) }
    etat.interdits.push(url); return r.abort()
  })
  await ctx.route(/\/rest\/v1\/(albums|annees|classement_all_time)\?/, (r) => {
    const u = new URL(r.request().url()); const table = u.pathname.split('/').pop(); const q = u.searchParams
    let rows
    if (table === 'annees') rows = [2006, 2025, 2026].map((an) => ({ annee: an, meilleur_score: MEILLEUR }))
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
      const el = e.target instanceof Element ? e.target.closest('a[data-testid=lien-nom], a[data-testid=chercher-appli]') : null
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

// ---- Partie 2 : choisir la pochette à la main (base et Deezer simulés, aucune écriture réelle) ----
const txt = (p, sel) => p.locator(sel).first().textContent().then((x) => (x ?? '').trim()).catch(() => null)
const presents = (p, sel) => p.locator(sel).count()
const res_ = (id) => `[data-testid=resultat-choix][data-id="${id}"]`
const ouvrirChoix = async (s) => { await s.p.click('[data-testid=choisir-pochette]'); await s.p.waitForSelector('[data-testid=choix-pochette]'); await s.p.waitForSelector('[data-testid=resultat-choix], [data-testid=aucun-resultat], [data-testid=erreur-deezer]'); await pause(200) }
const fermee = (p) => p.waitForSelector('[data-testid=choix-pochette]', { state: 'detached' })
const fichesLues = (p) => p.waitForFunction(() => document.querySelectorAll('[data-testid=infos-resultat]').length > 0 && ![...document.querySelectorAll('[data-testid=infos-resultat]')].some((e) => e.textContent.includes('…')))
const etatCarte = async (p) => ({ ...(await carte(p)), rangTxt: await txt(p, '[data-testid=rang-pochette]'), infosTxt: await txt(p, '[data-testid=infos-pochette]') })
const sansDebordement = (p) => p.evaluate(() => { const c = document.querySelector('[data-testid=choix-pochette]'); return { doc: document.documentElement.scrollWidth <= document.documentElement.clientWidth, fen: c ? c.scrollWidth <= c.clientWidth : true } })
const petites = (p) => p.evaluate(() => [...document.querySelectorAll('[data-testid=choix-pochette] button, [data-testid=choix-pochette] input:not([type=checkbox]), [data-testid=choix-pochette] textarea, [data-testid=choix-pochette] a')].filter((e) => e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().height < 43.5).map((e) => (e.textContent || e.dataset.testid || e.tagName).trim().slice(0, 24)))
const pochetteAlbum = (c, id) => !!c.image && c.image.includes(`/album/${id}/image`)
const argsDe = (s) => s.etat.args[s.etat.args.length - 1]
const idem = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const vers = async (s, id) => { for (let k = 0; k < 15; k++) { const c = await carte(s.p); if (c.id === id) return; await s.p.click('[data-testid=suivant]'); await pause(450) } await attendreId(s.p, id) }
async function cas(T, f) { const SEUL = process.env.CAS ? process.env.CAS.split(',') : null; if (SEUL && !SEUL.includes(T.split(' ').pop())) return; try { await f() } catch (e) { noter(`${T} : erreur du banc`, 'aucune', String(e.message).split('\n')[0], false) } }
const fin = async (s, T) => { noter(`${T} : aucun appel interdit`, 'aucun', s.etat.interdits.length ? s.etat.interdits.join(' ; ') : 'aucun', s.etat.interdits.length === 0); await s.ctx.close() }

if (PARTIES.includes('choix')) {
  for (const t of TAILLES) {
    const L = `${t.largeur} px`
    const neuf = async (o) => { const s = await session(t); await ouvrir(s, { ecran: 'annee', admin: true, mode: 'pochettes', ...o }); await pause(800); return s }
    const cliquerResultat = async (s, id) => { await s.p.click(res_(id)); await s.p.waitForSelector('[data-testid=confirmation-pochette]') }
    const valider = async (s) => { await s.p.click('[data-testid=valider-choix]') }

    await cas(`${L} A`, async () => {
      const T = `${L} pochette absente puis choisie`
      const s = await neuf({})
      const avant = await etatCarte(s.p)
      const b = await s.p.locator('[data-testid=choisir-pochette]').evaluate((e) => ({ m: e.dataset.manquante, h: e.getBoundingClientRect().height }))
      noter(`${T} : bouton très visible`, 'pochette neutre, data-manquante oui, ≥ 44 px', `${avant.image === null ? 'neutre' : 'image'} ; ${b.m} ; ${Math.round(b.h)} px`, avant.image === null && b.m === 'oui' && b.h >= 43.5)
      await ouvrirChoix(s)
      const c1 = await etatCarte(s.p)
      noter(`${T} : ni balayage ni fenêtre Modifier`, 'même album ; une seule fenêtre (Choisir la pochette)', `id ${c1.id} ; fenêtres ${await dialog(s.p)} ; Modifier ouvert ${await presents(s.p, '[aria-label="Modifier la ligne"]')}`, c1.id === avant.id && (await dialog(s.p)) === 1 && (await presents(s.p, '[aria-label="Modifier la ligne"]')) === 0)
      const champ = await s.p.inputValue('[data-testid=recherche-choix]')
      noter(`${T} : recherche préremplie`, '« Artiste 101 Titre 101 »', `« ${champ} »`, champ === 'Artiste 101 Titre 101')
      await fichesLues(s.p)
      const nb = await presents(s.p, '[data-testid=resultat-choix]')
      const i6002 = await txt(s.p, `${res_(6002)} [data-testid=infos-resultat]`)
      noter(`${T} : résultats avec année, morceaux, type`, '4 résultats ; compilation 2026 · 19 morceaux · Compilation (jamais filtrée)', `${nb} ; ${i6002}`, nb === 4 && i6002 === '2026 · 19 morceaux · Compilation')
      const box = await s.p.locator('[data-testid=choix-pochette]').boundingBox()
      noter(`${T} : plein écran sur téléphone`, t.largeur < 640 ? `${t.largeur} × ${t.hauteur}` : 'fenêtre', `${Math.round(box.width)} × ${Math.round(box.height)}`, t.largeur < 640 ? Math.round(box.width) === t.largeur && Math.round(box.height) === t.hauteur : true)
      const dep = await sansDebordement(s.p); const pet = await petites(s.p)
      noter(`${T} : liste sans défilement horizontal, cibles ≥ 44 px`, 'aucun ; aucune petite', `${dep.doc && dep.fen ? 'aucun' : 'DÉBORDE'} ; ${pet.length ? pet.join(',') : 'aucune'}`, dep.doc && dep.fen && pet.length === 0)
      await s.p.screenshot({ path: `${SORTIE}/bo12_choix_liste_${t.largeur}.png` })
      await cliquerResultat(s, 6003)
      const img = await s.p.locator('[data-testid=pochette-confirmation]').boundingBox()
      const coche = await s.p.isChecked('[data-testid=corriger-nom]')
      noter(`${T} : confirmation`, 'grande pochette (≥ 240 px), case décochée (le titre existe)', `${Math.round(img.width)} px ; case ${coche ? 'cochée' : 'décochée'}`, img.width >= 240 && !coche)
      const dep2 = await sansDebordement(s.p); const pet2 = await petites(s.p)
      noter(`${T} : confirmation sans débordement, cibles ≥ 44 px`, 'aucun ; aucune petite', `${dep2.doc && dep2.fen ? 'aucun' : 'DÉBORDE'} ; ${pet2.length ? pet2.join(',') : 'aucune'}`, dep2.doc && dep2.fen && pet2.length === 0)
      await s.p.screenshot({ path: `${SORTIE}/bo12_choix_confirmation_${t.largeur}.png` })
      await valider(s); await fermee(s.p)
      await s.p.waitForFunction((n) => document.querySelector('[data-testid=pochette-image]')?.getAttribute('src')?.includes(`/album/${n}/image`), 6003, { timeout: 3000 })
      const apres = await etatCarte(s.p)
      noter(`${T} : effet immédiat, même album`, 'pochette 6003, lien Deezer 6003, mêmes id, numéro et infos', `${apres.image} ; ${apres.hrefNom} ; id ${apres.id} ${apres.rangTxt} / ${apres.infosTxt}`, pochetteAlbum(apres, 6003) && apres.hrefNom === lienAlbum(t, { deezer_album_id: 6003 }) && apres.id === avant.id && apres.rangTxt === avant.rangTxt && apres.infosTxt === avant.infosTxt)
      noter(`${T} : contenu envoyé à la base`, '{code, id 101, album 6003, noms null}', JSON.stringify(argsDe(s)), idem(argsDe(s), { p_code: CODE_ESSAI, p_id: 101, p_deezer_album_id: 6003, p_artiste: null, p_album: null }) && s.etat.ecritures.length === 1)
      const m = await s.p.evaluate(() => localStorage.getItem('bestof.choix-pochette'))
      noter(`${T} : fenêtre oubliée après la fin`, 'rien gardé', String(m), m === null)
      await fin(s, T)
    })

    await cas(`${L} B`, async () => {
      const T = `${L} mauvaise pochette remplacée`
      const s = await neuf({})
      await vers(s, 102); await pause(700)
      const avant = await etatCarte(s.p)
      const b = await s.p.locator('[data-testid=choisir-pochette]').evaluate((e) => ({ m: e.dataset.manquante, h: e.getBoundingClientRect().height }))
      noter(`${T} : bouton discret mais touchable`, 'pochette présente, data-manquante non, ≥ 44 px', `${avant.image ? 'image' : 'neutre'} ; ${b.m} ; ${Math.round(b.h)} px`, !!avant.image && b.m === 'non' && b.h >= 43.5)
      await ouvrirChoix(s); await cliquerResultat(s, 6001); await valider(s); await fermee(s.p)
      await s.p.waitForFunction(() => document.querySelector('[data-testid=pochette-image]')?.getAttribute('src')?.includes('/album/6001/'), null, { timeout: 3000 })
      const apres = await etatCarte(s.p)
      noter(`${T} : remplacée`, 'pochette et lien Deezer 6001 ; nom, id, numéro, infos inchangés', `${apres.image} ; ${apres.hrefNom} ; ${apres.titre} ; id ${apres.id}`, pochetteAlbum(apres, 6001) && apres.hrefNom === lienAlbum(t, { deezer_album_id: 6001 }) && apres.titre === avant.titre && apres.id === 102 && apres.rangTxt === avant.rangTxt && apres.infosTxt === avant.infosTxt)
      noter(`${T} : contenu envoyé`, 'id 102, album 6001, noms null', JSON.stringify(argsDe(s)), idem(argsDe(s), { p_code: CODE_ESSAI, p_id: 102, p_deezer_album_id: 6001, p_artiste: null, p_album: null }))
      await fin(s, T)
    })

    await cas(`${L} C`, async () => {
      const T = `${L} 2006 sans titre : le titre se remplit`
      const s = await neuf({})
      await s.p.selectOption('#annee', '2006'); await attendreId(s.p, 301); await pause(500)
      const avant = await etatCarte(s.p)
      await ouvrirChoix(s)
      const champ = await s.p.inputValue('[data-testid=recherche-choix]')
      await fichesLues(s.p)
      const ordre = await s.p.$$eval('[data-testid=resultat-choix]', (l) => l.map((e) => `${e.dataset.id}:${e.dataset.prioritaire}`))
      noter(`${T} : recherche et ordre 2006`, '« Beirut » ; sortis en 2006 ou 2005 d\'abord (8002, 8001), marqués', `« ${champ} » ; ${ordre.join(' ')}`, champ === 'Beirut' && idem(ordre, ['8002:oui', '8001:oui', '8010:non', '8003:non']))
      const marque = await txt(s.p, `${res_(8001)} [data-testid=marque-annee]`)
      noter(`${T} : repère visible`, '« Sorti en 2006 — à voir d\'abord »', String(marque), marque === "Sorti en 2006 — à voir d'abord")
      await s.p.screenshot({ path: `${SORTIE}/bo12_choix_2006_${t.largeur}.png` })
      await cliquerResultat(s, 8001)
      const coche = await s.p.isChecked('[data-testid=corriger-nom]')
      const nomA = await txt(s.p, '[data-testid=nom-actuel]'); const nomD = await txt(s.p, '[data-testid=nom-deezer]')
      noter(`${T} : case « Corriger aussi le nom »`, 'cochée d\'emblée ; actuel et Deezer affichés', `${coche ? 'cochée' : 'décochée'} ; ${nomA} ; ${nomD}`, coche && /titre manquant/.test(nomA) && /Gulag Orkestar/.test(nomD))
      await valider(s); await fermee(s.p)
      await s.p.waitForFunction(() => document.querySelector('[data-testid=album-pochette]')?.textContent === 'Gulag Orkestar', null, { timeout: 3000 })
      const apres = await etatCarte(s.p)
      noter(`${T} : titre rempli, même album`, 'titre Gulag Orkestar, pochette 8001, id 301 inchangé', `${apres.titre} ; ${apres.image} ; id ${apres.id}`, apres.titre === 'Gulag Orkestar' && pochetteAlbum(apres, 8001) && apres.id === avant.id && apres.rangTxt === avant.rangTxt)
      noter(`${T} : contenu envoyé`, 'noms de Deezer', JSON.stringify(argsDe(s)), idem(argsDe(s), { p_code: CODE_ESSAI, p_id: 301, p_deezer_album_id: 8001, p_artiste: 'Beirut', p_album: 'Gulag Orkestar' }))
      await fin(s, T)
    })

    await cas(`${L} D`, async () => {
      const T = `${L} nom gardé quand la case est décochée`
      const s = await neuf({})
      await s.p.selectOption('#annee', '2006'); await attendreId(s.p, 301); await pause(500)
      await ouvrirChoix(s); await fichesLues(s.p); await cliquerResultat(s, 8001)
      await s.p.uncheck('[data-testid=corriger-nom]'); await valider(s); await fermee(s.p)
      await pause(400)
      const apres = await etatCarte(s.p)
      noter(`${T} : noms non envoyés, titre toujours manquant`, 'noms null ; pas de titre affiché ; pochette 8001', `${JSON.stringify(argsDe(s))} ; titre ${apres.titre}`, idem(argsDe(s), { p_code: CODE_ESSAI, p_id: 301, p_deezer_album_id: 8001, p_artiste: null, p_album: null }) && apres.titre === null && pochetteAlbum(apres, 8001))
      await fin(s, T)
    })

    await cas(`${L} E`, async () => {
      const T = `${L} doublon dans l'année`
      const s = await neuf({})
      await ouvrirChoix(s); await cliquerResultat(s, 5102)
      const m1 = await txt(s.p, '[data-testid=message-doublon]')
      await valider(s); await pause(300)
      const m2 = await txt(s.p, '[data-testid=message-choix]') ?? m1
      noter(`${T} : message nommant la ligne, rien écrit`, 'ligne « Artiste 102 — Titre 102 » nommée ; aucune écriture', `${m1} ; écritures ${s.etat.ecritures.length}, appels ${s.etat.args.length}`, /Artiste 102 — Titre 102/.test(m1 ?? '') && /Artiste 102 — Titre 102/.test(m2 ?? '') && s.etat.args.length === 0)
      await s.p.click('[data-testid=annuler-choix]'); await s.p.waitForSelector('[data-testid=resultat-choix]')
      noter(`${T} : Annuler revient à la liste`, 'liste des résultats', `${await presents(s.p, '[data-testid=resultat-choix]')} résultats`, (await presents(s.p, '[data-testid=resultat-choix]')) === 4)
      await fin(s, T)
    })

    await cas(`${L} E2`, async () => {
      const T = `${L} doublon refusé par le serveur`
      const s = await neuf({})
      s.etat.erreurServeur = { statut: 409, message: 'duplicate key value violates unique constraint "albums_deezer_unique"', code: '23505' }
      await ouvrirChoix(s); await cliquerResultat(s, 6003); await valider(s); await pause(500)
      const m = await txt(s.p, '[data-testid=message-choix]'); const c = await etatCarte(s.p)
      noter(`${T} : message clair, écran inchangé`, 'message « déjà dans cette année » ; carte neutre', `${m} ; image ${c.image}`, /existe déjà dans cette année/.test(m ?? '') && c.image === null && s.etat.ecritures.length === 0)
      await fin(s, T)
    })

    await cas(`${L} F`, async () => {
      const T = `${L} retirer le choix`
      const s = await neuf({})
      await ouvrirChoix(s)
      noter(`${T} : pas de bouton quand rien n'est choisi`, '0', String(await presents(s.p, '[data-testid=retirer-choix]')), (await presents(s.p, '[data-testid=retirer-choix]')) === 0)
      await s.p.click('[data-testid=fermer-choix]'); await fermee(s.p)
      await vers(s, 102); await pause(700); const avant = await etatCarte(s.p)
      await ouvrirChoix(s)
      noter(`${T} : bouton « Retirer ce choix »`, 'présent (un identifiant est retenu)', String(await presents(s.p, '[data-testid=retirer-choix]')), (await presents(s.p, '[data-testid=retirer-choix]')) === 1)
      await s.p.click('[data-testid=retirer-choix]'); await fermee(s.p); await pause(700)
      const apres = await etatCarte(s.p)
      noter(`${T} : retour à la recherche automatique`, 'identifiant null, noms null ; lien de recherche ; même album', `${JSON.stringify(argsDe(s))} ; ${apres.hrefNom} ; id ${apres.id}`, idem(argsDe(s), { p_code: CODE_ESSAI, p_id: 102, p_deezer_album_id: null, p_artiste: null, p_album: null }) && apres.hrefNom === lienAlbum(t, { artiste: 'Artiste 102', album: 'Titre 102', deezer_album_id: null }) && apres.id === 102 && apres.rangTxt === avant.rangTxt)
      await fin(s, T)
    })

    await cas(`${L} G`, async () => {
      const T = `${L} code refusé`
      const s = await neuf({})
      const avant = await etatCarte(s.p)
      s.etat.codeRefuse = true
      await ouvrirChoix(s); await cliquerResultat(s, 6003); await valider(s); await pause(500)
      const m = await txt(s.p, '[data-testid=message-choix]')
      await s.p.click('[data-testid=annuler-choix]'); await s.p.click('[data-testid=fermer-choix]'); await fermee(s.p)
      const apres = await etatCarte(s.p)
      noter(`${T} : message, rien changé à l'écran`, '« Code incorrect. » ; même pochette, même lien', `${m} ; ${apres.image} ; ${apres.hrefNom}`, m === 'Code incorrect.' && apres.image === avant.image && apres.hrefNom === avant.hrefNom && s.etat.ecritures.length === 0)
      await fin(s, T)
    })

    await cas(`${L} H`, async () => {
      const T = `${L} Deezer coupé`
      const s = await neuf({})
      const avant = await etatCarte(s.p)
      s.etat.deezerCoupe = true
      await ouvrirChoix(s)
      const m = await txt(s.p, '[data-testid=erreur-deezer]')
      noter(`${T} : message, fenêtre utilisable`, '« Deezer ne répond pas… » ; champ de recherche et Coller le lien disponibles', `${m}`, /Deezer ne répond pas/.test(m ?? '') && (await presents(s.p, '[data-testid=coller-lien]')) === 1)
      s.etat.deezerCoupe = false
      await s.p.fill('[data-testid=recherche-choix]', 'Titre 101'); await s.p.waitForSelector('[data-testid=resultat-choix]', { timeout: 5000 })
      noter(`${T} : reprise quand Deezer revient`, 'résultats affichés après nouvelle recherche', `${await presents(s.p, '[data-testid=resultat-choix]')} résultats`, (await presents(s.p, '[data-testid=resultat-choix]')) === 4)
      await s.p.click('[data-testid=fermer-choix]'); await fermee(s.p)
      const apres = await etatCarte(s.p)
      noter(`${T} : carte intacte`, 'même pochette et même lien', `${apres.image} ; ${apres.hrefNom}`, apres.image === avant.image && apres.hrefNom === avant.hrefNom)
      await fin(s, T)
    })

    await cas(`${L} H2`, async () => {
      const T = `${L} connexion coupée à l'écriture`
      const s = await neuf({})
      const avant = await etatCarte(s.p)
      await ouvrirChoix(s); await cliquerResultat(s, 6003)
      s.etat.reseauCoupe = true; await valider(s); await pause(900)
      const m = await txt(s.p, '[data-testid=message-choix]')
      s.etat.reseauCoupe = false
      await s.p.click('[data-testid=annuler-choix]'); await s.p.click('[data-testid=fermer-choix]'); await fermee(s.p)
      const apres = await etatCarte(s.p)
      noter(`${T} : message, rien changé`, '« Connexion impossible… » ; même pochette', `${m} ; ${apres.image}`, /Connexion impossible/.test(m ?? '') && apres.image === avant.image && s.etat.ecritures.length === 0)
      await fin(s, T)
    })

    await cas(`${L} T`, async () => {
      const T = `${L} fonction pas encore installée dans la base`
      const s = await neuf({})
      const avant = await etatCarte(s.p)
      s.etat.fonctionAbsente = true
      await ouvrirChoix(s); await cliquerResultat(s, 6003); await valider(s); await pause(500)
      const m = await txt(s.p, '[data-testid=message-choix]')
      await s.p.click('[data-testid=annuler-choix]'); await s.p.click('[data-testid=fermer-choix]'); await fermee(s.p)
      const apres = await etatCarte(s.p)
      noter(`${T} : message clair, rien cassé`, '« pas encore installé… Rien n\'a été changé. » ; carte intacte', `${m} ; ${apres.image}`, /pas encore installé/.test(m ?? '') && apres.image === avant.image && apres.id === avant.id)
      await fin(s, T)
    })

    await cas(`${L} I`, async () => {
      const T = `${L} hors admin`
      for (const ecran of ['annee', 'alltime']) {
        const s = await session(t)
        await ouvrir(s, { ecran, admin: false, mode: 'pochettes' }); await pause(600)
        const n = await presents(s.p, '[data-testid=choisir-pochette]') + (await presents(s.p, '[data-testid=modifier]'))
        noter(`${T} ${ecran === 'annee' ? 'Année' : 'All time'} : aucun bouton d'édition`, '0 (ni « Choisir la pochette » ni « Modifier »)', String(n), n === 0)
        await fin(s, `${T} ${ecran}`)
      }
    })

    await cas(`${L} J`, async () => {
      const T = `${L} balayage parti du bouton`
      const s = await neuf({})
      const avant = await etatCarte(s.p)
      if (t.largeur < 640) await balayerDepuis(s, '[data-testid=choisir-pochette]')
      else { const r = await s.p.locator('[data-testid=choisir-pochette]').boundingBox(); const y = r.y + r.height / 2, x0 = r.x + r.width / 2 + 40; await s.p.mouse.move(x0, y); await s.p.mouse.down(); for (let i = 1; i <= 8; i++) { await s.p.mouse.move(x0 - i * 25, y); await pause(20) } await s.p.mouse.up(); await pause(500) }
      const apres = await etatCarte(s.p)
      noter(`${T} : ni changement d'album ni fenêtre`, 'même album ; aucune fenêtre', `id ${apres.id} ; fenêtres ${await dialog(s.p)}`, apres.id === avant.id && (await dialog(s.p)) === 0)
      await fin(s, T)
    })

    await cas(`${L} K`, async () => {
      const T = `${L} depuis la fenêtre « Modifier la ligne »`
      const s = await neuf({})
      const avant = await etatCarte(s.p)
      await s.p.click('[data-testid=modifier]'); await s.p.waitForSelector('[aria-label="Modifier la ligne"]')
      await s.p.click('[data-testid=choisir-pochette-edition]'); await s.p.waitForSelector('[data-testid=choix-pochette]'); await s.p.waitForSelector('[data-testid=resultat-choix]')
      await cliquerResultat(s, 6003); await valider(s); await fermee(s.p)
      await s.p.waitForFunction(() => document.querySelectorAll('[role=dialog]').length === 0, null, { timeout: 4000 })
      await s.p.waitForFunction(() => document.querySelector('[data-testid=pochette-image]')?.getAttribute('src')?.includes('/album/6003/'), null, { timeout: 4000 })
      const apres = await etatCarte(s.p)
      noter(`${T} : choix écrit, fenêtre fermée, carte à jour`, 'pochette 6003, même album, aucune fenêtre', `${apres.image} ; id ${apres.id} ; fenêtres ${await dialog(s.p)}`, pochetteAlbum(apres, 6003) && apres.id === avant.id && (await dialog(s.p)) === 0 && idem(argsDe(s), { p_code: CODE_ESSAI, p_id: 101, p_deezer_album_id: 6003, p_artiste: null, p_album: null }))
      await fin(s, T)
    })

    await cas(`${L} L`, async () => {
      const T = `${L} écran All time`
      const s = await neuf({ ecran: 'alltime' })
      const avant = await etatCarte(s.p)
      await ouvrirChoix(s)
      noter(`${T} : ouverture sans balayage`, 'même album ; une fenêtre', `id ${(await etatCarte(s.p)).id} ; fenêtres ${await dialog(s.p)}`, (await etatCarte(s.p)).id === avant.id && (await dialog(s.p)) === 1)
      await cliquerResultat(s, 6003); await valider(s); await fermee(s.p)
      await s.p.waitForFunction(() => document.querySelector('[data-testid=pochette-image]')?.getAttribute('src')?.includes('/album/6003/'), null, { timeout: 4000 })
      await pause(900)
      const apres = await etatCarte(s.p)
      noter(`${T} : choix immédiat et gardé après relecture`, 'pochette 6003, lien 6003, même album, même numéro', `${apres.image} ; ${apres.hrefNom} ; id ${apres.id} ${apres.rangTxt}`, pochetteAlbum(apres, 6003) && apres.hrefNom === lienAlbum(t, { deezer_album_id: 6003 }) && apres.id === avant.id && apres.rangTxt === avant.rangTxt && s.etat.ecritures.length === 1)
      await fin(s, T)
    })

    await cas(`${L} M`, async () => {
      const T = `${L} aller-retour dans l'appli Deezer, page rechargée`
      const s = await neuf({})
      await ouvrirChoix(s)
      await toucher(s, '[data-testid=chercher-appli]')
      const o = await ouverts(s.p)
      noter(`${T} : « Chercher dans l'appli Deezer »`, `lien de recherche de l'appareil (${t.nom})`, o.map((x) => x.href).join(' ; '), o.length === 1 && o[0].href === forme(t.nom, `search/${encodeURIComponent('Artiste 101 Titre 101')}`))
      const m = await s.p.evaluate(() => localStorage.getItem('bestof.choix-pochette'))
      noter(`${T} : album retenu sur l'appareil`, '{"id":101,"origine":"carte"}', String(m), m === '{"id":101,"origine":"carte"}')
      await s.p.reload()
      const rouverte = await s.p.waitForSelector('[data-testid=choix-pochette]', { timeout: 15000 }).then(() => true, () => false)
      if (!rouverte) {
        const d = await s.p.evaluate(() => ({ memo: localStorage.getItem('bestof.choix-pochette'), code: localStorage.getItem('bo_code_admin') ? 'présent' : 'absent', annee: document.querySelector('#annee')?.value ?? null, modifier: !!document.querySelector('[data-testid=modifier]'), quitter: /Quitter l.admin/.test(document.body.innerText), reprise: localStorage.getItem('bestof.mode-annee'), texte: document.body.innerText.replace(/\s+/g, ' ').slice(0, 160) }))
        noter(`${T} : fenêtre rouverte après rechargement`, 'présente', JSON.stringify(d), false)
        await fin(s, T); return
      }
      const nom = await txt(s.p, '[data-testid=nom-ligne]')
      noter(`${T} : fenêtre rouverte sur le même album`, '« Artiste 101 — Titre 101 »', String(nom), nom === 'Artiste 101 — Titre 101')
      await s.p.evaluate(() => { window.__presse = 'Regarde cet album : https://www.deezer.com/fr/album/6003?utm_source=deezer&utm_content=album-6003 bonne écoute' })
      await s.p.click('[data-testid=coller-lien]'); await s.p.waitForSelector('[data-testid=confirmation-pochette]')
      const nd = await txt(s.p, '[data-testid=nom-deezer]')
      noter(`${T} : lien collé après le retour`, 'album reconnu tout de suite', String(nd), /Titre 101/.test(nd ?? ''))
      await valider(s); await fermee(s.p)
      noter(`${T} : choix écrit`, 'id 101, album 6003', JSON.stringify(argsDe(s)), idem(argsDe(s), { p_code: CODE_ESSAI, p_id: 101, p_deezer_album_id: 6003, p_artiste: null, p_album: null }))
      await fin(s, T)
    })

    await cas(`${L} N`, async () => {
      const T = `${L} liens collés`
      const s = await neuf({})
      await ouvrirChoix(s)
      const essai = async (texte) => {
        await s.p.evaluate((x) => { window.__presse = x }, texte)
        await s.p.click('[data-testid=coller-lien]')
        await s.p.waitForSelector('[data-testid=confirmation-pochette], [data-testid=message-choix]', { timeout: 6000 })
        const conf = await presents(s.p, '[data-testid=confirmation-pochette]')
        const r = { conf: conf === 1, nom: conf ? await txt(s.p, '[data-testid=nom-deezer]') : null, msg: conf ? null : await txt(s.p, '[data-testid=message-choix]') }
        if (conf) { await s.p.click('[data-testid=annuler-choix]'); await s.p.waitForSelector('[data-testid=coller-lien]') }
        return r
      }
      let r = await essai('https://www.deezer.com/fr/album/6003?utm_source=deezer&utm_content=album-6003')
      noter(`${T} : adresse longue avec langue et paramètres`, 'album 6003 reconnu', JSON.stringify(r), r.conf && /Titre 101( \(identique\))?$/.test(r.nom))
      r = await essai('Regarde : https://www.deezer.com/album/6001 bonne écoute !')
      noter(`${T} : texte de partage`, 'album 6001 reconnu', JSON.stringify(r), r.conf && /Autre titre 6001/.test(r.nom))
      r = await essai('https://www.deezer.com/track/777')
      noter(`${T} : lien de piste`, 'album de la piste (6002)', JSON.stringify(r), r.conf && /édition deluxe/.test(r.nom))
      r = await essai('https://www.deezer.com/album/99999999')
      noter(`${T} : album inconnu de Deezer`, 'message « ne connaît pas »', JSON.stringify(r), !r.conf && /ne connaît pas/.test(r.msg ?? ''))
      s.etat.lienCourtOk = false
      r = await essai('https://link.deezer.com/s/32abcDEF12')
      noter(`${T} : lien court, fonction non déployée`, 'message lien court ; fonction appelée sans casser', `${JSON.stringify(r)} ; appels ${s.etat.appelsLienCourt}`, !r.conf && /lien court/.test(r.msg ?? '') && s.etat.appelsLienCourt >= 1)
      s.etat.lienCourtOk = true
      r = await essai('https://deezer.page.link/abcDEF')
      noter(`${T} : lien court, fonction déployée (simulée)`, 'album 6003 reconnu', JSON.stringify(r), r.conf && /Titre 101( \(identique\))?$/.test(r.nom))
      r = await essai('bonjour, pas de lien ici')
      noter(`${T} : texte qui n'est pas un lien`, 'message « pas de lien d\'album »', JSON.stringify(r), !r.conf && /lien d'album Deezer/.test(r.msg ?? ''))
      await s.p.evaluate(() => { window.__presse = undefined })
      await s.p.click('[data-testid=coller-lien]'); await s.p.waitForSelector('[data-testid=champ-lien]')
      const mp = await txt(s.p, '[data-testid=message-choix]')
      noter(`${T} : presse-papiers refusé`, 'message + champ de collage manuel', String(mp), /presse-papiers/.test(mp ?? ''))
      await s.p.screenshot({ path: `${SORTIE}/bo12_choix_collage_${t.largeur}.png` })
      await s.p.fill('[data-testid=champ-lien]', 'https://www.deezer.com/en/album/6001?x=1')
      await s.p.waitForSelector('[data-testid=confirmation-pochette]')
      const nm = await txt(s.p, '[data-testid=nom-deezer]')
      noter(`${T} : collé à la main`, 'album 6001 reconnu', String(nm), /Autre titre 6001/.test(nm ?? ''))
      await fin(s, T)
    })

    await cas(`${L} O`, async () => {
      const T = `${L} recherche : 20 puis la suite, fiches quatre à la fois`
      const s = await neuf({})
      await ouvrirChoix(s); await fichesLues(s.p)
      s.etat.delaiFiche = 500; s.etat.maxEnVol = 0; s.etat.lecturesFiches = 0
      await s.p.fill('[data-testid=recherche-choix]', 'Many')
      await s.p.waitForFunction(() => document.querySelectorAll('[data-testid=resultat-choix]').length === 20, null, { timeout: 6000 })
      const avantFiches = await s.p.$$eval('[data-testid=infos-resultat]', (l) => l.filter((e) => e.textContent.includes('…')).length)
      noter(`${T} : résultats affichés avant les fiches`, 'lignes visibles, années encore « … »', `${await presents(s.p, '[data-testid=resultat-choix]')} lignes, ${avantFiches} sans année`, (await presents(s.p, '[data-testid=resultat-choix]')) === 20 && avantFiches > 0)
      await fichesLues(s.p)
      noter(`${T} : fiches lues au plus quatre à la fois`, 'maximum ≤ 4 (et > 1)', `maximum ${s.etat.maxEnVol} ; ${s.etat.lecturesFiches} lectures`, s.etat.maxEnVol <= 4 && s.etat.maxEnVol > 1)
      noter(`${T} : 20 au plus, puis « Afficher la suite »`, '20 lignes + bouton', `${await presents(s.p, '[data-testid=resultat-choix]')} + bouton ${await presents(s.p, '[data-testid=afficher-suite]')}`, (await presents(s.p, '[data-testid=resultat-choix]')) === 20 && (await presents(s.p, '[data-testid=afficher-suite]')) === 1)
      await s.p.locator('[data-testid=afficher-suite]').scrollIntoViewIfNeeded(); await s.p.click('[data-testid=afficher-suite]')
      await s.p.waitForFunction(() => document.querySelectorAll('[data-testid=resultat-choix]').length === 40)
      await s.p.locator('[data-testid=afficher-suite]').scrollIntoViewIfNeeded(); await s.p.click('[data-testid=afficher-suite]')
      await s.p.waitForFunction(() => document.querySelectorAll('[data-testid=resultat-choix]').length === 45)
      await pause(300)
      noter(`${T} : la suite`, '40 puis 45, plus de bouton', `${await presents(s.p, '[data-testid=resultat-choix]')} ; bouton ${await presents(s.p, '[data-testid=afficher-suite]')}`, (await presents(s.p, '[data-testid=afficher-suite]')) === 0)
      await fin(s, T)
    })

    await cas(`${L} P`, async () => {
      const T = `${L} artiste collectif et repli`
      const s = await neuf({})
      await vers(s, 105)
      await ouvrirChoix(s)
      const ph2 = await txt(s.p, '[data-testid=phrase-recherche]'); const champ2 = await s.p.inputValue('[data-testid=recherche-choix]')
      noter(`${T} : « artiste titre » vide, repli sur le titre seul`, 'phrase « Recherche affichée : « Titre 105 » (titre seul) » ; 2 résultats ; champ inchangé', `${ph2} ; ${await presents(s.p, '[data-testid=resultat-choix]')} ; « ${champ2} »`, ph2 === 'Recherche affichée : « Titre 105 » (titre seul)' && (await presents(s.p, '[data-testid=resultat-choix]')) === 2 && champ2 === 'Artiste 105 Titre 105')
      await s.p.click('[data-testid=fermer-choix]'); await fermee(s.p)
      await vers(s, 120)
      await ouvrirChoix(s)
      const champ = await s.p.inputValue('[data-testid=recherche-choix]'); const ph = await txt(s.p, '[data-testid=phrase-recherche]')
      const premier = await s.p.$$eval('[data-testid=resultat-choix]', (l) => l.map((e) => e.dataset.id))
      noter(`${T} : VA, titre seul d'abord`, 'champ « Help! A Day In The Life » ; phrase « (titre seul) » ; le bon album 6100 proposé', `« ${champ} » ; ${ph} ; ${premier.join(',')}`, champ === 'Help! A Day In The Life' && /\(titre seul\)/.test(ph ?? '') && premier[0] === '6100')
      await s.p.fill('[data-testid=recherche-choix]', 'Introuvable'); await s.p.waitForSelector('[data-testid=aucun-resultat]', { timeout: 5000 })
      const lien = await s.p.locator('[data-testid=chercher-appli]').getAttribute('href')
      noter(`${T} : texte modifié à la main`, 'aucun résultat annoncé ; le lien de l\'appli Deezer suit le texte', `${await txt(s.p, '[data-testid=phrase-recherche]')} ; ${lien}`, lien === forme(t.nom, `search/${encodeURIComponent('Introuvable')}`))
      await fin(s, T)
    })

    if (t.largeur < 640) await cas(`${L} Q`, async () => {
      const T = `${L} clavier simulé`
      const s = await neuf({})
      await ouvrirChoix(s)
      await s.p.fill('[data-testid=recherche-choix]', 'Many'); await s.p.waitForSelector(res_(7000), { timeout: 6000 })
      await s.p.focus('[data-testid=recherche-choix]')
      const h = 400
      await s.p.setViewportSize({ width: t.largeur, height: h }); await pause(400)
      const g = await s.p.evaluate(() => { const li = document.querySelector('[data-testid=resultat-choix]').getBoundingClientRect(); const ch = document.querySelector('[data-testid=recherche-choix]').getBoundingClientRect(); const fen = document.querySelector('[data-testid=choix-pochette]').getBoundingClientRect(); const zone = document.querySelector('[data-testid=liste-choix]'); return { li: li.toJSON(), ch: ch.toJSON(), fenH: fen.height, defile: zone.scrollHeight > zone.clientHeight, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth } })
      noter(`${T} : champ et premier résultat visibles`, `fenêtre ${h} px ; champ et résultat 1 dans l'écran ; liste défilable`, `fenêtre ${Math.round(g.fenH)} ; champ bas ${Math.round(g.ch.bottom)} ; résultat 1 ${Math.round(g.li.top)}–${Math.round(g.li.bottom)} ; défile ${g.defile}`, Math.round(g.fenH) === h && g.ch.top >= 0 && g.ch.bottom <= h && g.li.top >= g.ch.bottom - 1 && g.li.bottom <= h && g.defile && g.sw <= g.cw)
      await s.p.screenshot({ path: `${SORTIE}/bo12_choix_clavier_${t.largeur}.png` })
      await s.p.locator('[data-testid=afficher-suite]').scrollIntoViewIfNeeded()
      const vu = await s.p.evaluate((hh) => document.querySelector('[data-testid=afficher-suite]').getBoundingClientRect().bottom <= hh, h)
      noter(`${T} : fin de liste atteignable`, 'bouton « Afficher la suite » visible après défilement', String(vu), vu)
      await fin(s, T)
    })
  }
}

await b.close()
console.log(res.join('\n'))
process.exit(ko ? 1 : 0)
