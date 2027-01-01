// BO12 : effet immédiat d'un choix de pochette sur la carte, en attendant que la base relue dise la même chose.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { appliquerSurcharges, elaguerSurcharges, type Surcharge } from './choixPochetteLogic'
import type { ItemCarte } from './pochetteLogic'

export function useSurcharges(base: ItemCarte[]) {
  const [surcharges, setSurcharges] = useState<Record<number, Surcharge>>({})
  const cartes = useMemo(() => appliquerSurcharges(base, surcharges), [base, surcharges])
  useEffect(() => {
    setSurcharges((s) => {
      const n = elaguerSurcharges(s, base)
      return Object.keys(n).length === Object.keys(s).length ? s : n
    })
  }, [base])
  const poser = useCallback((id: number, r: Surcharge) => setSurcharges((s) => ({ ...s, [id]: r })), [])
  return { cartes, poser }
}
