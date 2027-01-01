// BO10 : lecture de contrôle — rangs de 2026 calculés par le code de l'appli sur le fichier lu dans la base (lecture seule, aucun appel réseau ici).
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { classer, ordreClassement } from '../../src/anneeLogic'
it('2026 réel : les albums 4071 à 4074 ont le même numéro', () => {
  const lignes = JSON.parse(readFileSync(process.env.ALBUMS_2026 as string, 'utf8')).map((l: Record<string, unknown>) => ({ ...l, deezer_album_id: null }))
  const cl = classer(lignes)
  const r = Object.fromEntries(cl.filter((a) => a.id >= 4071 && a.id <= 4074).map((a) => [a.id, a.rang]))
  console.log('RANGS', JSON.stringify(r), 'ordre', ordreClassement(cl).map((a) => a.id).filter((i) => i >= 4071 && i <= 4074).join(','))
  expect(new Set(Object.values(r)).size).toBe(1)
})
