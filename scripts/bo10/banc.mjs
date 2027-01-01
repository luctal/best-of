// Banc navigateur BO10 : bouton Deezer par appareil (adresse demandée interceptée), correction d'un titre depuis la carte (pochette + lien à jour,
// carte sur le même album, réponse en retard ignorée). 390 et 1100 px. AUCUNE écriture en base : rpc simulés (verifier_code, modifier_album, recalculer_annee),
// listes d'albums remplacées par des lignes d'essai, Deezer simulé. Variables : PW_DIR (dossier contenant node_modules/playwright-core), CHROME_BIN, SORTIE.
// Serveur : vite preview sur le port 5199.
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
const { chromium } = createRequire(process.env.PW_DIR + '/')('playwright-core')
const SORTIE = process.env.SORTIE
mkdirSync(SORTIE, { recursive: true })
const URL_APP = 'http://localhost:5199/best-of/'
const res = []
let ko = 0
const noter = (test, attendu, mesure, ok) => { if (!ok) ko++; res.push(`| ${test} | ${attendu} | ${mesure} | ${ok ? 'OK' : 'KO'} |`); console.error(ok ? 'ok ' : 'KO ', test, '|', mesure) }
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')

const UA = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  ipad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15', // iPad qui se présente comme un Mac
  android: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36',
  ordinateur: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
}
const APPAREILS = [
  { nom: 'iphone', largeur: 390, ua: UA.iphone, touch: true },
  { nom: 'ipad', largeur: 1100, ua: UA.ipad, touch: true, platform: 'MacIntel' },
  { nom: 'android', largeur: 390, ua: UA.android, touch: true },
  { nom: 'ordinateur', largeur: 1100, ua: UA.ordinateur, touch: false },
]
const WEB = (chemin) => `https://www.deezer.com/${chemin}`
const attenduPour = (nom, chemin) => nom === 'iphone' || nom === 'ipad' ? `deezer://www.deezer.com/${chemin}`
  : nom === 'android' ? `intent://www.deezer.com/${chemin}#Intent;scheme=deezer;package=deezer.android.app;S.browser_fallback_url=${encodeURIComponent(WEB(chemin))};end`
  : WEB(chemin)

const L = (id, annee, artiste, album, note, deezer) => ({ id, annee, artiste, album, note, coeurs: 5, morceaux: 10, score: 1, deezer_album_id: deezer, rang_historique: null, date_ecoute: `${annee}-03-01`, format_source: 'appli', donnees_brutes: {}, a_verifier: false })
const base = () => ({ 2026: [
  L(9101, 2026, 'Beck', 'Sea Change', 19, 1111),
  L(9102, 2026, 'Simon & Garfunkel', 'Bridge/Over "Troubled" Water', 18, null),
  L(9103, 2026, 'The Sophs', 'gold star', 17, null), // titre faux : corrigé en « goldstar » pendant le banc
  L(9104, 2026, 'Autre', 'Dernier', 16, 5000),
] })
const TROUVES = { 'Simon & Garfunkel|Bridge/Over "Troubled" Water': 2222, 'The Sophs|goldstar': 4071 }
const ENCORE_ANCIEN = 7777 // réponse en retard de l'ancien nom : ne doit jamais s'afficher

