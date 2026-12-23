import type { Card, CardSet, Holding, Pack, Section, Trade } from './db'
import { t } from '../i18n/fr'

export const BACKUP_APP_ID = 'hockey-cards'
export const BACKUP_VERSION = 1

export interface BackupData {
  sets: CardSet[]
  sections: Section[]
  cards: Card[]
  holdings: Holding[]
  packs: Pack[]
  trades: Trade[]
}

export interface BackupFile extends BackupData {
  app: typeof BACKUP_APP_ID
  version: number
  exportedAt: string
}

export type ValidationResult = { ok: true; data: BackupFile } | { ok: false; error: string }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string'
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isOptStr = (v: unknown) => v === undefined || isStr(v)
const isId = (v: unknown) => isStr(v) && v.length > 0
const isDate = (v: unknown) => isStr(v) && /^\d{4}-\d{2}-\d{2}/.test(v)
const isIdArray = (v: unknown): v is string[] => Array.isArray(v) && v.every(isId)

const KINDS = ['base', 'insert', 'autograph', 'memorabilia', 'other']

type Check = (x: Record<string, unknown>) => string | null

const checkSet: Check = (s) => {
  if (!isId(s.id)) return 'id'
  if (!isStr(s.name)) return 'name'
  if (!isStr(s.year)) return 'year'
  if (!isStr(s.brand)) return 'brand'
  if (!isOptStr(s.notes)) return 'notes'
  if (typeof s.isPreset !== 'boolean') return 'isPreset'
  if (!isStr(s.createdAt)) return 'createdAt'
  if (typeof s.archived !== 'boolean') return 'archived'
  if (s.pinned !== undefined && typeof s.pinned !== 'boolean') return 'pinned'
  return null
}
const checkSection: Check = (s) => {
  if (!isId(s.id)) return 'id'
  if (!isId(s.setId)) return 'setId'
  if (!isStr(s.name)) return 'name'
  if (!isStr(s.kind) || !KINDS.includes(s.kind)) return 'kind'
  if (!isOptStr(s.odds)) return 'odds'
  if (!isOptStr(s.note)) return 'note'
  if (!isNum(s.order)) return 'order'
  return null
}
const checkCard: Check = (c) => {
  if (!isId(c.id)) return 'id'
  if (!isId(c.setId)) return 'setId'
  if (!isId(c.sectionId)) return 'sectionId'
  if (!isStr(c.number) || !c.number.trim()) return 'number'
  if (!isStr(c.player)) return 'player'
  if (!isOptStr(c.team)) return 'team'
  if (!isOptStr(c.details)) return 'details'
  if (c.aliases !== undefined && !(Array.isArray(c.aliases) && c.aliases.every(isStr))) return 'aliases'
  if (!isNum(c.order)) return 'order'
  return null
}
const checkHolding: Check = (h) => {
  if (!isId(h.cardId)) return 'cardId'
  if (!isNum(h.quantity) || h.quantity < 0 || !Number.isInteger(h.quantity)) return 'quantity'
  if (h.value !== undefined && (!isNum(h.value) || h.value < 0)) return 'value'
  if (!isOptStr(h.note)) return 'note'
  if (!isStr(h.updatedAt)) return 'updatedAt'
  return null
}
const checkPack: Check = (p) => {
  if (!isId(p.id)) return 'id'
  if (!isId(p.setId)) return 'setId'
  if (!isDate(p.date)) return 'date'
  if (!isIdArray(p.cardIds)) return 'cardIds'
  if (p.kinds !== undefined && !(Array.isArray(p.kinds) && p.kinds.length === p.cardIds.length && p.kinds.every((k) => k === 'new' || k === 'double')))
    return 'kinds'
  if (!isOptStr(p.notes)) return 'notes'
  if (!isStr(p.createdAt)) return 'createdAt'
  return null
}
const checkTrade: Check = (x) => {
  if (!isId(x.id)) return 'id'
  if (!isDate(x.date)) return 'date'
  if (!isOptStr(x.partner)) return 'partner'
  if (!isIdArray(x.gave)) return 'gave'
  if (!isIdArray(x.got)) return 'got'
  if (!isOptStr(x.notes)) return 'notes'
  if (!isStr(x.createdAt)) return 'createdAt'
  return null
}

const TABLES = [
  ['sets', checkSet],
  ['sections', checkSection],
  ['cards', checkCard],
  ['holdings', checkHolding],
  ['packs', checkPack],
  ['trades', checkTrade],
] as const

/** Valide un objet JSON importé. Les messages d'erreur sont prêts à afficher. */
export function validateBackup(input: unknown): ValidationResult {
  const e = t.backupErrors
  if (!isObj(input)) return { ok: false, error: e.notBackup }
  if (input.app !== BACKUP_APP_ID) return { ok: false, error: e.wrongApp }
  if (!isNum(input.version) || input.version > BACKUP_VERSION) return { ok: false, error: e.badVersion }
  for (const [name] of TABLES) if (!Array.isArray(input[name])) return { ok: false, error: e.incomplete }

  for (const [name, check] of TABLES) {
    const rows = input[name] as unknown[]
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      const field = isObj(row) ? check(row) : 'format'
      if (field) return { ok: false, error: e.badRow(e.tables[name], i + 1, field) }
    }
  }

  const data = input as unknown as BackupData
  // Liens entre les tables : chaque carte pointe vers un set et une section qui existent.
  const setIds = new Set(data.sets.map((s) => s.id))
  const sectionSet = new Map(data.sections.map((s) => [s.id, s.setId]))
  const cardIds = new Set(data.cards.map((c) => c.id))
  if (data.sections.some((s) => !setIds.has(s.setId))) return { ok: false, error: e.brokenLinks }
  if (data.cards.some((c) => sectionSet.get(c.sectionId) !== c.setId)) return { ok: false, error: e.brokenLinks }
  if (data.holdings.some((h) => !cardIds.has(h.cardId))) return { ok: false, error: e.brokenLinks }
  if (data.packs.some((p) => !setIds.has(p.setId) || p.cardIds.some((id) => !cardIds.has(id))))
    return { ok: false, error: e.brokenLinks }
  if (data.trades.some((x) => [...x.gave, ...x.got].some((id) => !cardIds.has(id))))
    return { ok: false, error: e.brokenLinks }

  return {
    ok: true,
    data: {
      app: BACKUP_APP_ID,
      version: input.version,
      exportedAt: isStr(input.exportedAt) ? input.exportedAt : '',
      sets: data.sets,
      sections: data.sections,
      cards: data.cards,
      holdings: data.holdings,
      packs: data.packs,
      trades: data.trades,
    },
  }
}
