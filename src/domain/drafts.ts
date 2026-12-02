import { fields } from './records'
import { toBase } from '../core/merge'
import type { InputValue, Item, Reading } from '../core/types'

export type DraftRow = {
  id: string
  east: number
  north: number
  width: number
  depth: number
  height: number
}
export type DraftPayload = {
  group: string
  origin: { east: number; north: number }
  items: DraftRow[]
}

const round = (value: number) => Math.round(value * 10000) / 10000

function numeric(raw: unknown) {
  const value = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN
  return Number.isFinite(value) ? value : undefined
}

export function parseDraft(text: string): { payload?: DraftPayload; error?: string } {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { error: '测量稿不是有效的 JSON，请检查格式。' }
  }
  if (!data || typeof data !== 'object') return { error: '测量稿应为一个 JSON 对象。' }
  const source = data as Record<string, unknown>
  const group = typeof source.group === 'string' ? source.group.trim() : ''
  if (!group) return { error: '测量稿缺少组名。' }
  const origin = source.origin as Record<string, unknown> | undefined
  const originEast = numeric(origin?.east)
  const originNorth = numeric(origin?.north)
  if (!origin || originEast === undefined || originNorth === undefined) {
    return { error: '测量稿缺少有效的测量原点 origin（east、north）。' }
  }
  if (!Array.isArray(source.items) || !source.items.length) return { error: '测量稿至少需要一条物件读数。' }
  const rows: DraftRow[] = []
  for (const entry of source.items) {
    if (!entry || typeof entry !== 'object') return { error: '测量稿的物件读数格式不正确。' }
    const row = entry as Record<string, unknown>
    const id = typeof row.id === 'string' ? row.id.trim() : typeof row.targetId === 'string' ? row.targetId.trim() : ''
    if (!id) return { error: '测量稿中有物件缺少底图编号 id。' }
    const values = {
      east: numeric(row.east),
      north: numeric(row.north),
      width: numeric(row.width),
      depth: numeric(row.depth),
      height: numeric(row.height),
    }
    if (Object.values(values).some(value => value === undefined)) {
      return { error: `物件 ${id} 的读数为空或不是有效数值。` }
    }
    rows.push({ id, ...(values as Record<keyof typeof values, number>) })
  }
  const seen = new Set<string>()
  for (const row of rows) {
    if (seen.has(row.id)) return { error: `测量稿中物件 ${row.id} 重复出现。` }
    seen.add(row.id)
  }
  return { payload: { group, origin: { east: originEast, north: originNorth }, items: rows } }
}

// 测量稿里的读数相对本组原点；换回底图坐标 = 原点在底图上的位置 + 本地读数。
export function draftReadings(
  payload: DraftPayload,
  items: Item[],
  at: string,
  draftId: string,
  baselines: Map<string, Record<string, InputValue>> = new Map(),
): { readings?: Reading[]; error?: string } {
  const readings: Reading[] = []
  for (const row of payload.items) {
    const item = items.find(entry => entry.id === row.id)
    if (!item) return { error: `底图中没有编号 ${row.id} 的物件。` }
    const base = toBase(payload.origin.east, payload.origin.north, row.east, row.north)
    const values: Record<string, InputValue> = {
      ...item.values,
      kind: item.values.kind,
      east: base.east,
      north: base.north,
      width: row.width,
      depth: row.depth,
      height: row.height,
    }
    for (const field of fields) {
      if (field.type === 'number' && !Number.isFinite(Number(values[field.key]))) {
        return { error: `物件 ${item.name} 的${field.label}读数无效。` }
      }
    }
    readings.push({
      itemId: item.id,
      group: payload.group,
      draftId,
      at,
      values,
      // 两组共享同一张底图：先合并的一组留下基线，后一组沿用，避免把对方的改动当基线。
      base: baselines.get(item.id) ?? { ...item.values },
      note: `${payload.group}以 (${payload.origin.east}, ${payload.origin.north}) 为原点，本地读数 (${row.east}, ${row.north})。`,
    })
  }
  return { readings }
}

const westOrigin = { east: 2.5, north: 1.5 }
const west = (east: number, north: number) => ({ east: round(east - westOrigin.east), north: round(north - westOrigin.north) })

// 两份离线样例稿：同一张底图，各自另设原点。
export const sampleDrafts: Record<'east' | 'west', string> = {
  east: JSON.stringify({
    group: '东组',
    origin: { east: 0, north: 0 },
    items: [
      { id: 'C01', east: 0, north: 0, width: 6, depth: 4, height: 3 },
      { id: 'T01', east: 0, north: 2, width: 1.8, depth: 1.4, height: 0.8 },
      { id: 'T02', east: 2.4, north: 2.2, width: 2.1, depth: 1.2, height: 0.9 },
      { id: 'T06', east: 5.7, north: 5.3, width: 2, depth: 1, height: 0.9 },
    ],
  }, null, 2),
  west: JSON.stringify({
    group: '西组',
    origin: westOrigin,
    items: [
      { id: 'C02', ...west(7, 1), width: 4, depth: 3.2, height: 3 },
      { id: 'T03', ...west(4.7, 1.2), width: 2, depth: 1.6, height: 0.8 },
      { id: 'T05', ...west(10, 4.3), width: 1.8, depth: 0.8, height: 1.2 },
      { id: 'T06', ...west(6, 5), width: 2, depth: 1, height: 0.9 },
    ],
  }, null, 2),
}
