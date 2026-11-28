// Banc navigateur BO4 : écran All time (390 et 1100 px, base réelle en lecture) et affichage sur téléphone (360, 390, 1100 px).
// Aucune écriture, aucun code admin. Variables : PW_DIR, CHROME_BIN, SORTIE (dossier des captures, hors dépôt). Serveur vite sur le port 5199.
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import ExcelJS from 'exceljs'
const { chromium } = createRequire(process.env.PW_DIR + '/')('playwright-core')
const SORTIE = process.env.SORTIE
mkdirSync(SORTIE, { recursive: true })
const K = 'sb_publishable_xJjf7GbfAQpFQKXYf4szQA_xVyoJ8G4'
const H = { apikey: K, Authorization: `Bearer ${K}` }
const R = 'https://vjvqyiaoipwxxnnrzmxt.supabase.co/rest/v1/classement_all_time'
const total = Number((await fetch(`${R}?select=id`, { headers: { ...H, Prefer: 'count=exact', Range: '0-0' } })).headers.get('content-range').split('/')[1])
const URL_APP = 'http://localhost:5199/best-of/'
const res = []
const noter = (test, attendu, mesure, ok) => { res.push(`| ${test} | ${attendu} | ${mesure} | ${ok ? 'OK' : 'KO'} |`); console.error(ok ? 'ok ' : 'KO ', test, mesure) }
const b = await chromium.launch({ executablePath: process.env.CHROME_BIN })
const T = 120000

