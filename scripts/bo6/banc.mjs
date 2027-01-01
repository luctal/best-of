// Banc navigateur BO6 : numéro de classement et mode « Pochettes » de l'écran Année (360, 390 et 1100 px, base réelle en lecture, Deezer réel, gestes tactiles simulés).
// Aucune écriture en base : l'essai admin remplace seulement verifier_code (réponse « vrai » simulée) et refuse tout autre appel rpc.
// Variables : PW_DIR (dossier où est installé playwright-core), CHROME_BIN, SORTIE (captures et résultats, hors dépôt). Serveur : vite preview sur le port 5199.
// Usage : node scripts/bo6/banc.mjs [partie ...]   parties : base, geste, parcours, liste, rapide, coupe, recherche, admin, mise_en_page, pochettes (défaut : toutes)
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
const { chromium } = createRequire(process.env.PW_DIR + '/')('playwright-core')
const SORTIE = process.env.SORTIE
mkdirSync(SORTIE, { recursive: true })
const K = 'sb_publishable_xJjf7GbfAQpFQKXYf4szQA_xVyoJ8G4'
const H = { apikey: K, Authorization: `Bearer ${K}` }
const R = 'https://vjvqyiaoipwxxnnrzmxt.supabase.co/rest/v1/albums'
const URL_APP = 'http://localhost:5199/best-of/'
const T = 60000
const parties = process.argv.slice(2)
const veut = (n) => parties.length === 0 || parties.includes(n)
const res = []
const noter = (test, attendu, mesure, ok) => { res.push(`| ${test} | ${attendu} | ${mesure} | ${ok ? 'OK' : 'KO'} |`); console.error(ok ? 'ok ' : 'KO ', test, '|', mesure) }
const pause = (ms) => new Promise((r) => setTimeout(r, ms))

// ---- Vérité de la base (calcul indépendant du code de l'appli) ----
const lire = async (q) => { const r = await (await fetch(`${R}?${q}`, { headers: H })).json(); if (!Array.isArray(r)) throw new Error(JSON.stringify(r)); return r }
const COLS = 'id,annee,artiste,album,note,coeurs,rang_historique,deezer_album_id,a_verifier'
const cacheBase = new Map()
async function base(annee) {
  if (!cacheBase.has(annee)) cacheBase.set(annee, await lire(`select=${COLS}&annee=eq.${annee}&order=id&limit=1000`))
  return cacheBase.get(annee)
}
// Clé de classement : 2006-2009 rang_historique (croissant) ; 2021 cœurs (décroissant) ; sinon note (décroissante).
function attendu(lignes, annee) {
  const cle = (l) => (annee <= 2009 ? l.rang_historique : annee === 2021 ? l.coeurs : l.note)
  const rang = (l) => {
    const k = cle(l)
    if (k === null) return null
    if (annee <= 2009) return Number(k)
    return 1 + lignes.filter((x) => cle(x) !== null && Number(cle(x)) - Number(k) >= 1e-6).length // BO10 : ex aequo à moins de 0,000001 près
  }
  const avec = lignes.map((l) => ({ ...l, rang: rang(l) }))
  avec.sort((a, b) => (a.rang ?? Infinity) - (b.rang ?? Infinity) || a.id - b.id)
  return { ordre: avec, total: avec.filter((x) => x.rang !== null).length }
}
const texteRang = (a, total) => (a.rang === null ? 'non classé' : `n° ${a.rang} sur ${total}`)

// ---- Gestes tactiles (CDP) ----
async function nouvelleSession(b, largeur, options = {}) {
  const ctx = await b.newContext({ viewport: { width: largeur, height: 800 }, hasTouch: largeur < 640, ...options })
  const p = await ctx.newPage()
  p.setDefaultTimeout(T)
  const cdp = await ctx.newCDPSession(p)
  return { ctx, p, cdp }
}
async function toucher(cdp, type, x, y) {
  await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
}
async function glisser(s, dx, dy, ms = 160, etapes = 8) {
  const r = await s.p.locator('[data-testid=carte-pochette]').boundingBox()
  const x0 = r.x + r.width / 2, y0 = r.y + Math.min(r.height / 2, 200)
  await toucher(s.cdp, 'touchStart', x0, y0)
  for (let i = 1; i <= etapes; i++) {
    await toucher(s.cdp, 'touchMove', x0 + (dx * i) / etapes, y0 + (dy * i) / etapes)
    await pause(ms / etapes)
  }
  await toucher(s.cdp, 'touchEnd')
}
const etat = (p) => p.evaluate(() => {
  const c = document.querySelector('[data-testid=carte-pochette]')
  if (!c) return null
  const img = c.querySelector('[data-testid=pochette-image]')
  return {
    id: Number(c.dataset.id), indice: Number(c.dataset.indice), rang: c.querySelector('[data-testid=rang-pochette]').textContent.trim(),
    artiste: c.querySelector('[data-testid=artiste-pochette]').textContent.replace('à vérifier', '').trim(),
    img: img ? { album: Number(img.dataset.album), src: img.getAttribute('src') } : null,
    neutre: !!c.querySelector('[data-testid=pochette-neutre]'), chargement: c.querySelector('[data-testid=pochette-neutre]')?.dataset.chargement ?? null,
    transform: c.style.transform, rouge: c.dataset.rouge,
  }
})
async function attendreRepos(p, ms = 700) { await pause(ms) }
async function ouvrir(s, annee, mode) {
  await s.p.goto(URL_APP)
  await s.p.waitForSelector('#annee')
  if (annee) await s.p.selectOption('#annee', String(annee))
  await s.p.waitForSelector('[data-testid=choix-mode]')
  if (mode === 'pochettes') { await s.p.click('[data-testid=mode-pochettes]'); await s.p.waitForSelector('[data-testid=carte-pochette]') }
  else await s.p.waitForSelector('[data-testid=nombre-albums]')
}
const MOTS_COUPES = () => {
  const out = []
  for (const el of document.querySelectorAll('[data-carte] [data-nom]')) {
    const largeur = el.getBoundingClientRect().width
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const t = n.textContent
      const r = document.createRange()
      let dernierY = null
      for (let i = 0; i < t.length; i++) {
        if (/\s/.test(t[i])) { dernierY = null; continue }
        r.setStart(n, i); r.setEnd(n, i + 1)
        const rect = r.getClientRects()[0]
        if (!rect) continue
        if (dernierY !== null && rect.top > dernierY + 4 && !/\s/.test(t[i - 1])) {
          let d = i; while (d > 0 && !/\s/.test(t[d - 1])) d--
          let f = i; while (f < t.length && !/\s/.test(t[f])) f++
          const s = document.createElement('span'); s.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:' + getComputedStyle(el).font
          s.textContent = t.slice(d, f); document.body.appendChild(s)
          const lm = s.getBoundingClientRect().width; s.remove()
          if (lm <= largeur) out.push(t.slice(d, f))
        }
        dernierY = rect.top
      }
    }
  }
  return out
}

