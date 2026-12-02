import type { Conflict, Handoff, Snapshot } from './types'
import { runInputIds } from './merge'
import { meta } from './workspace'

export function exportHandoff(run: Snapshot, handoff?: Handoff, conflicts: Conflict[] = []) {
  const ids = runInputIds(run)
  const decisions = conflicts
    .filter(conflict => ids.includes(conflict.itemId))
    .map(conflict => ({
      itemId: conflict.itemId,
      itemName: conflict.itemName,
      status: conflict.status,
      selectedGroup: conflict.selectedGroup ?? null,
      resolvedAt: conflict.resolvedAt ?? null,
      candidates: conflict.candidates.map(reading => ({ group: reading.group, values: reading.values })),
    }))
  const text = JSON.stringify({ workspace: meta.title, run, handoff: handoff ?? null, decisions }, null, 2)
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }))
  const anchor = Object.assign(document.createElement('a'), {
    href: url,
    download: meta.slug + '-' + run.id.slice(0, 8) + '.json',
  })
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