const b = await chromium.launch({ executablePath: process.env.CHROME_BIN })
async function session(app, { retardAncien = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: app.largeur, height: 800 }, hasTouch: app.touch, userAgent: app.ua })
  const p = await ctx.newPage()
  p.setDefaultTimeout(15000)
  const etat = { interdits: [], recherches: [], ecritures: [], annees: base(), liberer: null }
  const retenue = new Promise((ok) => { etat.liberer = ok })
  await p.addInitScript((a) => {
    try { localStorage.removeItem('bestof.pochettes.v1') } catch { /* rien */ }
    if (a.touch) Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 })
    if (a.platform) Object.defineProperty(Navigator.prototype, 'platform', { get: () => a.platform })
    window.__ouverts = []
  }, { touch: app.touch, platform: app.platform ?? null })
  await ctx.route(/\/\/api\.deezer\.com\/search\/album/, async (r) => {
    const u = new URL(r.request().url()); const cb = u.searchParams.get('callback'); const q = u.searchParams.get('q') ?? ''
    etat.recherches.push(q)
    const ancien = /gold star/.test(q)
    if (ancien && retardAncien) await retenue
    let data = Object.entries(TROUVES).filter(([k]) => { const [ar, al] = k.split('|'); return q.includes(al.replace(/"/g, ' ')) && q.includes(ar) })
      .map(([k, id]) => { const [ar, al] = k.split('|'); return { id, title: al, nb_tracks: 10, record_type: 'album', artist: { name: ar } } })
    if (ancien && retardAncien) data = [{ id: ENCORE_ANCIEN, title: 'gold star', nb_tracks: 10, record_type: 'album', artist: { name: 'The Sophs' } }]
    return r.fulfill({ status: 200, contentType: 'application/javascript', body: `${cb}(${JSON.stringify({ data })})` })
  })
  await ctx.route(/\/\/api\.deezer\.com\/album\/\d+\/image/, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PNG }))
  await ctx.route(/\/\/(www\.)?deezer\.com\//, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>Deezer (simulé)</body></html>' }))
  await ctx.route(/\/rest\/v1\/rpc\//, async (r) => {
    const url = r.request().url()
    if (/verifier_code/.test(url)) return r.fulfill({ status: 200, contentType: 'application/json', body: 'true' })
    if (/modifier_album/.test(url)) {
      const a = JSON.parse(r.request().postData() ?? '{}')
      etat.ecritures.push(`modifier_album ${a.p_id} ${a.p_album}`)
      const ligne = etat.annees[2026].find((x) => x.id === a.p_id)
      if (ligne) { ligne.artiste = a.p_artiste; ligne.album = a.p_album }
      return r.fulfill({ status: 200, contentType: 'application/json', body: 'null' })
    }
    if (/recalculer_annee/.test(url)) return r.fulfill({ status: 200, contentType: 'application/json', body: '19' })
    etat.interdits.push(url); return r.abort()
  })
  await ctx.route(/\/rest\/v1\/albums\?/, async (r) => {
    const m = /annee=eq\.(\d{4})/.exec(r.request().url())
    try {
      const reponse = await r.fetch()
      let corps = await reponse.json()
      if (m && etat.annees[m[1]] && Array.isArray(corps)) { const modele = corps[0] ?? {}; corps = etat.annees[m[1]].map((l) => ({ ...modele, ...l })) }
      return await r.fulfill({ response: reponse, body: JSON.stringify(corps) })
    } catch { /* fenêtre fermée pendant la lecture */ }
  })
  return { ctx, p, etat }
}
async function ouvrir(s, admin) {
  const p = s.p
  await p.goto(URL_APP); await p.waitForSelector('#annee')
  // Adresse demandée : écouteur posé sur la racine APRÈS celui de React (même nœud, ordre d'enregistrement) : on note le lien touché si l'appli n'a pas annulé
  // l'ouverture (balayage), puis on empêche la navigation vers deezer:// ou intent:// (rien à ouvrir dans le banc).
  await p.evaluate(() => {
    document.getElementById('root').addEventListener('click', (e) => {
      const el = e.target instanceof Element ? e.target.closest('a[data-testid=lien-deezer]') : null
      if (!el) return
      if (!e.defaultPrevented) window.__ouverts.push({ href: el.getAttribute('href'), target: el.getAttribute('target'), annule: false })
      e.preventDefault()
    })
  })
  if (admin) {
    await p.getByRole('button', { name: 'Admin', exact: true }).click()
    await p.locator('input').first().fill('essai')
    await p.getByRole('button', { name: /Entrer|Valider|Ouvrir/ }).first().click()
    await p.waitForSelector('#annee')
  }
  await p.selectOption('#annee', '2026')
  await p.waitForSelector('[data-testid=choix-mode]')
  await p.click('[data-testid=mode-pochettes]')
  await p.waitForSelector('[data-testid=carte-pochette]')
}
const carte = (p) => p.evaluate(() => { const c = document.querySelector('[data-testid=carte-pochette]'); const a = document.querySelector('[data-testid=lien-deezer]'); return { id: Number(c.dataset.id), indice: Number(c.dataset.indice), rang: c.dataset.rang, href: a.getAttribute('href'), target: a.getAttribute('target'), image: !!document.querySelector('[data-testid=pochette-image]'), titre: document.querySelector('[data-testid=album-pochette]')?.textContent ?? null } })
const attendreId = (p, id) => p.waitForFunction((n) => Number(document.querySelector('[data-testid=carte-pochette]')?.dataset.id) === n, id)
const attendreLien = (p, motif) => p.waitForFunction((m) => new RegExp(m).test(document.querySelector('[data-testid=lien-deezer]')?.getAttribute('href') ?? ''), motif)
const suivant = async (s, id) => { await s.p.click('[data-testid=suivant]'); await attendreId(s.p, id); await pause(250) }
const ouverts = (p) => p.evaluate(() => window.__ouverts.filter((o) => !o.annule))

// ---- 1. Adresse demandée, par appareil : album identifié (base), trouvé par la recherche, non identifié (caractères spéciaux) ----
for (const app of APPAREILS) {
  const T = `${app.nom} ${app.largeur} px`
  const s = await session(app)
  try {
  await ouvrir(s, false)
  await attendreId(s.p, 9101)
  let c = await carte(s.p)
  const att = attenduPour(app.nom, 'album/1111')
  noter(`${T} album de la base : adresse`, `${att}${app.nom === 'ordinateur' ? ', nouvel onglet' : ', même fenêtre (sans target)'}`, `${c.href} | target ${c.target}`, c.href === att && (app.nom === 'ordinateur' ? c.target === '_blank' : c.target === null))
  await s.p.click('[data-testid=lien-deezer]')
  let o = await ouverts(s.p)
  noter(`${T} adresse demandée au toucher`, att, JSON.stringify(o), o.length === 1 && o[0].href === att)
  noter(`${T} la carte reste sur le même album`, '9101', String((await carte(s.p)).id), (await carte(s.p)).id === 9101)
  await suivant(s, 9102)
  await attendreLien(s.p, '/album/2222')
  c = await carte(s.p)
  noter(`${T} trouvé par la recherche`, attenduPour(app.nom, 'album/2222'), c.href, c.href === attenduPour(app.nom, 'album/2222'))
  await suivant(s, 9103); await pause(500)
  c = await carte(s.p)
  const chemin = 'search/' + encodeURIComponent('The Sophs gold star')
  noter(`${T} non identifié : recherche encodée`, attenduPour(app.nom, chemin), c.href, c.href === attenduPour(app.nom, chemin))
  await s.p.screenshot({ path: `${SORTIE}/bo10_${app.nom}_${app.largeur}.png` })
  } catch (e) { noter(`${T} erreur du banc`, 'aucune', String(e.message).split('\n')[0], false); await s.p.screenshot({ path: `${SORTIE}/echec_${app.nom}.png` }).catch(() => {}) }
  await s.ctx.close()
}

// ---- 1b. Un balayage parti du bouton n'ouvre rien (appareils tactiles étroits) ----
for (const app of APPAREILS.filter((a) => a.largeur < 640)) {
  const T = `${app.nom} ${app.largeur} px`
  const s = await session(app)
  try {
    await ouvrir(s, false)
    await attendreId(s.p, 9101)
    const r = await s.p.locator('[data-testid=lien-deezer]').boundingBox()
    const cdp = await s.ctx.newCDPSession(s.p)
    const x0 = r.x + r.width / 2, y0 = r.y + r.height / 2
    const tc = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: y0 }] })
    await tc('touchStart', x0)
    for (let i = 1; i <= 8; i++) { await tc('touchMove', x0 - (i * 20)); await pause(20) }
    await tc('touchEnd', 0)
    await attendreId(s.p, 9102); await pause(300)
    const o = await ouverts(s.p)
    noter(`${T} balayage parti du bouton`, 'album suivant, rien ouvert', `album ${(await carte(s.p)).id}, ouvertures ${o.length}`, o.length === 0 && (await carte(s.p)).id === 9102)
  } catch (e) { noter(`${T} balayage : erreur du banc`, 'aucune', String(e.message).split('\n')[0], false) }
  await s.ctx.close()
}