const b = await chromium.launch({ executablePath: process.env.CHROME_BIN })

// ========== 1. Rang et ordre : parcours complet de 2006, 2010, 2021, 2026 (clavier, animations coupées) ==========
if (veut('parcours')) {
  for (const annee of [2006, 2010, 2021, 2026]) {
    const lignes = await base(annee)
    const { ordre, total } = attendu(lignes, annee)
    const s = await nouvelleSession(b, 390, { reducedMotion: 'reduce' })
    await ouvrir(s, annee, 'pochettes')
    const vus = []
    for (let k = 0; k < ordre.length; k++) {
      const e = await etat(s.p)
      vus.push(e)
      if (k < ordre.length - 1) { await s.p.keyboard.press('ArrowRight'); await s.p.waitForFunction((n) => Number(document.querySelector('[data-testid=carte-pochette]').dataset.indice) === n, k + 1) }
    }
    const ecartsId = vus.map((e, k) => (e.id !== ordre[k].id ? k : -1)).filter((k) => k >= 0)
    const ecartsRang = vus.map((e, k) => (e.rang !== texteRang(ordre[k], total) ? k : -1)).filter((k) => k >= 0)
    noter(`${annee} : parcours complet, ordre`, `${ordre.length} albums dans l'ordre du classement (identifiants de la base)`, ecartsId.length === 0 ? `${vus.length} albums, ordre identique` : `écarts aux positions ${ecartsId.slice(0, 5)}`, ecartsId.length === 0 && vus.length === ordre.length)
    noter(`${annee} : numéros`, `« n° r sur ${total} » partout`, ecartsRang.length === 0 ? 'identiques' : `écarts ${ecartsRang.slice(0, 3).map((k) => `${vus[k].rang} ≠ ${texteRang(ordre[k], total)}`)}`, ecartsRang.length === 0)
    const exaequo = ordre.reduce((m, a, k) => { if (a.rang !== null && k > 0 && ordre[k - 1].rang === a.rang) m.push(k); return m }, [])
    const paires = exaequo.filter((k) => vus[k].rang === vus[k - 1].rang && vus[k].id !== vus[k - 1].id)
    noter(`${annee} : ex aequo`, 'deux albums au même numéro, tous deux visités', `${exaequo.length} ex aequo dans la base, ${paires.length} paires au même numéro dans l'appli (ex. ${exaequo[0] !== undefined ? `${vus[exaequo[0] - 1].artiste} / ${vus[exaequo[0]].artiste} : ${vus[exaequo[0]].rang}` : 'aucun'})`, paires.length === exaequo.length && (annee === 2006 || exaequo.length > 0))
    const nonClasses = ordre.filter((a) => a.rang === null).length
    const derniers = vus.slice(vus.length - nonClasses).every((e) => e.rang === 'non classé')
    noter(`${annee} : non classés`, `${nonClasses} « non classé », placés après les autres`, `${vus.filter((e) => e.rang === 'non classé').length} affichés, à la fin : ${derniers}`, derniers && vus.filter((e) => e.rang === 'non classé').length === nonClasses)
    // la touche flèche droite au dernier album : sans effet
    await s.p.keyboard.press('ArrowRight'); await pause(200)
    const fin = await etat(s.p)
    noter(`${annee} : dernier album, flèche droite`, 'sans effet', `indice ${fin.indice}`, fin.indice === ordre.length - 1)
    await s.ctx.close()
  }
}