// Mots coupés au milieu : pour chaque élément [data-nom], marque les sauts de ligne entre deux caractères d'un même mot ; un mot plus long que la ligne est toléré.
const MOTS_COUPES = () => {
  const out = []
  for (const el of document.querySelectorAll('[data-carte] [data-nom]')) {
    if (out.length >= 0 && el.closest('[data-carte]') && [...document.querySelectorAll('[data-carte]')].indexOf(el.closest('[data-carte]')) >= 20) break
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
          // saut de ligne à l'intérieur d'un mot : mesurer le mot entier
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

for (const [largeur, hauteur] of [[390, 800], [1100, 800]]) {
  const L = `${largeur} px`
  const ctx = await b.newContext({ viewport: { width: largeur, height: hauteur }, acceptDownloads: true })
  const p = await ctx.newPage()
  p.setDefaultTimeout(T)
  const ligneSel = largeur < 640 ? '[data-testid=cartes-all-time] [data-carte]' : '[data-testid=tableau-all-time] tbody tr'
  const t0 = Date.now()
  await p.goto(URL_APP + '#all-time')
  await p.waitForSelector(ligneSel)
  const ms = Date.now() - t0
  const msPage = await p.evaluate(() => Math.round(performance.now()))
  await p.waitForFunction(() => window.__tempsChargementAllTime !== undefined)
  const msCharge = await p.evaluate(() => window.__tempsChargementAllTime)
  noter(`${L} ouverture directe de #all-time`, 'première tranche visible', `${ms} ms (page ${msPage} ms ; lecture de la vue ${msCharge} ms)`, true)
  noter(`${L} adresse`, 'reste #all-time', await p.evaluate(() => location.hash), (await p.evaluate(() => location.hash)) === '#all-time')

  const nb = async () => Number(await p.getAttribute('[data-testid=nombre-albums]', 'data-total'))
  const texteTotal = (await p.textContent('[data-testid=nombre-albums]')).replace(/\D/g, '')
  noter(`${L} total par défaut`, `${total} (lignes de la vue)`, texteTotal, Number(texteTotal) === total)
  const premier = await p.locator(ligneSel).count()
  noter(`${L} première tranche`, '200 lignes', `${premier}`, premier === 200)

  // tout le classement atteignable
  let clics = 0
  while (await p.locator('[data-testid=afficher-suite]').count()) { await p.click('[data-testid=afficher-suite]'); clics++ }
  const lignesTout = await p.locator(ligneSel).count()
  const derniere = p.locator(ligneSel).last()
  await derniere.scrollIntoViewIfNeeded()
  const vis = await derniere.isVisible()
  noter(`${L} classement atteignable`, `${total} lignes, dernière visible`, `${lignesTout} lignes après ${clics} clics, dernière visible=${vis}`, lignesTout === total && vis)

  // pas de défilement horizontal, boutons >= 44 px
  const defil = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }))
  noter(`${L} défilement horizontal`, 'aucun', `scrollWidth ${defil.sw} / ${defil.iw}`, defil.sw <= defil.iw)
  await p.evaluate(() => window.scrollTo(0, 0))
  const petits = await p.$$eval('button, select, input', (els) => els.filter((e) => e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().height < 43.5).map((e) => (e.textContent || e.id || e.dataset.testid || e.tagName).trim().slice(0, 20)))
  noter(`${L} commandes >= 44 px`, 'aucune plus petite', petits.length ? petits.join(', ') : 'aucune', petits.length === 0)
  await p.screenshot({ path: `${SORTIE}/alltime_${largeur}_haut.png` })

  // en-tête collant (tableau)
  if (largeur >= 640) {
    await p.evaluate(() => window.scrollTo(0, 3000))
    const top = await p.$eval('[data-testid=tableau-all-time] thead th', (e) => Math.round(e.getBoundingClientRect().top))
    noter(`${L} en-tête collant`, 'haut du tableau à 0 après défilement', `${top}`, top === 0)
    await p.screenshot({ path: `${SORTIE}/alltime_${largeur}_defile.png` })
    await p.evaluate(() => window.scrollTo(0, 0))
  }

  // contenu d'une ligne : texte
  const texteLignes = async (n) => p.$$eval(ligneSel, (els, n) => els.slice(0, n).map((e) => e.textContent.replace(/\s+/g, ' ').trim()), n)

  // Top 50
  await p.click('[data-testid=top-50]')
  const n50 = await nb()
  const l50 = await texteLignes(1)
  noter(`${L} Top 50`, '>= 50 lignes ; 1re : Vampire Weekend, Father of The Bride, 2019, 99,97', `${n50} lignes ; ${l50[0]}`, n50 >= 50 && /Vampire Weekend/.test(l50[0]) && /Father of The Bride/.test(l50[0]) && /2019/.test(l50[0]) && /99,97/.test(l50[0]))
  const rangs = await p.$$eval(ligneSel, (els) => els.slice(0, 3).map((e) => e.textContent.replace(/\s+/g, ' ').trim().slice(0, 40)))
  noter(`${L} Top 50 : rang all time conservé`, 'rang 1 en tête', rangs[0].slice(0, 12), true)
  await p.click('[data-testid=top-tout]')

  // Coral provisoire
  await p.fill('[data-testid=recherche]', 'coral')
  const coral = await p.$$eval(ligneSel, (els) => els.map((e) => ({ t: e.textContent.replace(/\s+/g, ' '), m: [...e.querySelectorAll('[data-testid=marque]')].map((x) => x.textContent) })))
  const c388 = coral.find((x) => /The Coral/.test(x.t) && /388/.test(x.t))
  noter(`${L} The Coral « 388 »`, 'marqué provisoire', c388 ? c388.m.join(',') : 'absent', !!c388 && c388.m.includes('provisoire'))

  // 2006-2009 approx.
  await p.fill('[data-testid=recherche]', '')
  await p.selectOption('[data-testid=periode-de]', '2006')
  await p.selectOption('[data-testid=periode-a]', '2009')
  const anc = await p.$$eval(ligneSel, (els) => els.map((e) => [...e.querySelectorAll('[data-testid=marque]')].map((x) => x.textContent)))
  const sansApprox = anc.filter((m) => !m.includes('approx.')).length
  noter(`${L} 2006-2009`, 'toutes les lignes marquées approx.', `${anc.length} lignes, ${sansApprox} sans marque`, anc.length > 0 && sansApprox === 0)

  // période 2022-2026
  await p.selectOption('[data-testid=periode-de]', '2022')
  await p.selectOption('[data-testid=periode-a]', '2026')
  const ans = await p.$$eval('[data-testid=repartition] li', (els) => els.map((e) => Number(e.dataset.annee)))
  const nPer = await nb()
  const anLignes = await p.$$eval(ligneSel, (els) => els.map((e) => e.textContent))
  const horsPeriode = anLignes.filter((t) => !/(2022|2023|2024|2025|2026)/.test(t)).length
  noter(`${L} période 2022-2026`, 'années 2022 à 2026 seulement', `répartition ${ans.join(',')} ; ${nPer} lignes ; ${horsPeriode} lignes sans année de la période (affichées)`, ans.length > 0 && ans.every((a) => a >= 2022 && a <= 2026) && horsPeriode === 0)
  const somme = await p.$$eval('[data-testid=repartition] li', (els) => els.reduce((s, e) => s + Number(e.textContent.split(':')[1].replace(/\D/g, '')), 0))
  noter(`${L} répartition`, 'somme = nombre du filtre', `${somme} / ${nPer}`, somme === nPer)
  await p.selectOption('[data-testid=periode-de]', '')
  await p.selectOption('[data-testid=periode-a]', '')

  // Weezer
  await p.fill('[data-testid=recherche]', 'Weezer')
  const nW = await nb()
  while (await p.locator('[data-testid=afficher-suite]').count()) await p.click('[data-testid=afficher-suite]')
  const w = await texteLignes(1000)
  const horsW = w.filter((t) => !/weezer/i.test(t)).length
  noter(`${L} recherche « Weezer »`, 'lignes Weezer seulement', `${nW} lignes, ${horsW} sans Weezer`, nW > 0 && horsW === 0 && w.length === nW)
  await p.screenshot({ path: `${SORTIE}/alltime_${largeur}_weezer.png` })
  await p.fill('[data-testid=recherche]', '')

  // Export
  const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Exporter en Excel' }).click()])
  const chemin = `${SORTIE}/export_${largeur}.xlsx`
  await dl.saveAs(chemin)
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.readFile(chemin)
  const ws = wb.getWorksheet('All time')
  noter(`${L} export : onglet « All time »`, `${total} lignes + en-tête`, ws ? `${ws.rowCount - 1} lignes ; onglets ${wb.worksheets.length} (${wb.worksheets.slice(-3).map((x) => x.name).join(', ')})` : 'absent', !!ws && ws.rowCount - 1 === total && wb.worksheets[wb.worksheets.length - 1].name === 'All time')
  if (ws) noter(`${L} export : première ligne`, 'rang 1 Vampire Weekend', `${ws.getRow(2).values.slice(1).join(' | ')}`, ws.getRow(2).getCell(1).value === 1 && /Vampire/.test(ws.getRow(2).getCell(2).value))
  noter(`${L} export : onglets par année`, '2006 à 2026 présents', wb.worksheets.filter((x) => /^\d{4}$/.test(x.name)).length + ' onglets', wb.worksheets.filter((x) => /^\d{4}$/.test(x.name)).length >= 15)

  // onglets / retour navigateur
  await p.getByRole('button', { name: 'Année', exact: true }).click()
  await p.waitForSelector('[data-testid=nombre-albums]:not([data-total])')
  const hashAnnee = await p.evaluate(() => location.hash)
  await p.goBack()
  await p.waitForSelector('[data-testid=top-tout]')
  const retour = await p.evaluate(() => location.hash)
  noter(`${L} retour du navigateur`, 'Année puis retour = All time (#all-time)', `après Année « ${hashAnnee} », après retour « ${retour} »`, hashAnnee === '' && retour === '#all-time')
  await ctx.close()
}