// ---- 2. Correction d'un titre faux depuis la carte (admin, enregistrement simulé), sans quitter l'écran ----
for (const [nom, largeur] of [['iphone', 390], ['ordinateur', 1100]]) {
  const app = APPAREILS.find((a) => a.nom === nom)
  for (const retard of [false, true]) {
    const T = `${nom} ${largeur} px${retard ? ', réponse en retard' : ''}`
    const s = await session(app, { retardAncien: retard })
    await ouvrir(s, true)
    await attendreId(s.p, 9101)
    await suivant(s, 9102); await suivant(s, 9103)
    await s.p.waitForSelector('[data-testid=pochette-neutre]')
    let c = await carte(s.p)
    noter(`${T} avant : titre faux`, 'album 9103, indice 2, lien de recherche « gold star », pas d\'image', `${c.id} ${c.indice} ${c.href} image ${c.image}`, c.id === 9103 && c.indice === 2 && /gold%20star/.test(decodeURIComponent(c.href).replace(/ /g, '%20')) === true && !c.image)
    await s.p.click('[data-testid=modifier]') // BO13 : la modification s'ouvre par le bouton « Modifier »
    await s.p.waitForSelector('[role=dialog]')
    await s.p.getByLabel('Titre').fill('goldstar')
    await s.p.getByRole('button', { name: 'Enregistrer' }).click()
    await s.p.waitForSelector('[role=dialog]', { state: 'detached' })
    if (retard) { await pause(300); s.etat.liberer() }
    await attendreLien(s.p, '/album/4071')
    await s.p.waitForSelector('[data-testid=pochette-image]')
    await pause(retard ? 600 : 100)
    c = await carte(s.p)
    const att = attenduPour(nom, 'album/4071')
    noter(`${T} après la correction`, `pochette présente, ${att}, carte sur 9103 (indice 2, pas n° 1), titre goldstar`, `image ${c.image} | ${c.href} | ${c.id} indice ${c.indice} | ${c.titre}`, c.image && c.href === att && c.id === 9103 && c.indice === 2 && c.titre === 'goldstar')
    noter(`${T} écriture simulée seule`, 'modifier_album 9103 goldstar, aucun autre appel', `${s.etat.ecritures.join(';')} | interdits ${s.etat.interdits.length}`, s.etat.ecritures.includes('modifier_album 9103 goldstar') && s.etat.interdits.length === 0)
    if (retard) noter(`${T} réponse de l'ancien nom (id ${ENCORE_ANCIEN})`, 'jamais affichée', c.href, !c.href.includes(String(ENCORE_ANCIEN)))
    await s.p.screenshot({ path: `${SORTIE}/bo10_correction_${nom}_${largeur}${retard ? '_retard' : ''}.png` })
    await s.ctx.close()
  }
}
await b.close()
console.log(res.join('\n'))
process.exit(ko ? 1 : 0)
