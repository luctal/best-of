// BO12 : lien court Deezer (link.deezer.com, deezer.page.link). Le navigateur ne peut pas le suivre : Deezer n'envoie aucun en-tête CORS
// et son API (oembed) ne les lit pas. La lecture passe par une fonction Supabase limitée à ces deux domaines (scripts/bo12/lien_court/).
// Tant qu'elle n'est pas déployée, l'appel échoue et l'appli demande de coller l'adresse longue.
import { supabase } from './supabase'

export async function resoudreLienCourt(url: string): Promise<{ genre: 'album' | 'piste'; id: number } | null> {
  try {
    const { data, error } = await supabase.functions.invoke('lien-court', { body: { url } })
    if (error || !data) return null
    const genre = (data as { genre?: string }).genre
    const id = (data as { id?: unknown }).id
    if ((genre === 'album' || genre === 'piste') && typeof id === 'number' && Number.isSafeInteger(id) && id > 0) return { genre, id }
    return null
  } catch {
    return null
  }
}