// ========== 2. Gestes tactiles (390 et 360 px) ==========
if (veut('geste')) {
  for (const largeur of [390, 360]) {
    const L = `${largeur} px`
    const annee = 2026
    const lignes = await base(annee)
    const { ordre, total } = attendu(lignes, annee)
    const s = await nouvelleSession(b, largeur)
    await ouvrir(s, annee, 'pochettes')
    const e0 = await etat(s.p)
    noter(`${L} ouverture`, `n° 1 sur ${total}, 1er du classement (${ordre[0].artiste})`, `${e0.rang}, ${e0.artiste}`, e0.id === ordre[0].id && e0.rang === `n° ${ordre[0].rang} sur ${total}` && e0.indice === 0)
    await glisser(s, -200, 0); await attendreRepos(s.p)
    const e1 = await etat(s.p)
    noter(`${L} tirer à gauche`, `2e du classement (${ordre[1].artiste})`, `indice ${e1.indice}, ${e1.rang}, ${e1.artiste}`, e1.id === ordre[1].id && e1.indice === 1)
    await glisser(s, -200, 0); await attendreRepos(s.p)
    const e2 = await etat(s.p)
    noter(`${L} encore à gauche`, `3e du classement (${ordre[2].artiste})`, `indice ${e2.indice}, ${e2.rang}, ${e2.artiste}`, e2.id === ordre[2].id && e2.indice === 2)
    await s.p.screenshot({ path: `${SORTIE}/bo6_${largeur}_pochettes_3.png` })
    await glisser(s, 200, 0); await attendreRepos(s.p)
    const e3 = await etat(s.p)
    noter(`${L} tirer à droite`, `retour au 2e (${ordre[1].artiste})`, `indice ${e3.indice}, ${e3.artiste}`, e3.id === ordre[1].id)
    await glisser(s, -30, 0, 400); await attendreRepos(s.p)
    const pg = await etat(s.p)
    noter(`${L} petit geste (30 px, lent)`, 'aucun changement, carte en place', `indice ${pg.indice}, ${pg.transform}`, pg.id === ordre[1].id && /translateX\(0px\)/.test(pg.transform))
    await glisser(s, -40, 220, 250); await attendreRepos(s.p)
    const gv = await etat(s.p)
    noter(`${L} geste vertical`, 'aucun changement', `indice ${gv.indice}`, gv.id === ordre[1].id && /translateX\(0px\)/.test(gv.transform))
    await glisser(s, -120, 140, 250); await attendreRepos(s.p)
    const gd = await etat(s.p)
    noter(`${L} geste en diagonale surtout vertical`, 'aucun changement', `indice ${gd.indice}`, gd.id === ordre[1].id)
    // bornes : retour au n° 1, puis tirer à droite
    await glisser(s, 200, 0); await attendreRepos(s.p)
    const n1 = await etat(s.p)
    await glisser(s, 220, 0); await attendreRepos(s.p)
    const b1 = await etat(s.p)
    noter(`${L} borne : au n° 1, tirer à droite`, 'reste au n° 1, carte revenue en place', `indice ${b1.indice}, ${b1.transform}`, n1.indice === 0 && b1.indice === 0 && /translateX\(0px\)/.test(b1.transform))
    // pendant le geste la carte suit le doigt (et résiste à la borne)
    const r = await s.p.locator('[data-testid=carte-pochette]').boundingBox()
    const x0 = r.x + r.width / 2, y0 = r.y + 100
    await toucher(s.cdp, 'touchStart', x0, y0)
    for (let i = 1; i <= 6; i++) { await toucher(s.cdp, 'touchMove', x0 + i * 20, y0); await pause(20) }
    const pendantBorne = await s.p.evaluate(() => document.querySelector('[data-testid=carte-pochette]').getBoundingClientRect().x)
    await toucher(s.cdp, 'touchEnd'); await pause(400)
    const decBorne = pendantBorne - r.x
    noter(`${L} borne : la carte résiste`, 'déplacement inférieur à 120 px (doigt : 120 px), mais > 0', `${decBorne.toFixed(0)} px`, decBorne > 5 && decBorne < 100)
    await glisser(s, -200, 0); await attendreRepos(s.p)
    const r2 = await s.p.locator('[data-testid=carte-pochette]').boundingBox()
    await toucher(s.cdp, 'touchStart', r2.x + r2.width / 2, r2.y + 100)
    for (let i = 1; i <= 6; i++) { await toucher(s.cdp, 'touchMove', r2.x + r2.width / 2 - i * 20, r2.y + 100); await pause(20) }
    const pendant = await s.p.evaluate(() => document.querySelector('[data-testid=carte-pochette]').getBoundingClientRect().x)
    await toucher(s.cdp, 'touchEnd'); await attendreRepos(s.p)
    noter(`${L} la carte suit le doigt`, 'déplacement ≈ 120 px vers la gauche', `${(pendant - r2.x).toFixed(0)} px`, Math.abs(pendant - r2.x + 120) < 20)
    // boutons
    const p0 = await etat(s.p)
    await s.p.locator('[data-testid=suivant]').tap(); await attendreRepos(s.p)
    const p1 = await etat(s.p)
    await s.p.locator('[data-testid=precedent]').tap(); await attendreRepos(s.p)
    const p2 = await etat(s.p)
    noter(`${L} boutons Suivant / Précédent`, 'un album par appui', `${p0.indice} → ${p1.indice} → ${p2.indice}`, p1.indice === p0.indice + 1 && p2.indice === p0.indice)
    const hb = await s.p.$$eval('[data-testid=suivant], [data-testid=precedent]', (els) => els.map((e) => e.getBoundingClientRect().height))
    noter(`${L} boutons >= 44 px`, '>= 44 px', hb.map((h) => h.toFixed(0)).join(' / '), hb.every((h) => h >= 43.5))
    // le mode est retenu
    await s.p.reload(); await s.p.waitForSelector('[data-testid=carte-pochette]')
    noter(`${L} mode retenu après rechargement`, 'Pochettes', (await s.p.getAttribute('[data-testid=mode-pochettes]', 'aria-pressed')) === 'true' ? 'Pochettes' : 'Liste', (await s.p.getAttribute('[data-testid=mode-pochettes]', 'aria-pressed')) === 'true')
    // changer d'année : retour au n° 1
    await glisser(s, -200, 0); await attendreRepos(s.p)
    await s.p.selectOption('#annee', '2024'); await s.p.waitForFunction(() => document.querySelector('[data-testid=carte-pochette]'))
    await pause(500)
    const an = await etat(s.p)
    const o24 = attendu(await base(2024), 2024)
    noter(`${L} changer d'année`, 'ouvre le n° 1', `indice ${an.indice}, ${an.rang}`, an.indice === 0 && an.id === o24.ordre[0].id)
    await s.ctx.close()
  }
  // mode par défaut : Liste (stockage vide) et tolérance à l'absence de localStorage
  const s = await nouvelleSession(b, 390)
  await s.p.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('refusé') } }) })
  await ouvrir(s, null, null)
  const aff = await s.p.getAttribute('[data-testid=mode-liste]', 'aria-pressed')
  noter('mode par défaut, localStorage refusé', 'Liste, page utilisable', `Liste pressé : ${aff}`, aff === 'true')
  await s.p.click('[data-testid=mode-pochettes]'); await s.p.waitForSelector('[data-testid=carte-pochette]')
  await pause(1500)
  const e = await etat(s.p)
  noter('Pochettes sans localStorage', 'fonctionne', `${e.rang}`, !!e)
  await s.ctx.close()
  // mouvement réduit
  const sr = await nouvelleSession(b, 390, { reducedMotion: 'reduce' })
  await ouvrir(sr, 2026, 'pochettes')
  await glisser(sr, -200, 0)
  await pause(80)
  const rr = await etat(sr.p)
  const tr = await sr.p.evaluate(() => document.querySelector('[data-testid=carte-pochette]').style.transition)
  noter('prefers-reduced-motion', 'changement immédiat, sans transition', `indice ${rr.indice} après 80 ms ; transition « ${tr} »`, rr.indice === 1 && tr === 'none')
  await sr.ctx.close()
  const sa = await nouvelleSession(b, 390)
  await ouvrir(sa, 2026, 'pochettes')
  const tr2 = await sa.p.evaluate(() => document.querySelector('[data-testid=carte-pochette]').style.transition)
  noter('animation par défaut', 'courte (140 ms)', tr2, /140ms/.test(tr2))
  await sa.ctx.close()
}

