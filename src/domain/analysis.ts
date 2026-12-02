import type { Item, Parameters, Result } from '../core/types'
import { footprint, intersection, solarVector, unionArea, type Rect } from './geometry'

const num = (value: string | number | undefined, fallback: number, min: number, max: number) => {
  const numeric = Number(value)
  return Number.isFinite(numeric) ? Math.min(max, Math.max(min, numeric)) : fallback
}
const hourLabel = (hour: number) => {
  const minute = Math.round(hour * 60)
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
}
const rectOf = (item: Item): Rect => {
  const west = num(item.values.east, 0, -100, 100)
  const south = num(item.values.north, 0, -100, 100)
  return {west, east: west + num(item.values.width, 0.5, 0.5, 30), south, north: south + num(item.values.depth, 0.5, 0.5, 30)}
}

export function evaluate(items: Item[], parameters: Parameters): Result {
  const start = num(parameters.start, 10, 5, 20)
  const end = num(parameters.end, 14, 5, 20)
  const hours = Math.max(0, end - start)
  const minimum = num(parameters.minCover, 60, 10, 100) / 100
  const targetMinutes = (num(parameters.required, 60, 5, 100) / 100) * hours * 60
  const layoutItems = items.map(item => ({item, rect: rectOf(item), height: num(item.values.height, 0, 0, 10)}))
  const shelters = layoutItems.filter(entry => entry.item.values.kind === '棚面')
  const stalls = layoutItems.filter(entry => entry.item.values.kind === '摊位').map(entry => ({...entry, shadeMinutes: 0, adequateSum: 0, first: ''}))
  const series = []
  let sampledMinutes = 0
  let lowSunMinutes = 0
  for (let time = start; time < end; time += 0.25) {
    const step = Math.min(0.25, end - time)
    const sun = solarVector(num(parameters.latitude, 30, -65, 65), num(parameters.day, 172, 1, 365), time + step / 2)
    if (sun.up < Math.sin(3 * Math.PI / 180)) {
      lowSunMinutes += step * 60
      continue
    }
    sampledMinutes += step * 60
    let covered = 0
    for (const stall of stalls) {
      const footprints = shelters.flatMap(shelter => {
        const gap = shelter.height - stall.height
        if (gap <= 0) return []
        const cut = intersection(stall.rect, footprint(shelter.rect, gap, sun))
        return cut ? [cut] : []
      })
      const totalArea = (stall.rect.east - stall.rect.west) * (stall.rect.north - stall.rect.south)
      const ratio = Math.min(1, unionArea(footprints) / totalArea)
      stall.adequateSum += ratio * step * 60
      if (ratio + 0.000001 < minimum) continue
      stall.shadeMinutes += step * 60
      stall.first ||= hourLabel(time)
      covered += 1
    }
    series.push({label: hourLabel(time), value: covered, limit: stalls.length})
  }
  const passing = stalls.filter(stall => hours > 0 && stall.shadeMinutes >= targetMinutes).length
  return {
    headline: !stalls.length ? '请登记至少一个摊位' : !hours ? '请将收场时间设在开场之后' : `${passing} 处达到遮阴目标，${stalls.length - passing} 处待挪位`,
    summary: `棚面重叠处只计一次。日照高度低于 3° 的 ${Math.round(lowSunMinutes)} 分钟不作遮阴承诺，仍计入计划场次长度。`,
    metrics: [
      {label: '采样时段', value: `${hourLabel(start)}–${hourLabel(end)}`, detail: '真太阳时，每 15 分钟取中点'},
      {label: '合格遮阴时长', value: `${targetMinutes.toFixed(0)} 分钟`, detail: `阴影覆盖至少 ${Math.round(minimum * 100)}% 的摊面才计入`},
      {label: '布置待挪摊位', value: String(stalls.length - passing), detail: '按整场营业时长计算'},
    ],
    findings: stalls.map(stall => ({
      id: stall.item.id,
      title: stall.item.name,
      detail: `首次达标 ${stall.first || '无'} · 采样期平均覆盖 ${sampledMinutes ? (stall.adequateSum / sampledMinutes * 100).toFixed(0) : '0'}%`,
      value: `${stall.shadeMinutes.toFixed(0)} 分钟`,
      tone: !hours ? 'neutral' : stall.shadeMinutes >= targetMinutes ? 'good' : 'warn',
    })),
    plot: {title: '分时达到覆盖率的摊位', unit: '处', variant: 'line', marks: series.filter((_mark, index) => series.length <= 24 || index % Math.ceil(series.length / 24) === 0)},
  }
}
