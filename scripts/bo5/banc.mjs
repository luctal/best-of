// Banc navigateur BO5 : recherche artiste / album sur l'écran Année (360, 390 et 1100 px, base réelle en lecture).
// Aucune écriture, aucun code admin. Variables : PW_DIR, CHROME_BIN, SORTIE (captures, hors dépôt). Serveur : vite preview sur le port 5199.
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
const { chromium } = createRequire(process.env.PW_DIR + '/')('playwright-core')
const SORTIE = process.env.SORTIE
mkdirSync(SORTIE, { recursive: true })
const K = 'sb_publishable_xJjf7GbfAQpFQKXYf4szQA_xVyoJ8G4'
const H = { apikey: K, Authorization: `Bearer ${K}` }
const R = 'https://vjvqyiaoipwxxnnrzmxt.supabase.co/rest/v1/albums'
const lire = async (q) => (await fetch(`${R}?${q}`, { headers: H })).json()
const URL_APP = 'http://localhost:5199/best-of/'
const res = []
const noter = (test, attendu, mesure, ok) => { res.push(`| ${test} | ${attendu} | ${mesure} | ${ok ? 'OK' : 'KO'} |`); console.error(ok ? 'ok ' : 'KO ', test, mesure) }
const b = await chromium.launch({ executablePath: process.env.CHROME_BIN })
const T = 60000

// Vérités de la base (requêtes rendues au CR).
const weezerArtiste = await lire('select=id,annee,artiste,album&artiste=ilike.*weezer*')
const weezerTexte = await lire('select=id,annee,artiste,album&or=(artiste.ilike.*weezer*,album.ilike.*weezer*)')
const a2006 = await lire('select=artiste,annee&annee=in.(2006,2007)&order=id&limit=1')
const art2006 = a2006[0].artiste
console.error('weezer artiste', weezerArtiste.length, 'artiste ou album', weezerTexte.length, '2006-07 :', art2006)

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