// ========== 3. Clavier et souris sur PC (1100 px) ==========
if (veut('geste')) {
  const lignes = await base(2026)
  const { ordre } = attendu(lignes, 2026)
  const s = await nouvelleSession(b, 1100)
  await ouvrir(s, 2026, 'pochettes')
  await s.p.keyboard.press('ArrowRight'); await attendreRepos(s.p)
  const a = await etat(s.p)
  await s.p.keyboard.press('ArrowRight'); await attendreRepos(s.p)
  await s.p.keyboard.press('ArrowLeft'); await attendreRepos(s.p)
  const c = await etat(s.p)
  noter('1100 px flèches du clavier', 'droite = suivant, gauche = précédent', `${a.indice} puis ${c.indice}`, a.indice === 1 && c.indice === 1 && a.id === ordre[1].id)
  await s.p.click('[data-testid=recherche-annee]')
  await s.p.keyboard.press('ArrowRight'); await pause(300)
  await s.p.fill('[data-testid=recherche-annee]', 'a'); await s.p.keyboard.press('ArrowLeft'); await s.p.keyboard.press('ArrowRight'); await pause(300)
  await s.p.fill('[data-testid=recherche-annee]', ''); await pause(300)
  const d = await etat(s.p)
  noter('1100 px flèches pendant la saisie', 'sans effet', `indice ${d.indice}`, d.indice === 1)
  await s.p.locator('[data-testid=suivant]').click(); await attendreRepos(s.p)
  await s.p.locator('[data-testid=precedent]').click(); await attendreRepos(s.p)
  const e = await etat(s.p)
  noter('1100 px boutons', 'Suivant puis Précédent : retour', `indice ${e.indice}`, e.indice === 1)
  const box = await s.p.locator('[data-testid=carte-pochette]').boundingBox()
  await s.p.mouse.move(box.x + box.width / 2, box.y + 100); await s.p.mouse.down()
  for (let i = 1; i <= 8; i++) { await s.p.mouse.move(box.x + box.width / 2 - i * 25, box.y + 100); await pause(15) }
  await s.p.mouse.up(); await attendreRepos(s.p)
  const f = await etat(s.p)
  noter('1100 px souris : tirer à gauche', 'suivant', `indice ${f.indice}`, f.indice === 2)
  await s.p.screenshot({ path: `${SORTIE}/bo6_1100_pochettes.png` })
  await s.ctx.close()
}

