export type DraftSignatureRow = {
  id: string
  east: number
  north: number
  width: number
  depth: number
  height: number
}

// 稿件指纹只取影响读数的内容：组名、原点、物件编号和本地读数。
// 同一内容重试会得到同一指纹，合并入口据此跳过重复入图。
export function draftFingerprint(group: string, origin: { east: number; north: number }, rows: DraftSignatureRow[]) {
  const payload = JSON.stringify({
    group: group.trim(),
    origin: [Number(origin.east), Number(origin.north)],
    items: rows
      .map(row => ({ id: row.id, east: row.east, north: row.north, width: row.width, depth: row.depth, height: row.height }))
      .sort((a, b) => a.id.localeCompare(b.id)),
  })
  let hash = 0x811c9dc5
  for (let index = 0; index < payload.length; index += 1) {
    hash ^= payload.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}
