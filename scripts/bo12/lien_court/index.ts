// BO12 : fonction Supabase « lien-court » — NON DÉPLOYÉE (le chat la déploiera avec l'accord de Luc).
// Le navigateur ne peut pas suivre un lien court Deezer (aucun en-tête CORS, oembed refuse ces adresses) : cette fonction suit la redirection
// côté serveur, UNIQUEMENT pour link.deezer.com et deezer.page.link, et ne renvoie que { genre, id } (album ou piste). Aucune donnée personnelle, rien n'est gardé.
// Appel : POST { "url": "https://link.deezer.com/s/..." } -> { "genre": "album" | "piste", "id": 123 } ou 404 { "erreur": "..." }.

const HOTES = new Set(['link.deezer.com', 'deezer.page.link'])
const DEEZER = /^https:\/\/(?:www\.)?deezer\.com\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(album|track)\/(\d{1,12})(?:[/?#]|$)/i
const MAX_SAUTS = 5
const DELAI_MS = 6000

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reponse = (corps: unknown, statut = 200) => new Response(JSON.stringify(corps), { status: statut, headers: { ...CORS, 'Content-Type': 'application/json' } })

export function hoteAutorise(adresse: string): boolean {
  try {
    const u = new URL(adresse)
    return u.protocol === 'https:' && HOTES.has(u.hostname.toLowerCase())
  } catch {
    return false
  }
}

export function lireAdresseDeezer(adresse: string): { genre: 'album' | 'piste'; id: number } | null {
  const m = DEEZER.exec(adresse)
  if (!m) return null
  const id = Number(m[2])
  return Number.isSafeInteger(id) && id > 0 ? { genre: m[1].toLowerCase() === 'album' ? 'album' : 'piste', id } : null
}

// Suit les redirections à la main : chaque saut doit rester sur un des deux domaines courts, ou arriver sur deezer.com (fin).
export async function resoudre(depart: string): Promise<{ genre: 'album' | 'piste'; id: number } | null> {
  let url = depart
  for (let saut = 0; saut < MAX_SAUTS; saut++) {
    const direct = lireAdresseDeezer(url)
    if (direct) return direct
    if (!hoteAutorise(url)) return null
    const r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(DELAI_MS), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; lien-court)' } })
    const suite = r.headers.get('location')
    if (!suite || r.status < 300 || r.status >= 400) return null
    url = new URL(suite, url).toString()
  }
  return null
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return reponse({ erreur: 'POST attendu' }, 405)
  let url = ''
  try {
    url = String((await req.json()).url ?? '')
  } catch {
    return reponse({ erreur: 'corps illisible' }, 400)
  }
  if (!hoteAutorise(url)) return reponse({ erreur: 'adresse non autorisée' }, 400)
  try {
    const res = await resoudre(url)
    return res ? reponse(res) : reponse({ erreur: 'aucun album ou piste trouvé' }, 404)
  } catch {
    return reponse({ erreur: 'lecture impossible' }, 502)
  }
})
