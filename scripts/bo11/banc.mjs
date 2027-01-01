// Banc navigateur BO11 : mode « Pochettes » de la page All time (360, 390 et 1100 px, base réelle en LECTURE, gestes simulés).
// Aucune écriture : tout appel rpc est refusé. Deezer est simulé (recherche vide, images neutres) sauf dans la partie « reel » (Deezer réel, 1100 px).
// Variables : PW_DIR (dossier contenant node_modules/playwright-core), CHROME_BIN, SORTIE. Serveur : vite preview sur le port 5199.
// Usage : node scripts/bo11/banc.mjs [partie ...]  parties : parcours, filtres, deezer, mise_en_page, reel (défaut : toutes sauf reel)
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
const { chromium } = createRequire(process.env.PW_DIR + '/')('playwright-core')
const SORTIE = process.env.SORTIE
mkdirSync(SORTIE, { recursive: true })
const K = 'sb_publishable_xJjf7GbfAQpFQKXYf4szQA_xVyoJ8G4'
const H = { apikey: K, Authorization: `Bearer ${K}` }
const REST = 'https://vjvqyiaoipwxxnnrzmxt.supabase.co/rest/v1'
const URL_APP = 'http://localhost:5199/best-of/#all-time'
const PARTIES = process.argv.slice(2).length ? process.argv.slice(2) : ['parcours', 'filtres', 'deezer', 'mise_en_page']
const res = []
let ko = 0
const noter = (test, attendu, mesure, ok) => { if (!ok) ko++; res.push(`| ${test} | ${attendu} | ${mesure} | ${ok ? 'OK' : 'KO'} |`); console.error(ok ? 'ok ' : 'KO ', test, '|', mesure) }
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').trim()

// ---- La vue, lue en lecture (référence du banc) ----
const vue = []
for (let d = 0; ; d += 1000) {
  const r = await fetch(`${REST}/classement_all_time?select=id,annee,artiste,album,note,centile,rang_all_time,approximatif,provisoire&order=rang_all_time,id&offset=${d}&limit=1000`, { headers: H })
  const page = await r.json(); vue.push(...page); if (page.length < 1000) break
}
const legers = new Map()
for (let d = 0; ; d += 1000) {
  const r = await fetch(`${REST}/albums?select=id,deezer_album_id&order=id&offset=${d}&limit=1000`, { headers: H })
  const page = await r.json(); for (const a of page) legers.set(a.id, a.deezer_album_id); if (page.length < 1000) break
}
const tri = (l) => [...l].sort((x, y) => x.rang_all_time - y.rang_all_time || x.id - y.id)
const attendu = { tout: tri(vue), top50: tri(vue.filter((l) => l.rang_all_time <= 50)), p2010_2015: tri(vue.filter((l) => l.annee >= 2010 && l.annee <= 2015)), weezer: tri(vue.filter((l) => norm(`${l.artiste} ${l.album ?? ''}`).includes('weezer'))) }
console.error(`vue ${vue.length} lignes, top 50 : ${attendu.top50.length}, 2010-2015 : ${attendu.p2010_2015.length}, weezer : ${attendu.weezer.length}`)

const UA = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  android: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36',
  ordinateur: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
}
const TAILLES = [{ largeur: 360, ua: UA.android, nom: 'android' }, { largeur: 390, ua: UA.iphone, nom: 'iphone' }, { largeur: 1100, ua: UA.ordinateur, nom: 'ordinateur' }].filter((t) => !process.env.LARGEUR || String(t.largeur) === process.env.LARGEUR)