// ========== 4. Numéro dans la liste (cartes 360/390, tableau 1100) ==========
if (veut('liste')) {
  for (const largeur of [360, 390, 1100]) {
    const L = `${largeur} px`
    const etroit = largeur < 640
    for (const annee of [2006, 2009, 2015, 2021, 2026]) {
      const { ordre, total } = attendu(await base(annee), annee)
      const att = new Map(ordre.map((a) => [a.id, a.rang === null ? 'non classé' : etroit ? `n° ${a.rang}` : String(a.rang)]))
      const s = await nouvelleSession(b, largeur)
      await ouvrir(s, annee, 'liste')
      const lire1 = () => s.p.$$eval('[data-id]', (els) => els.map((e) => [Number(e.dataset.id), (e.querySelector('[data-testid=rang]')?.textContent ?? '').trim(), e.textContent.replace(/\s+/g, ' ')]))
      const l1 = await lire1()
      const mauvais = l1.filter(([id, t]) => t !== att.get(id))
      noter(`${L} ${annee} : numéro sur chaque ${etroit ? 'carte' : 'ligne'}`, `${ordre.length} lignes, numéro conforme à la base`, `${l1.length} lignes, ${mauvais.length} écarts`, l1.length === ordre.length && mauvais.length === 0)
      if (annee <= 2009 && etroit) {
        const doublon = l1.filter(([, , t]) => /rang \d/i.test(t))
        noter(`${L} ${annee} : pas de « rang N » répété`, 'aucun', `${doublon.length}`, doublon.length === 0)
      }
      // tri par artiste : numéros inchangés
      if (etroit) await s.p.selectOption('[data-testid=tri-cle]', 'artiste')
      else await s.p.locator('th button', { hasText: 'Artiste' }).click()
      await pause(300)
      const l2 = await lire1()
      const m2 = l2.filter(([id, t]) => t !== att.get(id))
      const ordreChange = l2.map((x) => x[0]).join() !== l1.map((x) => x[0]).join()
      const artistes = await s.p.$$eval('[data-id]', (els) => els.slice(0, 40).map((e) => (e.querySelector('[data-nom]') ?? e.querySelectorAll('td')[1]).textContent.replace(/n° \d+|non classé/, '').replace(/\s+/g, ' ').trim().toLowerCase()))
      noter(`${L} ${annee} : tri par artiste`, 'numéros inchangés, ordre changé', `${m2.length} écarts, ordre changé : ${ordreChange}`, m2.length === 0 && ordreChange)
      if (annee === 2026 || annee === 2006) await s.p.screenshot({ path: `${SORTIE}/bo6_${largeur}_liste_${annee}.png` })
      if (!etroit && annee === 2026) {
        const entetes = await s.p.$$eval('thead th', (e) => e.map((x) => x.textContent.trim().replace(/[▲▼]/g, '').trim()))
        noter(`${L} colonne Rang en première position`, 'Rang, Artiste, …', entetes.join(', '), entetes[0] === 'Rang')
        await s.p.locator('th button', { hasText: 'Rang' }).click(); await pause(200)
        const prem = await s.p.$$eval('tbody tr', (r) => r.slice(0, 3).map((x) => x.querySelector('td').textContent.trim()))
        await s.p.locator('th button', { hasText: 'Rang' }).click(); await pause(200)
        const dern = await s.p.$$eval('tbody tr', (r) => r.slice(0, 2).map((x) => x.querySelector('td').textContent.trim()))
        noter(`${L} colonne Rang triable`, 'croissant : 1, 2… puis décroissant : plus grand en premier (non classés en dernier)', `${prem.join(' ')} | ${dern.join(' ')}`, prem[0] === '1' && Number(dern[0]) > 100)
      }
      if (etroit && annee === 2015) {
        const coupes = await s.p.evaluate(MOTS_COUPES)
        noter(`${L} mots coupés (cartes ${annee})`, 'aucun', coupes.length ? coupes.slice(0, 5).join(', ') : 'aucun', coupes.length === 0)
      }
      const defil = await s.p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }))
      noter(`${L} ${annee} : défilement horizontal`, 'aucun', `${defil.sw} / ${defil.iw}`, defil.sw <= defil.iw)
      await s.ctx.close()
    }
  }
}

// ========== 5. Dix balayages rapides : la pochette affichée est celle de l'album affiché ==========
async function verifierDeezer(idDeezer, artiste, album) {
  const f = await (await fetch(`https://api.deezer.com/album/${idDeezer}`)).json()
  const n = (t) => String(t ?? '').replace(/[\(\[][^\)\]]*(deluxe|expanded|remaster|bonus|anniversary|edition)[^\)\]]*[\)\]]/gi, ' ').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim()
  return { ok: n(f.artist?.name) === n(artiste) && n(f.title) === n(album), deezer: `${f.artist?.name} — ${f.title}` }
}
if (veut('rapide')) {
  for (const [annee, sens] of [[2026, 'tout à gauche'], [2024, 'tout à gauche']]) {
    const { ordre } = attendu(await base(annee), annee)
    const s = await nouvelleSession(b, 390)
    await ouvrir(s, annee, 'pochettes')
    await s.p.evaluate(() => {
      window.__incoherences = []
      new MutationObserver(() => {
        const c = document.querySelector('[data-testid=carte-pochette]'); const i = c?.querySelector('[data-testid=pochette-image]')
        if (c && i && i.dataset.album !== c.dataset.id) window.__incoherences.push([c.dataset.id, i.dataset.album])
      }).observe(document.body, { subtree: true, childList: true, attributes: true })
    })
    const t0 = Date.now()
    for (let k = 0; k < 10; k++) { await glisser(s, -200, 0, 70, 5); await pause(150) }
    await pause(5000)
    const e = await etat(s.p)
    const inc = await s.p.evaluate(() => window.__incoherences)
    const alb = ordre[e.indice]
    let verdict = `indice ${e.indice} (album ${alb.artiste} — ${alb.album})`
    let ok = e.id === alb.id && inc.length === 0
    if (e.img) {
      const idD = Number(/album\/(\d+)\/image/.exec(e.img.src)[1])
      if (alb.deezer_album_id !== null) { ok = ok && idD === alb.deezer_album_id; verdict += ` ; image ${idD} (identifiant de la base ${alb.deezer_album_id})` }
      else { const v = await verifierDeezer(idD, alb.artiste, alb.album); ok = ok && v.ok; verdict += ` ; image ${idD} = Deezer « ${v.deezer} »` }
    } else verdict += ` ; image neutre (${e.neutre})`
    noter(`${annee} : 10 balayages rapides (${Date.now() - t0 - 5000} ms)`, 'album affiché = album de l\'image, aucune incohérence', `${verdict} ; incohérences observées : ${inc.length}`, ok)
    // retour rapide à droite
    for (let k = 0; k < 6; k++) { await glisser(s, 200, 0, 70, 5); await pause(150) }
    await pause(4000)
    const e2 = await etat(s.p)
    const alb2 = ordre[e2.indice]
    let ok2 = e2.id === alb2.id
    let v2 = `indice ${e2.indice} (${alb2.artiste} — ${alb2.album})`
    if (e2.img) {
      const idD = Number(/album\/(\d+)\/image/.exec(e2.img.src)[1])
      if (alb2.deezer_album_id !== null) ok2 = ok2 && idD === alb2.deezer_album_id
      else { const v = await verifierDeezer(idD, alb2.artiste, alb2.album); ok2 = ok2 && v.ok; v2 += ` ; image Deezer « ${v.deezer} »` }
    } else v2 += ' ; image neutre'
    noter(`${annee} : 6 balayages rapides en retour`, 'album affiché = album de l\'image', v2, ok2 && (await s.p.evaluate(() => window.__incoherences.length)) === 0)
    await s.p.screenshot({ path: `${SORTIE}/bo6_390_rapide_${annee}.png` })
    await s.ctx.close()
  }
}

