// Horizontal sun components follow the latitude, declination and hour-angle
// convention in NOAA GML's General Solar Position Calculations.
const radians = (angle: number) => angle * Math.PI / 180

export type Rect = {west: number; east: number; south: number; north: number}
export type Sun = {east: number; north: number; up: number}

export function solarVector(latitude: number, day: number, hour: number): Sun {
  const gamma = 2 * Math.PI * (day - 1 + (hour - 12) / 24) / 365
  const delta = 0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma)
    - 0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma)
    - 0.002697 * Math.cos(3 * gamma) + 0.00148 * Math.sin(3 * gamma)
  const lat = radians(latitude)
  const time = radians(15 * (hour - 12))
  return {
    east: -Math.cos(delta) * Math.sin(time),
    north: Math.cos(lat) * Math.sin(delta) - Math.sin(lat) * Math.cos(delta) * Math.cos(time),
    up: Math.sin(lat) * Math.sin(delta) + Math.cos(lat) * Math.cos(delta) * Math.cos(time),
  }
}

export function footprint(rect: Rect, gap: number, sun: Sun): Rect {
  const east = -gap * sun.east / sun.up
  const north = -gap * sun.north / sun.up
  return {west: rect.west + east, east: rect.east + east, south: rect.south + north, north: rect.north + north}
}

export function intersection(a: Rect, b: Rect): Rect | undefined {
  const cut = {west: Math.max(a.west, b.west), east: Math.min(a.east, b.east), south: Math.max(a.south, b.south), north: Math.min(a.north, b.north)}
  return cut.west < cut.east && cut.south < cut.north ? cut : undefined
}

export function unionArea(rects: Rect[]): number {
  const breaks = [...new Set(rects.flatMap(rect => [rect.west, rect.east]))].sort((a, b) => a - b)
  return breaks.slice(1).reduce((area, right, index) => {
    const left = breaks[index]
    const spans = rects.filter(rect => rect.west < right && rect.east > left).sort((a, b) => a.south - b.south)
    let boundary = -Infinity
    let length = 0
    for (const rect of spans) {
      length += Math.max(0, rect.north - Math.max(rect.south, boundary))
      boundary = Math.max(boundary, rect.north)
    }
    return area + (right - left) * length
  }, 0)
}
