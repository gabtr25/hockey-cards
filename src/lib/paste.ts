/**
 * Lecture de la zone « coller une liste » de l'éditeur de set :
 * une carte par ligne, « numéro;joueur;équipe;détails » (tabulation acceptée aussi,
 * pour un copier-coller depuis un tableur).
 */
export interface PastedCard {
  line: number
  number: string
  player: string
  team?: string
  details?: string
}

export interface PasteError {
  line: number
  text: string
  reason: 'noPlayer' | 'noNumber'
}

export function parseCardList(text: string): { cards: PastedCard[]; errors: PasteError[] } {
  const cards: PastedCard[] = []
  const errors: PasteError[] = []
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim()
    if (!line) return
    const parts = (line.includes('\t') ? line.split('\t') : line.split(';')).map((p) => p.trim())
    const [number = '', player = '', team = '', details = ''] = parts
    if (!number) return errors.push({ line: i + 1, text: line, reason: 'noNumber' })
    if (!player) return errors.push({ line: i + 1, text: line, reason: 'noPlayer' })
    const card: PastedCard = { line: i + 1, number: number.replace(/^#/, ''), player }
    if (team) card.team = team
    if (details) card.details = details
    cards.push(card)
  })
  return { cards, errors }
}