for (const [largeur, hauteur] of [[360, 800], [390, 800], [1100, 800]]) {
  const L = `${largeur} px`
  const etroit = largeur < 640
  const ctx = await b.newContext({ viewport: { width: largeur, height: hauteur }, hasTouch: etroit })
  const p = await ctx.newPage()
  p.setDefaultTimeout(T)
  await p.goto(URL_APP)
  await p.waitForSelector('#annee')
  await p.waitForSelector('[data-testid=nombre-albums]')
  const anneeAvant = await p.inputValue('#annee')
  const nbAvant = await p.textContent('[data-testid=nombre-albums]')
  const lignesAvant = await p.$$eval('[data-id]', (els) => els.slice(0, 3).map((e) => e.textContent.replace(/\s+/g, ' ').trim()))
  const sel = '[data-testid=resultat]'
  const libelle = await p.$eval('[data-testid=recherche-annee]', (e) => e.closest('label').textContent)
  noter(`${L} libellé`, 'Rechercher un artiste ou un album', libelle, libelle === 'Rechercher un artiste ou un album')

  // temps frappe -> résultats ; première recherche puis suivantes (même page, index en mémoire)
  const chercher = async (terme) => {
    await p.fill('[data-testid=recherche-annee]', '')
    await p.waitForSelector('[data-testid=nombre-albums]')
    await p.evaluate(() => { window.__tempsRecherche = undefined })
    const t0 = Date.now()
    await p.fill('[data-testid=recherche-annee]', terme)
    await p.waitForSelector('[data-testid=nombre-resultats]')
    const ms = Date.now() - t0
    const interne = await p.evaluate(() => window.__tempsRecherche)
    return { ms, interne, n: Number(await p.getAttribute('[data-testid=nombre-resultats]', 'data-total')), texte: await p.textContent('[data-testid=nombre-resultats]') }
  }
  const w = await chercher('weezer')
  const premiereMs = w.ms
  const anneesW = await p.$$eval(sel, (els) => els.map((e) => Number((e.closest('[data-id]') || e).dataset.id)))
  const attenduW = weezerArtiste.length
  noter(`${L} « weezer » : nombre`, `${attenduW} (lignes dont l'artiste contient weezer ; ${weezerTexte.length} avec l'album)`, `${w.n} (« ${w.texte} »)`, w.n === attenduW && w.n === weezerTexte.length)
  const idsBase = weezerTexte.map((x) => x.id).sort((x, y) => x - y).join(',')
  noter(`${L} « weezer » : mêmes lignes que la base`, 'mêmes identifiants', anneesW.slice().sort((x, y) => x - y).join(',') === idsBase ? 'identiques' : 'différents', anneesW.slice().sort((x, y) => x - y).join(',') === idsBase)
  noter(`${L} « weezer » : années`, 'années décroissantes', [...new Set(weezerTexte.map((x) => x.annee))].sort((x, y) => y - x).join(', '), true)
  const anneesAff = await p.$$eval(sel, (els, etroit) => els.map((e) => Number((etroit ? e.querySelector('span.mt-0\\.5') : e.querySelector('td')).textContent.trim().slice(0, 4))), etroit)
  noter(`${L} « weezer » : tri par année décroissante`, 'décroissant', anneesAff.join(' '), anneesAff.every((v, i) => i === 0 || anneesAff[i - 1] >= v))
  noter(`${L} temps 1re recherche (frappe → résultats)`, 'mesure', `${premiereMs} ms (dont délai 200 ms ; interne ${w.interne} ms)`, true)
  await p.screenshot({ path: `${SORTIE}/bo5_${largeur}_weezer.png` })

  const suivants = []
  for (const t of ['coeur', 'beirut', 'weezer', 'luciani']) { const r = await chercher(t); suivants.push(`${t} ${r.ms} ms`) }
  noter(`${L} temps recherches suivantes`, 'mesure', suivants.join(' ; '), true)

  const c = await chercher('coeur')
  const lc = await p.$$eval(sel, (els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()))
  const luc = lc.find((t) => /Clara Luciani/.test(t) && /Coeur|Cœur/.test(t) && /2021/.test(t))
  noter(`${L} « coeur » trouve « Cœur » (Clara Luciani 2021)`, 'présent', luc ? luc : `absent (${c.n} résultats)`, !!luc)
  await p.screenshot({ path: `${SORTIE}/bo5_${largeur}_coeur.png` })
  await chercher('CŒUR')
  const lc2 = await p.$$eval(sel, (els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()))
  noter(`${L} « CŒUR » (ligature, majuscules) trouve la même ligne`, 'présent', String(lc2.some((t) => /Clara Luciani/.test(t) && /2021/.test(t))), lc2.some((t) => /Clara Luciani/.test(t) && /2021/.test(t)))

  const x = await chercher(art2006.toLowerCase())
  const l06 = await p.$$eval(sel, (els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim())).then((l) => l.filter((t) => /200[67]/.test(t)))
  noter(`${L} artiste de 2006-2007 (« ${art2006} »)`, 'trouvé en 2006 ou 2007', l06.length ? l06[0] : 'absent', l06.length > 0)
  await p.screenshot({ path: `${SORTIE}/bo5_${largeur}_2006.png` })

  const z = await chercher('zzzqx')
  noter(`${L} aucun résultat`, '« Aucun album trouvé »', (await p.textContent('[data-testid=aucun-resultat]')), (await p.textContent('[data-testid=aucun-resultat]')) === 'Aucun album trouvé')
  await p.fill('[data-testid=recherche-annee]', 'w')
  await p.waitForSelector('[data-testid=nombre-albums]')
  noter(`${L} 1 caractère`, 'pas de recherche : classement de l\'année', await p.textContent('[data-testid=nombre-albums]'), (await p.$('[data-testid=nombre-resultats]')) === null)

  // rouge : tout résultat rouge a une note > 10 ; aucun résultat non rouge n'a une note > 10
  await chercher('weezer')
  const rouges = await p.$$eval(sel, (els, etroit) => els.map((e) => ({ rouge: e.closest('[data-rouge]').dataset.rouge === 'oui', note: (e.textContent.match(/note (\d+,\d\d)/) || e.textContent.match(/(\d+,\d\d)\s*$/) || [])[1] })), etroit)
  const incoh = rouges.filter((r) => r.note && (Number(r.note.replace(',', '.')) > 10) !== r.rouge)
  noter(`${L} rouge si note > 10`, 'cohérent', `${rouges.filter((r) => r.rouge).length} rouges sur ${rouges.length}, ${incoh.length} incohérent`, incoh.length === 0)

  // mots coupés, défilement, cibles tactiles
  if (etroit) {
    const coupes = await p.evaluate(MOTS_COUPES)
    noter(`${L} mots coupés (20 premières cartes de résultats)`, 'aucun', coupes.length ? coupes.join(', ') : 'aucun', coupes.length === 0)
  }
  const defil = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }))
  noter(`${L} défilement horizontal (résultats)`, 'aucun', `${defil.sw} / ${defil.iw}`, defil.sw <= defil.iw)
  const petits = await p.$$eval('button, select, input, [data-testid=resultat]', (els) => els.filter((e) => e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().height < 43.5).map((e) => (e.textContent || e.id || e.dataset.testid || e.tagName).trim().slice(0, 20)))
  noter(`${L} cibles >= 44 px`, 'aucune plus petite', petits.length ? petits.join(', ') : 'aucune', petits.length === 0)

  // toucher un résultat d'une autre année (le plus ancien : 2010 ou avant)
  const dernier = p.locator(sel).last()
  const idCible = Number(await dernier.evaluate((e) => (e.closest('[data-id]') || e).dataset.id))
  const infoCible = weezerTexte.find((r) => r.id === idCible)
  await (etroit ? dernier.tap() : dernier.click())
  await p.waitForSelector(`[data-id="${idCible}"][data-surligne=oui]`)
  const etat = await p.evaluate((id) => {
    const el = document.querySelector(`[data-id="${id}"]`)
    const r = el.getBoundingClientRect()
    return { annee: document.querySelector('#annee').value, visible: r.top >= 0 && r.bottom <= window.innerHeight, saisie: document.querySelector('[data-testid=recherche-annee]').value, surligne: el.dataset.surligne }
  }, idCible)
  noter(`${L} toucher « ${infoCible.artiste} — ${infoCible.album} » (${infoCible.annee})`, `année ${infoCible.annee} ouverte, album visible, surligné, recherche effacée`, JSON.stringify(etat), String(etat.annee) === String(infoCible.annee) && etat.visible && etat.surligne === 'oui' && etat.saisie === '')
  await p.screenshot({ path: `${SORTIE}/bo5_${largeur}_surligne.png` })
  await p.waitForSelector(`[data-id="${idCible}"][data-surligne=non]`, { timeout: 8000 })
  noter(`${L} surlignage temporaire`, 'disparaît', 'disparu', true)

  // effacer : retour au classement de l'année affichée avant
  await p.selectOption('#annee', anneeAvant)
  await p.waitForSelector('[data-testid=nombre-albums]')
  await chercher('weezer')
  await (etroit ? p.locator('[data-testid=effacer-recherche]').tap() : p.click('[data-testid=effacer-recherche]'))
  await p.waitForSelector('[data-testid=nombre-albums]')
  const apres = { annee: await p.inputValue('#annee'), nb: await p.textContent('[data-testid=nombre-albums]'), lignes: await p.$$eval('[data-id]', (els) => els.slice(0, 3).map((e) => e.textContent.replace(/\s+/g, ' ').trim())) }
  noter(`${L} effacer`, `année ${anneeAvant}, ${nbAvant}, mêmes premières lignes`, `${apres.annee}, ${apres.nb}`, apres.annee === anneeAvant && apres.nb === nbAvant && JSON.stringify(apres.lignes) === JSON.stringify(lignesAvant))
  await p.screenshot({ path: `${SORTIE}/bo5_${largeur}_effacer.png` })
  await ctx.close()
}
await b.close()
writeFileSync(`${SORTIE}/resultats.md`, '| test | attendu | mesuré | verdict |\n|---|---|---|---|\n' + res.join('\n') + '\n')
console.log('| test | attendu | mesuré | verdict |\n|---|---|---|---|\n' + res.join('\n'))
process.exit(res.some((r) => r.endsWith('KO |')) ? 1 : 0)
