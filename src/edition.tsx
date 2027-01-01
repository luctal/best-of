// Fenêtre « Modifier la ligne » (mode admin) : partagée par l'écran Année et la page All time.
import { useState } from 'react'
import { anneesARecalculer, doublonDansAnnee, messageDoublon, saisieDepuis, valider, type Saisie } from './adminLogic'
import type { Api } from './adminApi'
import { referenceDeLAnnee } from './calculLogic'
import { ChoixPochette } from './choixPochette'
import { traduireErreur } from './erreursLogic'
import type { Album, AlbumLeger } from './types'

const champ = 'min-h-11 w-full rounded-lg border border-sage bg-fond px-3 text-base'
const bouton = 'min-h-11 rounded-xl px-5 font-titre font-semibold disabled:opacity-50'

interface PropsEdition {
  ligne: Album
  meilleurs: Record<number, number>
  legers: AlbumLeger[]
  api: Api
  surFin: (change: boolean) => void
  choixInitial?: boolean // BO12 : la fenêtre « Choisir la pochette » était ouverte avant un rechargement
}

export function Edition({ ligne, meilleurs, legers, api, surFin, choixInitial = false }: PropsEdition) {
  const [choixOuvert, setChoixOuvert] = useState(choixInitial)
  const [s, setS] = useState<Saisie>(() => saisieDepuis(ligne))
  const [message, setMessage] = useState<string | null>(null)
  const [occupe, setOccupe] = useState(false)
  const [confirmer, setConfirmer] = useState(false)

  const maj = (k: keyof Saisie) => (e: React.ChangeEvent<HTMLInputElement>) => setS({ ...s, [k]: e.target.value })

  async function recalculer(annees: number[]) {
    for (const a of annees) await api.recalculerAnnee(a)
  }

  async function enregistrer() {
    const v = valider(ligne, s, referenceDeLAnnee(meilleurs, Number(s.annee)))
    if (!v.ok) return setMessage(v.message)
    if (doublonDansAnnee(legers, ligne, v.valeur.annee)) return setMessage(messageDoublon(v.valeur.annee))
    setOccupe(true)
    setMessage(null)
    try {
      await api.modifierAlbum(ligne.id, v.valeur)
      await recalculer(anneesARecalculer(ligne, v.valeur.annee))
      surFin(true)
    } catch (e) {
      setMessage(traduireErreur(e))
      setOccupe(false)
    }
  }

  async function supprimer() {
    setOccupe(true)
    setMessage(null)
    try {
      await api.supprimerAlbum(ligne.id)
      await recalculer(anneesARecalculer(ligne, null))
      surFin(true)
    } catch (e) {
      setMessage(traduireErreur(e))
      setOccupe(false)
    }
  }

  const etiquette = 'block text-sm font-semibold'
  return (
    <div className="fixed inset-0 z-10 flex items-end justify-center bg-vert-sombre/40 sm:items-center" role="dialog" aria-modal="true" aria-label="Modifier la ligne">
      <div className="max-h-full w-full max-w-lg space-y-3 overflow-y-auto rounded-t-2xl bg-fond p-4 sm:rounded-2xl">
        <h2 className="font-titre text-xl font-extrabold">Modifier la ligne</h2>
        {message && <p className="rounded-lg bg-bordeaux/10 p-3 text-bordeaux" role="alert">{message}</p>}
        <label className={etiquette}>Titre<input className={champ} value={s.titre} onChange={maj('titre')} /></label>
        <label className={etiquette}>Artiste<input className={champ} value={s.artiste} onChange={maj('artiste')} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className={etiquette}>Année<input className={champ} inputMode="numeric" value={s.annee} onChange={maj('annee')} /></label>
          <label className={etiquette}>Mois<input className={champ} type="month" value={s.mois} onChange={maj('mois')} /></label>
          <label className={etiquette}>Cœurs<input className={champ} inputMode="numeric" value={s.coeurs} onChange={maj('coeurs')} /></label>
          <label className={etiquette}>Morceaux<input className={champ} inputMode="numeric" value={s.morceaux} onChange={maj('morceaux')} /></label>
        </div>
        {confirmer ? (
          <div className="space-y-2 rounded-lg bg-bordeaux/10 p-3">
            <p className="font-semibold">Supprimer cette ligne ?</p>
            <div className="flex gap-3">
              <button type="button" className={`${bouton} bg-bordeaux text-fond`} onClick={supprimer} disabled={occupe}>Confirmer la suppression</button>
              <button type="button" className={`${bouton} bg-mist`} onClick={() => setConfirmer(false)} disabled={occupe}>Annuler</button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-3">
            <button type="button" className={`${bouton} bg-vert-sombre text-fond`} onClick={enregistrer} disabled={occupe}>Enregistrer</button>
            <button type="button" className={`${bouton} bg-mist`} onClick={() => surFin(false)} disabled={occupe}>Annuler</button>
            <button type="button" className={`${bouton} bg-mist`} onClick={() => setChoixOuvert(true)} disabled={occupe} data-testid="choisir-pochette-edition">Choisir la pochette</button>
            <button type="button" className={`${bouton} ml-auto bg-rose text-bordeaux`} onClick={() => setConfirmer(true)} disabled={occupe}>Supprimer</button>
          </div>
        )}
      </div>
      {choixOuvert && (
        <ChoixPochette
          ligne={ligne}
          annee={ligne.annee}
          legers={legers}
          api={api}
          origine="edition"
          surFin={(r) => {
            setChoixOuvert(false)
            if (r) surFin(true) // le choix est écrit : la fenêtre se ferme et la page relit ses données
          }}
        />
      )}
    </div>
  )
}
