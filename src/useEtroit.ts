import { useEffect, useState } from 'react'

// Écran étroit : moins de 640 px (la limite « sm » de Tailwind). Impur : lit le navigateur.
const REQUETE = '(max-width: 639.98px)'

export function useEtroit(): boolean {
  const [etroit, setEtroit] = useState(() => window.matchMedia(REQUETE).matches)
  useEffect(() => {
    const m = window.matchMedia(REQUETE)
    const maj = () => setEtroit(m.matches)
    m.addEventListener('change', maj)
    maj()
    return () => m.removeEventListener('change', maj)
  }, [])
  return etroit
}