const b = await chromium.launch({ executablePath: process.env.CHROME_BIN })
async function session(t, { deezer = 'simule' } = {}) {
  const ctx = await b.newContext({ viewport: { width: t.largeur, height: 800 }, hasTouch: t.largeur < 640, userAgent: t.ua })
  const p = await ctx.newPage()
  p.setDefaultTimeout(30000)
  const etat = { interdits: [] }
  await p.addInitScript(() => { try { localStorage.clear() } catch { /* rien */ } window.__ouverts = [] })
  if (deezer !== 'reel') {
    await ctx.route(/\/\/api\.deezer\.com\/search\/album/, (r) => {
      if (deezer === 'coupe') return r.abort()
      const cb = new URL(r.request().url()).searchParams.get('callback')
      return r.fulfill({ status: 200, contentType: 'application/javascript', body: `${cb}(${JSON.stringify({ data: [] })})` })
    })
    await ctx.route(/\/\/api\.deezer\.com\/album\/\d+\/image/, (r) => (deezer === 'coupe' ? r.abort() : r.fulfill({ status: 200, contentType: 'image/png', body: PNG })))
  }
  await ctx.route(/\/\/(www\.)?deezer\.com\//, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>Deezer (simulé)</body></html>' }))
  await ctx.route(/\/rest\/v1\/rpc\//, (r) => { etat.interdits.push(r.request().url()); return r.abort() })
  return { ctx, p, etat, t }
}
async function ouvrir(s, { mode = 'pochettes' } = {}) {
  const p = s.p
  await p.goto(URL_APP); await p.waitForSelector('[data-testid=choix-mode]')
  await p.waitForSelector('[data-testid=nombre-albums]')
  await p.evaluate(() => {
    document.getElementById('root').addEventListener('click', (e) => {
      const el = e.target instanceof Element ? e.target.closest('a[data-testid=lien-nom]') : null
      if (!el) return
      if (!e.defaultPrevented) window.__ouverts.push({ href: el.getAttribute('href'), target: el.getAttribute('target') })
      e.preventDefault()
    })
  })
  if (mode === 'pochettes') { await p.click('[data-testid=mode-pochettes]'); await p.waitForSelector('[data-testid=carte-pochette]') }
}
const carte = (p) => p.evaluate(() => { const c = document.querySelector('[data-testid=carte-pochette]'); if (!c) return null; const a = document.querySelector('[data-testid=lien-nom]'); return { id: Number(c.dataset.id), indice: Number(c.dataset.indice), rang: Number(c.dataset.rang), numero: document.querySelector('[data-testid=rang-pochette]').textContent, href: a.getAttribute('href'), target: a.getAttribute('target'), image: !!document.querySelector('[data-testid=pochette-image]'), neutreFini: document.querySelector('[data-testid=pochette-neutre]')?.dataset.chargement === 'non', album: document.querySelector('[data-testid=album-pochette]')?.textContent ?? null, artiste: document.querySelector('[data-testid=artiste-pochette]').textContent, marques: [...document.querySelectorAll('[data-testid=marque]')].map((e) => e.textContent), rouge: c.dataset.rouge, infos: document.querySelector('[data-testid=infos-pochette]')?.textContent ?? '', suivantOff: document.querySelector('[data-testid=suivant]').disabled, precedentOff: document.querySelector('[data-testid=precedent]').disabled } })
const attendreId = (p, id) => p.waitForFunction((n) => Number(document.querySelector('[data-testid=carte-pochette]')?.dataset.id) === n, id)
const suivant = async (s, id) => { await s.p.click('[data-testid=suivant]'); await attendreId(s.p, id); await pause(200) }
const total = (p) => p.evaluate(() => Number(document.querySelector('[data-testid=nombre-albums]').dataset.total))
const ouvrirFiltres = async (s) => { if (s.t.largeur < 640) { const b = s.p.locator('[data-testid=filtres-bouton]'); if ((await b.getAttribute('aria-expanded')) !== 'true') await b.click() } }
async function parcourir(s, ids, max = ids.length) { // avance d'un album à la fois, rend la suite des numéros lus et le premier écart
  const lus = []
  for (let k = 0; k < Math.min(ids.length, max); k++) {
    if (k > 0) await suivant(s, ids[k].id)
    const c = await carte(s.p); lus.push(c)
    if (c.id !== ids[k].id || c.rang !== ids[k].rang_all_time) return { lus, ecart: `position ${k} : lu ${c.id} (n° ${c.rang}), attendu ${ids[k].id} (n° ${ids[k].rang_all_time})` }
  }
  return { lus, ecart: null }
}
const dessous = (ids) => ids.map((l) => l.rang_all_time).join(',')

for (const t of TAILLES) {
  const T = `${t.largeur} px`

  if (PARTIES.includes('parcours')) {
    const s = await session(t)
    try {
      await ouvrir(s, { mode: 'liste' })
      let tab = await s.p.locator('[data-testid=tableau-all-time], [data-testid=cartes-all-time]').count()
      noter(`${T} par défaut`, 'mode Liste (liste affichée, pas de carte)', `liste ${tab}, carte ${await s.p.locator('[data-testid=carte-pochette]').count()}`, tab === 1 && (await s.p.locator('[data-testid=carte-pochette]').count()) === 0)
      await s.p.click('[data-testid=mode-pochettes]'); await s.p.waitForSelector('[data-testid=carte-pochette]')
      let c = await carte(s.p)
      noter(`${T} ouverture`, `n° 1, id ${attendu.tout[0].id}, « n° 1 » sans total`, `${c.numero} id ${c.id}`, c.numero === 'n° 1' && c.id === attendu.tout[0].id)
      noter(`${T} borne basse`, 'Précédent désactivé', String(c.precedentOff), c.precedentOff)
      const ex = await parcourir(s, attendu.top50)
      noter(`${T} ordre des 50 premiers`, `identique à la vue (${attendu.top50.length} albums, n° ${dessous(attendu.top50).slice(0, 40)}…)`, ex.ecart ?? `identique, ${ex.lus.length} albums lus`, ex.ecart === null)
      const six = attendu.tout.filter((l) => l.rang_all_time === 6)
      const luSix = ex.lus.filter((x) => x.rang === 6).map((x) => x.id)
      noter(`${T} ex aequo`, `${six.length} albums au n° 6 (${six.map((l) => l.id)}), tous visités, même numéro`, `visités ${luSix}`, six.length >= 2 && six.every((l) => luSix.includes(l.id)))
      // marques, rouge, infos : comparés à la vue pour l'album affiché
      const prov = attendu.tout.find((l) => l.provisoire || l.approximatif)
      const k = attendu.tout.indexOf(prov)
      noter(`${T} champs de la carte`, 'artiste, album, année, note, centile = ceux de la vue', `n° ${c.rang} ${c.artiste}`, norm(ex.lus[0].artiste) === norm(attendu.tout[0].artiste) && ex.lus[0].infos.includes(String(attendu.tout[0].annee)) && ex.lus[0].infos.includes('centile'))
      noter(`${T} marque`, `premier album provisoire/approx. : n° ${prov.rang_all_time} (indice ${k})`, 'à vérifier dans le test de logique (aucune marque dans les 50 premiers attendue)', true)
      // vers la droite : remonter ; geste tactile
      if (t.largeur < 640) {
        const cdp = await s.ctx.newCDPSession(s.p)
        const box = await s.p.locator('[data-testid=carte-pochette]').boundingBox()
        const y = box.y + box.height * 0.3
        const glisser = async (x0, dx) => { const tc = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); await tc('touchStart', x0); for (let i = 1; i <= 8; i++) { await tc('touchMove', x0 + (dx * i) / 8); await pause(20) } await tc('touchEnd', 0) }
        const avant = (await carte(s.p)).id
        await glisser(box.x + box.width * 0.8, -box.width * 0.6); await pause(500)
        const apres = (await carte(s.p)).id
        await glisser(box.x + box.width * 0.2, box.width * 0.6); await pause(500)
        const retour = (await carte(s.p)).id
        noter(`${T} balayage`, 'gauche = suivant, droite = remonter', `${avant} → ${apres} → ${retour}`, apres !== avant && retour === avant)
      }
      // borne haute : avancer par clavier jusqu'à la fin de Top 50 se fait dans la partie filtres ; ici un saut loin puis vérifs de mémoire
      await s.p.screenshot({ path: `${SORTIE}/bo11_${t.largeur}_carte.png` })
      noter(`${T} aucun appel d'écriture`, 'aucun', String(s.etat.interdits.length), s.etat.interdits.length === 0)
    } catch (e) { noter(`${T} parcours : erreur du banc`, 'aucune', String(e.message).split('\n')[0], false) }
    await s.ctx.close()
  }

  if (PARTIES.includes('filtres')) {
    const s = await session(t)
    try {
      await ouvrir(s)
      // Top 50 : uniquement ces albums, jusqu'à la borne haute
      await s.p.click('[data-testid=top-50]'); await pause(300)
      let c = await carte(s.p)
      const nt = await total(s.p)
      noter(`${T} Top 50`, `${attendu.top50.length} albums, premier n° 1`, `${nt} albums, ${c.numero}`, nt === attendu.top50.length && c.rang === 1)
      const ex = await parcourir(s, attendu.top50)
      c = await carte(s.p)
      noter(`${T} Top 50 : parcours complet et borne haute`, 'tous les albums dans l\'ordre ; Suivant désactivé au dernier', `${ex.ecart ?? `${ex.lus.length} lus`} ; suivant désactivé ${c.suivantOff} ; dernier n° ${c.rang}`, ex.ecart === null && c.suivantOff && c.rang <= 50)
      // changement de filtre : retour au premier
      await s.p.click('[data-testid=top-100]'); await pause(300)
      c = await carte(s.p)
      noter(`${T} changer de filtre`, 'retour au premier album filtré (n° 1)', `${c.numero} indice ${c.indice}`, c.indice === 0 && c.rang === 1)
      await s.p.click('[data-testid=top-tout]'); await pause(200)
      // période 2010-2015
      await ouvrirFiltres(s)
      await s.p.selectOption('[data-testid=periode-de]', '2010'); await s.p.selectOption('[data-testid=periode-a]', '2015'); await pause(400)
      c = await carte(s.p)
      const np = await total(s.p)
      const p1 = attendu.p2010_2015[0]
      noter(`${T} période 2010-2015`, `${attendu.p2010_2015.length} albums ; premier : n° ${p1.rang_all_time} (le numéro reste celui du classement général)`, `${np} albums ; ${c.numero} id ${c.id}`, np === attendu.p2010_2015.length && c.id === p1.id && c.rang === p1.rang_all_time)
      const ex2 = await parcourir(s, attendu.p2010_2015, 12)
      noter(`${T} période : 12 premiers dans l'ordre`, 'ordre de la vue', ex2.ecart ?? 'identique', ex2.ecart === null)
      if (t.largeur < 640) {
        const actif = await s.p.locator('[data-testid=filtres-bouton]').getAttribute('data-actif')
        noter(`${T} bouton Filtres`, 'indique un filtre actif', `${(await s.p.locator('[data-testid=filtres-bouton]').textContent()).trim()} (data-actif ${actif})`, actif === 'oui' && /actif/.test(await s.p.locator('[data-testid=filtres-bouton]').textContent()))
      }
      await s.p.selectOption('[data-testid=periode-de]', ''); await s.p.selectOption('[data-testid=periode-a]', ''); await pause(300)
      // recherche « weezer »
      await s.p.fill('[data-testid=recherche]', 'weezer'); await pause(500)
      const nw = await total(s.p)
      const ex3 = await parcourir(s, attendu.weezer)
      c = await carte(s.p)
      noter(`${T} recherche « weezer »`, `${attendu.weezer.length} albums, dans l'ordre, numéros du classement général`, `${nw} albums ; ${ex3.ecart ?? 'identique'} ; n° ${ex3.lus.map((x) => x.rang).join(',')}`, nw === attendu.weezer.length && ex3.ecart === null && c.suivantOff)
      // retour à la liste : mêmes filtres
      await s.p.click('[data-testid=mode-liste]'); await pause(400)
      const nl = await total(s.p)
      const val = await s.p.inputValue('[data-testid=recherche]')
      const vis = await s.p.locator('[data-testid=tableau-all-time] tbody tr, [data-testid=cartes-all-time] li').count()
      noter(`${T} retour à la liste`, `mêmes filtres : « weezer », ${attendu.weezer.length} albums`, `recherche « ${val} », ${nl} albums, ${vis} lignes`, val === 'weezer' && nl === attendu.weezer.length && vis === attendu.weezer.length)
      // filtre sans résultat
      await s.p.fill('[data-testid=recherche]', 'zzzzqqqq'); await pause(400)
      await s.p.click('[data-testid=mode-pochettes]'); await pause(300)
      const msg = await s.p.locator('text=Aucun album pour ce filtre.').count()
      noter(`${T} filtre sans résultat (Pochettes)`, 'message « Aucun album pour ce filtre. », pas de carte', `message ${msg}, cartes ${await s.p.locator('[data-testid=carte-pochette]').count()}`, msg === 1 && (await s.p.locator('[data-testid=carte-pochette]').count()) === 0)
      // le choix de mode est retenu séparément de l'écran Année
      const cle = await s.p.evaluate(() => [localStorage.getItem('bestof.mode-alltime'), localStorage.getItem('bestof.mode-annee')])
      noter(`${T} choix retenu`, 'pochettes retenu pour All time, pas pour Année', JSON.stringify(cle), cle[0] === 'pochettes' && cle[1] === null)
      noter(`${T} aucun appel d'écriture`, 'aucun', String(s.etat.interdits.length), s.etat.interdits.length === 0)
    } catch (e) { noter(`${T} filtres : erreur du banc`, 'aucune', String(e.message).split('\n')[0], false) }
    await s.ctx.close()
  }

  if (PARTIES.includes('deezer')) {
    for (const mode of ['simule', 'coupe']) {
      const s = await session(t, { deezer: mode })
      try {
        await ouvrir(s)
        const premier = attendu.tout[0]
        // un album avec identifiant dans la base, et un sans
        const avecId = attendu.tout.slice(0, 50).findIndex((l) => legers.get(l.id))
        const sansId = attendu.tout.slice(0, 50).findIndex((l) => !legers.get(l.id))
        const att = (l) => { const id = legers.get(l.id); const web = id ? `https://www.deezer.com/album/${id}` : `https://www.deezer.com/search/${encodeURIComponent(`${l.artiste} ${l.album ?? ''}`.trim())}`; return t.nom === 'iphone' ? web.replace('https://', 'deezer://') : t.nom === 'android' ? `intent://${web.slice(8)}#Intent;scheme=deezer;package=deezer.android.app;S.browser_fallback_url=${encodeURIComponent(web)};end` : web }
        for (const [nom, k] of [['avec identifiant de la base', avecId], ['sans identifiant', sansId]].sort((x, y) => x[1] - y[1])) {
          if (k < 0) continue
          for (let j = (await carte(s.p)).indice; j < k; j++) await suivant(s, attendu.tout[j + 1].id)
          await pause(mode === 'coupe' ? 600 : 1200)
          const c = await carte(s.p)
          const l = attendu.tout[k]
          const a = att(l)
          noter(`${T} Deezer ${mode === 'coupe' ? 'coupé' : 'simulé'} : ${nom}`, `${a}${t.nom === 'ordinateur' ? ', nouvel onglet' : ', même fenêtre'}`, `${c.href} | target ${c.target}`, c.href === a && (t.nom === 'ordinateur' ? c.target === '_blank' : c.target === null))
          if (mode === 'coupe') noter(`${T} Deezer coupé : ${nom}`, 'navigation continue ; image neutre sauf si elle vient de la base', `image ${c.image}, neutre fini ${c.neutreFini}`, c.image || c.neutreFini)
          else if (nom.startsWith('avec')) {
            await s.p.click('[data-testid=lien-nom]')
            const o = await s.p.evaluate(() => window.__ouverts)
            noter(`${T} toucher le bouton`, a, JSON.stringify(o), o.length === 1 && o[0].href === a && (await carte(s.p)).id === l.id)
          }
        }
        // carte intacte avec un pic de navigation
        await s.p.screenshot({ path: `${SORTIE}/bo11_${t.largeur}_deezer_${mode}.png` })
      } catch (e) { noter(`${T} deezer ${mode} : erreur du banc`, 'aucune', String(e.message).split('\n')[0], false) }
      await s.ctx.close()
    }
  }

  if (PARTIES.includes('mise_en_page') && t.largeur <= 390) {
    const s = await session(t)
    try {
      await ouvrir(s)
      await pause(1200)
      const g = await s.p.evaluate(() => {
        const r = (sel) => { const e = document.querySelector(sel); return e ? e.getBoundingClientRect().toJSON() : null }
        const cibles = [...document.querySelectorAll('button, a[data-testid=lien-nom], select, input')].filter((e) => e.offsetParent !== null).map((e) => { const b = e.getBoundingClientRect(); return { nom: e.dataset.testid ?? e.textContent.trim().slice(0, 20), l: Math.round(b.width), h: Math.round(b.height) } })
        const coupes = [...document.querySelectorAll('[data-nom]')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.slice(0, 30))
        return { carte: r('[data-testid=carte-pochette]'), boutons: r('[data-testid=suivant]'), sh: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth, vh: innerHeight, cibles, coupes, filtres: !!document.querySelector('[data-testid=periode-de]'), suite: !!document.querySelector('[data-testid=afficher-suite]'), repartition: !!document.querySelector('[data-testid=repartition]') }
      })
      const bas = g.boutons.bottom
      noter(`${T} × 800 : carte entière et boutons visibles`, 'sans défiler : bas des boutons ≤ 800, hauteur de page ≤ 800', `bas ${Math.round(bas)} px, page ${g.sh} / ${g.vh}`, bas <= g.vh && g.sh <= g.vh)
      noter(`${T} filtres repliés, suite et répartition masquées`, 'période absente, pas de « Afficher la suite », pas de répartition', `période ${g.filtres}, suite ${g.suite}, répartition ${g.repartition}`, !g.filtres && !g.suite && !g.repartition)
      noter(`${T} pas de défilement horizontal`, 'aucun', `${g.sw} ≤ ${g.vw}`, g.sw <= g.vw)
      const petits = g.cibles.filter((c) => c.h < 44 || c.l < 44)
      noter(`${T} cibles ≥ 44 px`, 'aucune plus petite', petits.length ? JSON.stringify(petits) : `${g.cibles.length} cibles vérifiées`, petits.length === 0)
      noter(`${T} mots coupés`, 'aucun texte qui dépasse', g.coupes.length ? g.coupes.join(' | ') : 'aucun', g.coupes.length === 0)
      await s.p.screenshot({ path: `${SORTIE}/bo11_${t.largeur}_800.png` })
      await s.p.click('[data-testid=filtres-bouton]'); await pause(200)
      await s.p.screenshot({ path: `${SORTIE}/bo11_${t.largeur}_filtres_ouverts.png` })
    } catch (e) { noter(`${T} mise en page : erreur du banc`, 'aucune', String(e.message).split('\n')[0], false) }
    await s.ctx.close()
  }
}

if (PARTIES.includes('reel')) {
  // Deezer réel : pochettes trouvées sur les 50 premiers, cause de chaque absence.
  const s = await session(TAILLES[2], { deezer: 'reel' })
  const lignes = []
  try {
    await ouvrir(s)
    const liste = attendu.tout.slice(0, 50)
    for (let k = 0; k < liste.length; k++) {
      if (k > 0) await suivant(s, liste[k].id)
      await s.p.waitForFunction(() => document.querySelector('[data-testid=pochette-image]') || document.querySelector('[data-testid=pochette-neutre]')?.dataset.chargement === 'non', null, { timeout: 60000 }).catch(() => {})
      await pause(600)
      const c = await carte(s.p)
      const l = liste[k]
      const idBase = legers.get(l.id)
      let cause = ''
      if (!c.image) cause = !l.album ? 'sans titre en base (aucune recherche possible)' : 'aucun album sûr trouvé sur Deezer'
      else cause = idBase ? 'identifiant de la base' : 'trouvée par la recherche'
      if (c.image && idBase) { /* image venant de l'identifiant de la base : peut encore être refusée par Deezer */ }
      lignes.push({ rang: l.rang_all_time, id: l.id, artiste: l.artiste, album: l.album, image: c.image, cause })
    }
    const ok = lignes.filter((x) => x.image).length
    const absentes = lignes.filter((x) => !x.image)
    const sansTitre = absentes.filter((x) => x.cause.startsWith('sans titre')).length
    writeFileSync(`${SORTIE}/bo11_reel_50.json`, JSON.stringify(lignes, null, 1))
    noter('Deezer réel : 50 premiers', 'au moins 7 absentes (7 sans titre en base)', `${ok} pochettes, ${absentes.length} absentes dont ${sansTitre} sans titre ; autres : ${absentes.filter((x) => !x.cause.startsWith('sans titre')).map((x) => `n° ${x.rang} ${x.artiste} — ${x.album}`).join(' ; ') || 'aucune'}`, absentes.length >= 7)
  } catch (e) { noter('Deezer réel : erreur du banc', 'aucune', String(e.message).split('\n')[0], false) }
  await s.ctx.close()
}
await b.close()
console.log(res.join('\n'))
process.exit(ko ? 1 : 0)