// ========== 6. Deezer coupé ==========
if (veut('coupe')) {
  for (const annee of [2024, 2026]) {
    const { ordre } = attendu(await base(annee), annee)
    const s = await nouvelleSession(b, 390)
    await s.ctx.route(/api\.deezer\.com|dzcdn\.net/, (r) => r.abort())
    await ouvrir(s, annee, 'pochettes')
    await pause(2500)
    const e = await etat(s.p)
    noter(`${annee} : Deezer coupé, image neutre`, 'image neutre (aucune image Deezer), nom de l\'artiste visible', `neutre ${e.neutre}, chargement ${e.chargement}, image ${e.img ? 'oui' : 'non'}, ${e.artiste}`, e.neutre && !e.img && e.chargement === 'non')
    await s.p.screenshot({ path: `${SORTIE}/bo6_390_coupe_${annee}.png` })
    await glisser(s, -200, 0); await attendreRepos(s.p, 900)
    const e1 = await etat(s.p)
    await s.p.keyboard.press('ArrowRight'); await attendreRepos(s.p, 900)
    await s.p.locator('[data-testid=precedent]').tap(); await attendreRepos(s.p, 900)
    const e2 = await etat(s.p)
    noter(`${annee} : Deezer coupé, navigation`, 'geste, clavier, bouton : classement respecté', `${e.indice} → ${e1.indice} (${e1.artiste}) → ${e2.indice}`, e1.id === ordre[1].id && e2.id === ordre[1].id && e1.neutre)
    const noir = await s.p.evaluate(() => localStorage.getItem('bestof.pochettes.v1'))
    noter(`${annee} : panne non mémorisée`, 'aucun identifiant 0 gardé à cause de la panne', noir === null ? 'rien mémorisé' : noir.slice(0, 60), noir === null || !/:0/.test(noir))
    await s.ctx.close()
  }
}

// ========== 7. Recherche en mode Pochettes ==========
if (veut('recherche')) {
  const s = await nouvelleSession(b, 390)
  await ouvrir(s, 2026, 'pochettes')
  if (await s.p.locator('[data-testid=ouvrir-recherche]').count()) await s.p.click('[data-testid=ouvrir-recherche]') // BO12 : recherche derrière son bouton sur téléphone
  const weezer = (await lire(`select=${COLS}&or=(artiste.ilike.*weezer*,album.ilike.*weezer*)&order=id`)).find((r) => r.annee === 2008)
  await s.p.fill('[data-testid=recherche-annee]', 'weezer')
  await s.p.waitForSelector('[data-testid=nombre-resultats]')
  await s.p.locator(`[data-testid=resultat][data-id], [data-id="${weezer.id}"] [data-testid=resultat]`).first().waitFor()
  await s.p.locator(`[data-id="${weezer.id}"] [data-testid=resultat]`).tap()
  await s.p.waitForSelector('[data-testid=carte-pochette]')
  await pause(800)
  const o08 = attendu(await base(2008), 2008)
  const e = await etat(s.p)
  const yr = await s.p.inputValue('#annee')
  const saisie = await s.p.inputValue('[data-testid=recherche-annee]')
  const mode = await s.p.getAttribute('[data-testid=mode-pochettes]', 'aria-pressed')
  noter('recherche : résultat d\'une autre année (Weezer 2008)', `année 2008, mode Pochettes, album ${weezer.id} affiché, recherche vidée`, `année ${yr}, mode ${mode === 'true' ? 'Pochettes' : 'Liste'}, id ${e.id}, ${e.rang}, indice ${e.indice} (attendu ${o08.ordre.findIndex((a) => a.id === weezer.id)}), saisie « ${saisie} »`, yr === '2008' && e.id === weezer.id && mode === 'true' && saisie === '' && e.indice === o08.ordre.findIndex((a) => a.id === weezer.id))
  await s.p.screenshot({ path: `${SORTIE}/bo6_390_recherche_2008.png` })
  // même année
  const o24 = attendu(await base(2024), 2024)
  await s.p.selectOption('#annee', '2024'); await pause(600)
  const cible = o24.ordre[17]
  await s.p.fill('[data-testid=recherche-annee]', cible.artiste.slice(0, 18))
  await s.p.waitForSelector('[data-testid=nombre-resultats]')
  await s.p.locator(`[data-id="${cible.id}"] [data-testid=resultat]`).tap()
  await s.p.waitForSelector('[data-testid=carte-pochette]'); await pause(800)
  const e2 = await etat(s.p)
  noter('recherche : résultat de la même année', `album ${cible.id} (17e position... indice 17) affiché`, `id ${e2.id}, indice ${e2.indice}, ${e2.rang}`, e2.id === cible.id && e2.indice === 17)
  // la recherche est inchangée en mode Liste
  await s.p.click('[data-testid=mode-liste]')
  await s.p.fill('[data-testid=recherche-annee]', 'weezer')
  await s.p.waitForSelector('[data-testid=nombre-resultats]')
  const n = Number(await s.p.getAttribute('[data-testid=nombre-resultats]', 'data-total'))
  const att = (await lire(`select=id&or=(artiste.ilike.*weezer*,album.ilike.*weezer*)`)).length
  noter('recherche BO5 en mode Liste', `${att} résultats pour « weezer »`, `${n}`, n === att)
  await s.ctx.close()
}

