import type { CardSet } from '../data/db'
import { groupBySeason } from '../lib/seasons'
import { nbSeason } from '../lib/format'
import { t } from '../i18n/fr'

/**
 * Liste déroulante des sets actifs, groupés par saison (la plus récente d'abord), sets épinglés marqués.
 * Un vrai <select> : flèches, Début/Fin et frappe de lettres au clavier, comme partout.
 */
export function SetSelect({
  sets,
  value,
  onChange,
  id,
  className = 'input',
  ariaLabel,
  allLabel,
}: {
  sets: CardSet[]
  value: string
  onChange: (setId: string) => void
  id?: string
  className?: string
  ariaLabel?: string
  /** Option « Tous les sets » (valeur vide), en tête de liste. */
  allLabel?: string
}) {
  const groups = groupBySeason(sets)
  // Le set affiché reste choisissable même s'il est archivé.
  const current = sets.find((s) => s.id === value && s.archived)
  return (
    <select id={id} aria-label={ariaLabel} className={className} value={value} onChange={(e) => onChange(e.target.value)}>
      {allLabel && <option value="">{allLabel}</option>}
      {groups.map((g) => (
        <optgroup key={g.season} label={nbSeason(g.season) || t.collections.noSeason}>
          {g.sets.map((s) => (
            <option key={s.id} value={s.id}>
              {s.pinned ? t.setSwitcher.pinnedOption(nbSeason(s.name)) : nbSeason(s.name)}
            </option>
          ))}
        </optgroup>
      ))}
      {current && (
        <optgroup label={t.collections.archivedTitle}>
          <option value={current.id}>{nbSeason(current.name)}</option>
        </optgroup>
      )}
    </select>
  )
}
