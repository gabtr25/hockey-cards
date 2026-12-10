import { describe, expect, it } from 'vitest'
import { compareCardNumbers, matchesQuery, normalizeNumber } from './cardNumber'
import { parseCardList } from './paste'
import { parseMoney } from './format'

describe('normalizeNumber', () => {
  it('accepte « 45 », « ai-5 », « AI5 », « AI 05 », « #045 »', () => {
    expect(normalizeNumber('45')).toBe('45')
    expect(normalizeNumber('ai-5')).toBe('AI5')
    expect(normalizeNumber('AI5')).toBe('AI5')
    expect(normalizeNumber(' AI 05 ')).toBe('AI5')
    expect(normalizeNumber('#045')).toBe('45')
    expect(normalizeNumber('cs-3')).toBe(normalizeNumber('CS3'))
  })
  it('garde les zéros significatifs', () => {
    expect(normalizeNumber('10')).toBe('10')
    expect(normalizeNumber('AI-10')).toBe('AI10')
    expect(normalizeNumber('0')).toBe('0')
  })
})

describe('tri naturel', () => {
  const sort = (xs: string[]) => [...xs].sort(compareCardNumbers)
  it('2 avant 10', () => {
    expect(sort(['10', '2', '1', '100', '21'])).toEqual(['1', '2', '10', '21', '100'])
  })
  it('« AI-2 » avant « AI-10 », numéros simples avant préfixes', () => {
    expect(sort(['AI-10', 'CS-3', 'AI-2', '45', '3', 'AI-1'])).toEqual(['3', '45', 'AI-1', 'AI-2', 'AI-10', 'CS-3'])
  })
})

describe('recherche', () => {
  const card = { number: 'AI-5', player: 'Émile Bérubé', team: 'Castors' }
  it('par numéro (début) ou par joueur, sans accents', () => {
    expect(matchesQuery(card, 'ai5')).toBe(true)
    expect(matchesQuery(card, 'AI-')).toBe(true)
    expect(matchesQuery(card, 'berube')).toBe(true)
    expect(matchesQuery(card, 'castors')).toBe(true)
    expect(matchesQuery(card, 'CS')).toBe(false)
  })
})

describe('liste collée', () => {
  it('point-virgule ou tabulation, champs facultatifs, erreurs par ligne', () => {
    const r = parseCardList('1;Jean Tremblay;Castors\n2\tMarc Gagnon\tHarfangs\tRecrue\n\n#3;Luc Côté\n4;\n;Personne')
    expect(r.cards).toEqual([
      { line: 1, number: '1', player: 'Jean Tremblay', team: 'Castors' },
      { line: 2, number: '2', player: 'Marc Gagnon', team: 'Harfangs', details: 'Recrue' },
      { line: 4, number: '3', player: 'Luc Côté' },
    ])
    expect(r.errors.map((e) => [e.line, e.reason])).toEqual([
      [5, 'noPlayer'],
      [6, 'noNumber'],
    ])
  })
})

describe('parseMoney', () => {
  it('virgule ou point, symbole $, vide = aucune valeur', () => {
    expect(parseMoney('12,50')).toBe(12.5)
    expect(parseMoney('12.5 $')).toBe(12.5)
    expect(parseMoney('')).toBeUndefined()
    expect(parseMoney('abc')).toBeNull()
    expect(parseMoney('-3')).toBeNull()
  })
})