// ========== 8. Mode admin : un balayage n'ouvre jamais la modification ==========
if (veut('admin')) {
  for (const [largeur, tactile] of [[390, true], [1100, false]]) {
    const L = `${largeur} px`
    const s = await nouvelleSession(b, largeur)
    const interdits = []
    await s.ctx.route(/\/rest\/v1\/rpc\//, (r) => {
      if (/verifier_code/.test(r.request().url())) return r.fulfill({ status: 200, contentType: 'application/json', body: 'true' })
      interdits.push(r.request().url()); return r.abort()
    })
    await s.p.goto(URL_APP); await s.p.waitForSelector('#annee')
    await s.p.getByRole('button', { name: 'Admin', exact: true }).click()
    await s.p.locator('input').first().fill('essai')
    await s.p.getByRole('button', { name: /Entrer|Valider|Ouvrir/ }).first().click()
    await s.p.waitForSelector('[data-testid=choix-mode]')
    await s.p.click('[data-testid=mode-pochettes]'); await s.p.waitForSelector('[data-testid=carte-pochette]'); await pause(600)
    const { ordre } = attendu(await base(2026), 2026)
    if (tactile) { await glisser(s, -200, 0); await attendreRepos(s.p) }
    else {
      const box = await s.p.locator('[data-testid=carte-pochette]').boundingBox()
      await s.p.mouse.move(box.x + box.width / 2, box.y + 100); await s.p.mouse.down()
      for (let i = 1; i <= 8; i++) { await s.p.mouse.move(box.x + box.width / 2 - i * 25, box.y + 100); await pause(15) }
      await s.p.mouse.up(); await attendreRepos(s.p)
    }
    const apres = await etat(s.p)
    const ouvert1 = await s.p.locator('[role=dialog]').count()
    noter(`${L} admin : balayage`, 'album suivant, fenêtre de modification fermée', `indice ${apres.indice}, fenêtres ${ouvert1}`, apres.id === ordre[1].id && ouvert1 === 0)
    if (tactile) { await glisser(s, -30, 0, 300); await attendreRepos(s.p) }
    else {
      const box = await s.p.locator('[data-testid=carte-pochette]').boundingBox()
      await s.p.mouse.move(box.x + box.width / 2, box.y + 100); await s.p.mouse.down(); await s.p.mouse.move(box.x + box.width / 2 - 25, box.y + 100); await s.p.mouse.up(); await pause(500)
    }
    noter(`${L} admin : petit geste`, 'fenêtre fermée', `fenêtres ${await s.p.locator('[role=dialog]').count()}`, (await s.p.locator('[role=dialog]').count()) === 0)
    if (tactile) await s.p.locator('[data-testid=carte-pochette]').tap({ position: { x: 60, y: 60 } }); else await s.p.locator('[data-testid=carte-pochette]').click({ position: { x: 60, y: 60 } })
    await pause(500)
    // BO13 : toucher la pochette ne fait plus rien ; la modification s'ouvre par le bouton « Modifier »
    const ouvertCarte = await s.p.locator('[role=dialog]').count()
    noter(`${L} admin : toucher la pochette (BO13)`, 'rien : fenêtre fermée', `fenêtres ${ouvertCarte}`, ouvertCarte === 0)
    await s.p.click('[data-testid=modifier]'); await pause(500)
    const ouvert2 = await s.p.locator('[role=dialog]').count()
    noter(`${L} admin : bouton Modifier (BO13)`, 'ouvre la modification', `fenêtres ${ouvert2}`, ouvert2 === 1)
    if (ouvert2) { await s.p.screenshot({ path: `${SORTIE}/bo6_${largeur}_admin_modif.png` }); await s.p.getByRole('button', { name: 'Annuler' }).click() }
    noter(`${L} admin : aucune écriture`, 'aucun appel rpc autre que verifier_code', `${interdits.length} appel(s) refusé(s)`, interdits.length === 0)
    await s.ctx.close()
  }
}

