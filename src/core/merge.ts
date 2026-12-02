import { fields } from '../domain/records'
import type { Conflict, Item, Reading, Snapshot } from './types'

const EPSILON = 1e-6

export function valuesEqual(left: Record<string, unknown>, right: Record<string, unknown>) {
  for (const field of fields) {
    if (field.type === 'number') {
      const a = Number(left[field.key])
      const b = Number(right[field.key])
      if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a - b) > EPSILON) return false
    } else if (String(left[field.key] ?? '') !== String(right[field.key] ?? '')) {
      return false
    }
  }
  return true
}

// 一组测量稿的原点是该组现场原点在底图上的位置，稿里的读数是相对该原点的
// 本地坐标。加回原点换回底图坐标后，才能和另一组逐项比较。
export function toBase(originEast: number, originNorth: number, localEast: number, localNorth: number) {
  const round = (value: number) => Math.round(value * 10000) / 10000
  return { east: round(originEast + localEast), north: round(originNorth + localNorth) }
}

export function latestPerGroup(readings: Reading[], itemId: string) {
  const byGroup = new Map<string, Reading>()
  for (const reading of readings) if (reading.itemId === itemId) byGroup.set(reading.group, reading)
  return [...byGroup.values()]
}

export function readingsDisagree(readings: Reading[]) {
  return readings.length >= 2 && readings.some(reading => !valuesEqual(readings[0].values, reading.values))
}

// 同一物件两组都改过：两组读数与合并前的底图基线都不一致，才算双方改动。
// 只有一组改动时另一组读数仍等于基线，不算争议。
export function bothChanged(readings: Reading[]) {
  if (readings.length < 2) return false
  return readings.every(reading => !valuesEqual(reading.values, reading.base))
}

export function originLabel(origin: { east: number; north: number }) {
  const east = Number(origin.east)
  const north = Number(origin.north)
  return `X ${east >= 0 ? '+' : ''}${east.toFixed(2)} / Y ${north >= 0 ? '+' : ''}${north.toFixed(2)}`
}

export function readingLabel(reading: Reading) {
  const values = reading.values
  const east = Number(values.east)
  const north = Number(values.north)
  const width = Number(values.width)
  const depth = Number(values.depth)
  const height = Number(values.height)
  return `东 ${east.toFixed(2)} · 北 ${north.toFixed(2)} · 宽 ${width.toFixed(2)} · 深 ${depth.toFixed(2)} · 高 ${height.toFixed(2)}`
}

export function runInputIds(run: Snapshot) {
  if (Array.isArray(run.inputIds)) return run.inputIds
  // 旧版快照没有 inputIds，按“名称 · 编号”的输入标签回推。
  return run.inputs.map(label => label.split(' · ').at(-1) ?? label)
}

// 签发前检查：试算稿一律不可签发；输入里还有未裁定争议时不可签发；
// 裁定晚于演算时，必须按选定读数重新演算。
export function issuanceProblem(run: Snapshot, conflicts: Conflict[]) {
  if (run.trial) return '这份试算稿只用于比对两组读数，裁定后需按选定读数重新演算才可签发。'
  const ids = runInputIds(run)
  const pending = conflicts.filter(conflict => conflict.status === 'pending' && ids.includes(conflict.itemId))
  if (pending.length) {
    return `${pending.map(conflict => conflict.itemName).join('、')}仍有争议，请先裁定，或从输入中移除后重新演算。`
  }
  const stale = conflicts.filter(conflict => conflict.status === 'resolved' && ids.includes(conflict.itemId)
    && conflict.resolvedAt && Date.parse(conflict.resolvedAt) > Date.parse(run.at))
  if (stale.length) {
    return `${stale.map(conflict => conflict.itemName).join('、')}的裁定晚于本次演算，请按选定读数重新演算后再签发。`
  }
  return ''
}