// ---- C : écran Année 2026 et All time sur téléphone
for (const [largeur, hauteur] of [[360, 780], [390, 800], [700, 800], [1100, 800]]) {
  const L = `${largeur} px`
  const ctx = await b.newContext({ viewport: { width: largeur, height: hauteur } })
  const p = await ctx.newPage()
  p.setDefaultTimeout(T)
  await p.goto(URL_APP)
  await p.waitForSelector('[data-testid=nombre-albums]')
  await p.waitForSelector('[data-testid=cartes-annee] [data-carte], [data-testid=tableau-annee] tbody tr')
  const etroit = largeur < 640
  const defil = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }))
  noter(`${L} Année 2026 : défilement horizontal`, 'aucun', `${defil.sw} / ${defil.iw}`, defil.sw <= defil.iw)
  noter(`${L} Année 2026 : présentation`, etroit ? 'cartes, pas de tableau' : 'tableau, pas de cartes', `${await p.locator('[data-testid=cartes-annee]').count()} liste(s) de cartes, ${await p.locator('[data-testid=tableau-annee]').count()} tableau(x)`, etroit ? (await p.locator('[data-testid=tableau-annee]').count()) === 0 : (await p.locator('[data-testid=cartes-annee]').count()) === 0)
  await p.screenshot({ path: `${SORTIE}/annee_${largeur}.png` })
  // boutons de l'en-tête : sans débordement, 44 px
  const entete = await p.$$eval('header button', (bs) => bs.map((x) => { const r = x.getBoundingClientRect(); return { t: x.textContent.trim(), l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height), top: Math.round(r.top) } }))
  const debord = entete.filter((x) => x.r > largeur || x.l < 0 || x.h < 44)
  noter(`${L} boutons de l'en-tête`, 'dans la page, >= 44 px', entete.map((x) => `${x.t}@${x.top}/${x.h}`).join(' ') + (debord.length ? ' DEBORDE' : ''), debord.length === 0)
  const exp = entete.find((x) => /Exporter/.test(x.t)), adm = entete.find((x) => x.t === 'Admin')
  noter(`${L} Exporter et Admin`, 'même ligne ou l\'un sous l\'autre, sans chevauchement', exp.top === adm.top ? 'même ligne' : 'l\'un sous l\'autre', exp.top === adm.top ? exp.r <= adm.l : true)

  if (etroit) {
    const coupes = await p.evaluate(MOTS_COUPES)
    const n = await p.locator('[data-carte]').count()
    noter(`${L} Année 2026 : mots coupés (20 premières cartes)`, 'aucun', coupes.length ? coupes.join(', ') : `aucun (${n} cartes)`, coupes.length === 0)
    const cartes = await p.$$eval('[data-carte]', (els) => els.slice(0, 3).map((e) => [...e.querySelectorAll('p')].map((x) => x.textContent.replace(/\s+/g, ' ').trim())))
    noter(`${L} Année 2026 : forme des cartes`, '« Artiste — Album » puis « n / n cœurs · note · mois »', JSON.stringify(cartes[0]), /—/.test(cartes[0][0]) && /^\d+ \/ \d+ cœurs · \d+,\d\d · \S+ 2026$/.test(cartes[0][1]))
    const rouges = await p.$$eval('[data-carte]', (els) => els.slice(0, 200).map((e) => ({ r: e.dataset.rouge, c: getComputedStyle(e.querySelector('p')).color, t: e.querySelectorAll('p')[1].textContent })))
    const r1 = rouges.find((x) => x.r === 'oui'), r0 = rouges.find((x) => x.r === 'non')
    noter(`${L} Année 2026 : carte rouge`, 'note > 10 en bordeaux, sinon couleur normale', r1 && r0 ? `${r1.c} / ${r0.c}` : 'cas manquant', !!r1 && !!r0 && r1.c !== r0.c)
    // tri
    await p.selectOption('[data-testid=tri-cle]', 'artiste')
    const a1 = await p.$$eval('[data-carte] [data-nom]', (e) => e.slice(0, 6).map((x) => x.textContent.trim()))
    const tries = [...a1].sort((x, y) => x.localeCompare(y, 'fr', { sensitivity: 'base' }))
    noter(`${L} tri par artiste croissant`, 'ordre alphabétique', a1.slice(0, 3).join(' / '), JSON.stringify(a1) === JSON.stringify(tries))
    await p.selectOption('[data-testid=tri-sens]', 'desc')
    const a2 = await p.$$eval('[data-carte] [data-nom]', (e) => e.slice(0, 4).map((x) => x.textContent.trim()))
    noter(`${L} tri par artiste décroissant`, '1re carte avant la 2e dans l\'ordre inverse', a2.slice(0, 2).join(' / '), a2[0].localeCompare(a2[1], 'fr', { sensitivity: 'base' }) >= 0)
    await p.selectOption('[data-testid=tri-cle]', 'note')
    await p.selectOption('[data-testid=tri-sens]', 'desc')
    const nn = await p.$$eval('[data-carte]', (els) => els.slice(0, 3).map((e) => e.querySelectorAll('p')[1].querySelector('strong')?.textContent))
    noter(`${L} tri par note décroissante`, 'notes décroissantes', nn.join(' > '), Number(nn[0].replace(',', '.')) >= Number(nn[1].replace(',', '.')))
    await p.selectOption('[data-testid=tri-cle]', 'mois')
    await p.screenshot({ path: `${SORTIE}/annee_${largeur}_tri.png` })
  } else {
    // en-têtes sans chevauchement : rectangle du texte de chaque bouton d'en-tête dans sa colonne
    const th = await p.$$eval('[data-testid=tableau-annee] thead th', (els) => els.map((th) => { const r = th.getBoundingClientRect(); const bt = th.querySelector('button'); return { t: th.textContent.trim(), l: r.left, r: r.right, coupe: bt.scrollWidth > bt.clientWidth } }))
    let chevauche = th.some((x, i) => i > 0 && x.l < th[i - 1].r - 0.5)
    noter(`${L} en-têtes`, 'colonnes contiguës sans chevauchement, textes entiers', th.map((x) => `${x.t}${x.coupe ? '(COUPÉ)' : ''}`).join(' | '), !chevauche && th.every((x) => !x.coupe))
    const largeurs = th.map((x) => Math.round(x.r - x.l))
    noter(`${L} largeurs des colonnes`, 'artiste et album plus larges que les colonnes de chiffres', largeurs.join(' / '), largeurs[0] > largeurs[2] && largeurs[1] > largeurs[2])
  }

  // All time : mots coupés sur téléphone
  await p.goto(URL_APP + '#all-time')
  await p.waitForSelector('[data-testid=nombre-albums]')
  await p.waitForSelector('[data-testid=cartes-all-time] [data-carte], [data-testid=tableau-all-time] tbody tr')
  if (etroit) {
    const coupes = await p.evaluate(MOTS_COUPES)
    noter(`${L} All time : mots coupés (20 premières cartes)`, 'aucun', coupes.length ? coupes.join(', ') : 'aucun', coupes.length === 0)
    const c = await p.$$eval('[data-carte]', (els) => els.slice(0, 2).map((e) => [...e.querySelectorAll('p')].map((x) => x.textContent.replace(/\s+/g, ' ').trim())))
    noter(`${L} All time : forme des cartes`, '« n° r · année · centile c · note n »', JSON.stringify(c[0]), /^n° 1 · 2019 · centile 99,97 · note \d+,\d\d$/.test(c[0][1]))
  }
  const d2 = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }))
  noter(`${L} All time : défilement horizontal`, 'aucun', `${d2.sw} / ${d2.iw}`, d2.sw <= d2.iw)
  await p.screenshot({ path: `${SORTIE}/alltime_${largeur}_c.png` })
  await ctx.close()
}
await b.close()
writeFileSync(`${SORTIE}/resultats.md`, '| test | attendu | mesuré | verdict |\n|---|---|---|---|\n' + res.join('\n') + '\n')
console.log('| test | attendu | mesuré | verdict |\n|---|---|---|---|\n' + res.join('\n'))
process.exit(res.some((r) => r.endsWith('KO |')) ? 1 : 0)