// ========== 9. Mise en page : 390 × 800 sans défiler, 360, 1100 ==========
if (veut('mise_en_page')) {
  for (const largeur of [390, 360, 1100]) {
    const L = `${largeur} px`
    for (const annee of [2026, 2015, 2006]) {
      const { ordre } = attendu(await base(annee), annee)
      // 1er album, et les 3 aux noms les plus longs
      const longs = [...ordre.keys()].sort((x, y) => (ordre[y].artiste + (ordre[y].album ?? '')).length - (ordre[x].artiste + (ordre[x].album ?? '')).length).slice(0, 3)
      const cibles = [0, ...longs]
      const s = await nouvelleSession(b, largeur, { reducedMotion: 'reduce' })
      await ouvrir(s, annee, 'pochettes')
      let k = 0
      for (const cible of cibles) {
        while (k < cible) { await s.p.keyboard.press('ArrowRight'); k++ }
        while (k > cible) { await s.p.keyboard.press('ArrowLeft'); k-- }
        await s.p.waitForFunction((n) => Number(document.querySelector('[data-testid=carte-pochette]').dataset.indice) === n, cible)
        await pause(1600)
        const m = await s.p.evaluate(() => {
          const r = (sel) => document.querySelector(sel)?.getBoundingClientRect()
          const c = document.querySelector('[data-testid=carte-pochette]')
          const img = c.querySelector('[data-testid=pochette-image], [data-testid=pochette-neutre]').getBoundingClientRect()
          const bas = ['[data-testid=pochette-image], [data-testid=pochette-neutre]', '[data-testid=rang-pochette]', '[data-testid=artiste-pochette]', '[data-testid=album-pochette]', '[data-testid=infos-pochette]', ...(window.innerWidth >= 1000 ? [] : ['[data-testid=suivant]'])] /* BO12 : sur ordinateur seuls les boutons peuvent dépasser */.map((q) => document.querySelector(q)?.getBoundingClientRect().bottom ?? 0)
          return { sh: document.documentElement.scrollHeight, ih: window.innerHeight, sw: document.documentElement.scrollWidth, iw: window.innerWidth, basMax: Math.max(...bas), carre: Math.abs(img.width - img.height) < 1, largeurImage: img.width, coupes: [] }
        })
        const coupes = await s.p.evaluate(MOTS_COUPES)
        const petits = await s.p.$$eval('button, select, input', (els) => els.filter((e) => e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().height < 43.5).map((e) => (e.textContent || e.id || e.dataset.testid || e.tagName).trim().slice(0, 20)))
        const nom = ordre[cible].artiste.slice(0, 22)
        const tient = largeur === 390 ? m.sh <= m.ih && m.basMax <= m.ih : m.basMax <= m.ih
        noter(`${L} ${annee} n°${cible} « ${nom} » : tient sans défiler`, largeur === 390 ? '800 px : pas de défilement, tout visible' : 'tout visible', `page ${m.sh}/${m.ih}, bas du dernier élément ${m.basMax.toFixed(0)}, image ${m.largeurImage.toFixed(0)} px carrée ${m.carre}`, tient && m.carre)
        noter(`${L} ${annee} n°${cible} : défilement horizontal, mots coupés, cibles`, 'aucun, aucun, aucune < 44 px', `${m.sw}/${m.iw} ; ${coupes.length ? coupes.join(',') : 'aucun'} ; ${petits.length ? petits.join(',') : 'aucune'}`, m.sw <= m.iw && coupes.length === 0 && petits.length === 0)
        if (cible === 0 || cible === longs[0]) await s.p.screenshot({ path: `${SORTIE}/bo6_${largeur}_${annee}_n${cible + 1}.png` })
      }
      await s.ctx.close()
    }
  }
}

// ========== 10. Pochettes trouvées : 30 premiers de 2011, 2016, 2021, 2024 ==========
if (veut('pochettes')) {
  const bilan = []
  for (const annee of [2011, 2016, 2021, 2024]) {
    const { ordre, total } = attendu(await base(annee), annee)
    const s = await nouvelleSession(b, 390, { reducedMotion: 'reduce' })
    await ouvrir(s, annee, 'pochettes')
    const trouvees = [], sans = [], faux = [], sansDetail = []
    for (let k = 0; k < 30; k++) {
      await s.p.waitForFunction(() => { const c = document.querySelector('[data-testid=carte-pochette]'); return c && (c.querySelector('[data-testid=pochette-image]') || c.querySelector('[data-testid=pochette-neutre]')?.dataset.chargement === 'non') }, null, { timeout: 30000 })
      await pause(250)
      const e = await etat(s.p)
      const a = ordre[k]
      if (e.id !== a.id) faux.push(`indice ${k} : album inattendu`)
      if (e.img) {
        const idD = Number(/album\/(\d+)\/image/.exec(e.img.src)[1])
        const v = a.album ? await verifierDeezer(idD, a.artiste, a.album) : { ok: false, deezer: '?' }
        trouvees.push(k + 1)
        if (a.deezer_album_id === null && !v.ok) faux.push(`n°${a.rang} ${a.artiste} — ${a.album} : image = « ${v.deezer} »`)
        if (a.deezer_album_id !== null && idD !== a.deezer_album_id) faux.push(`n°${a.rang} : identifiant ${idD} ≠ ${a.deezer_album_id}`)
      } else { sansDetail.push({ id: a.id, rang: a.rang, artiste: a.artiste, album: a.album }); sans.push(`n°${a.rang} ${a.artiste} — ${a.album ?? '(sans titre)'}`) }
      if (k < 29) await s.p.keyboard.press('ArrowRight')
    }
    bilan.push({ annee, trouvees: trouvees.length, sans, sansDetail, faux })
    noter(`${annee} : 30 premiers, pochettes trouvées`, 'nombre trouvé ; aucune pochette d\'un autre album', `${trouvees.length} sur 30 ; sans pochette : ${sans.length ? sans.join(' ; ') : 'aucun'} ; pochettes douteuses : ${faux.length ? faux.join(' ; ') : 'aucune'}`, faux.length === 0)
    await s.ctx.close()
  }
  writeFileSync(`${SORTIE}/pochettes_30.json`, JSON.stringify(bilan, null, 1))
}

await b.close()
const nom = parties.length ? parties.join('_') : 'toutes'
writeFileSync(`${SORTIE}/resultats_${nom}.md`, '| test | attendu | mesuré | verdict |\n|---|---|---|---|\n' + res.join('\n') + '\n')
console.log('| test | attendu | mesuré | verdict |\n|---|---|---|---|\n' + res.join('\n'))
process.exit(res.some((r) => r.endsWith('KO |')) ? 1 : 0)
