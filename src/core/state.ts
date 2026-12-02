import { fields, seedRecords } from '../domain/records'
import { controls } from '../domain/controls'
import { parseDraft, draftReadings } from '../domain/drafts'
import { readState, writeState } from './storage'
import { createSnapshot } from './snapshots'
import { validateFields } from './validation'
import { draftFingerprint } from './fingerprint'
import { bothChanged, issuanceProblem, latestPerGroup, readingsDisagree, valuesEqual } from './merge'
import type { Conflict, Item, MeasurementDraft, Parameters, Reading, Role, State, Trial } from './types'

function freshState(): State {
  return {
    items: structuredClone(seedRecords),
    runs: [],
    handoffs: [],
    role: 'operator',
    drafts: [],
    readings: [],
    conflicts: [],
  }
}

// 由各组最新读数重建争议清单。两组都量过、换回底图坐标后仍不一致，并且两组都确实
// 相对合并前的底图基线改过这一物件，才进入待裁定；只有一组改过时照常入图。
// 已裁定的物件若两组读数都未变化（重试同一份稿），保留原裁定，不撤销。
function rebuildConflicts(state: State, at: string): Conflict[] {
  const itemIds = [...new Set(state.readings.map(reading => reading.itemId))]
  const next: Conflict[] = []
  for (const itemId of itemIds) {
    const latest = latestPerGroup(state.readings, itemId)
    if (!bothChanged(latest) || !readingsDisagree(latest)) continue
    const item = state.items.find(entry => entry.id === itemId)
    const previous = state.conflicts.find(conflict => conflict.itemId === itemId)
    if (previous?.status === 'resolved') {
      // 重试同一份稿或读数未变：保留已有裁定，不重新打开争议。
      const unchanged = latest.every(reading => previous.candidates.some(candidate =>
        candidate.group === reading.group && valuesEqual(candidate.values, reading.values)))
      if (unchanged) {
        next.push({ ...previous, candidates: latest.map(reading => ({ ...reading })) })
        continue
      }
    }
    next.push({
      id: previous?.status === 'pending' ? previous.id : crypto.randomUUID(),
      itemId,
      itemName: item?.name ?? itemId,
      createdAt: previous?.status === 'pending' ? previous.createdAt : at,
      status: 'pending',
      candidates: latest.map(reading => ({ ...reading })),
    })
  }
  return next
}

// 把一致读数或裁定选定的读数写回底图。仍有争议的物件回到底图基线，先留待裁定：
// 不擅自采用任何一组的读数。
function applyResolved(source: Item[], readings: Reading[], conflicts: Conflict[]) {
  return source.map(item => {
    if (!readings.some(reading => reading.itemId === item.id)) return item
    const latest = latestPerGroup(readings, item.id)
    if (conflicts.some(conflict => conflict.itemId === item.id && conflict.status === 'pending')) {
      return { ...item, values: { ...item.values, ...(latest[0]?.base ?? item.values) } }
    }
    const chosen = conflicts.find(conflict => conflict.itemId === item.id && conflict.status === 'resolved' && conflict.selectedGroup)
    if (chosen?.selectedGroup) {
      const reading = latest.find(entry => entry.group === chosen.selectedGroup)
      if (reading) return { ...item, values: { ...item.values, ...reading.values } }
    }
    if (readingsDisagree(latest)) {
      // 只有一组相对基线改过时，采纳这组的改动；两组都改过则已在上面留待裁定。
      const changed = latest.filter(reading => !valuesEqual(reading.values, reading.base))
      return changed.length === 1 ? { ...item, values: { ...item.values, ...changed[0].values } } : item
    }
    const reading = latest.reduce((a, b) => Date.parse(a.at) >= Date.parse(b.at) ? a : b)
    return { ...item, values: { ...item.values, ...reading.values } }
  })
}

export function createWorkspace() {
  let current: State = readState() ?? freshState()
  const observers = new Set<() => void>()

  function commit(next: State) {
    const error = writeState(next)
    if (!error) {
      current = next
      for (const refresh of observers) refresh()
    }
    return error
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    role(role: Role) { return commit({ ...current, role }) },
    save(source: Item) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const item = { ...source, name: source.name.trim(), group: source.group.trim(), values: { ...source.values } }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error
      if (!item.id) return commit({ ...current, items: [...current.items, { ...item, id: crypto.randomUUID() }] })
      return commit({ ...current, items: current.items.map(existing => existing.id === item.id ? item : existing) })
    },
    remove(id: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      return commit({ ...current, items: current.items.filter(item => item.id !== id) })
    },
    // 合并一组离线测量稿。同一份稿重试时不做任何写入，也不会撤销已有裁定。
    importDraft(text: string) {
      if (current.role !== 'operator') return '请切换到录入员合并测量稿。'
      const parsed = parseDraft(text)
      if (parsed.error || !parsed.payload) return parsed.error ?? '测量稿无法识别。'
      const payload = parsed.payload
      const draftId = draftFingerprint(payload.group, payload.origin, payload.items)
      if (current.drafts.some(draft => draft.draftId === draftId)) {
        return '这份测量稿已合并过，未重复入图，已有裁定保持不变。'
      }
      const at = new Date().toISOString()
      // 同一物件的基线取最早一次合并留下的底图读数，避免把前一组的改动当成基线。
      const baselines = new Map<string, Record<string, import('./types').InputValue>>()
      for (const reading of current.readings) if (!baselines.has(reading.itemId)) baselines.set(reading.itemId, reading.base)
      const converted = draftReadings(payload, current.items, at, draftId, baselines)
      if (converted.error || !converted.readings) return converted.error ?? '测量稿无法换算。'
      const draft: MeasurementDraft = {
        draftId,
        group: payload.group,
        origin: payload.origin,
        at,
        fingerprint: draftId,
        itemIds: converted.readings.map(reading => reading.itemId),
      }
      const readings = [...current.readings, ...converted.readings]
      const conflicts = rebuildConflicts({ ...current, readings }, at)
      const items = applyResolved(current.items, readings, conflicts)
      return commit({ ...current, items, readings, drafts: [...current.drafts, draft], conflicts })
    },
    decide(conflictId: string, group: string) {
      if (current.role !== 'reviewer') return '请切换到复核员裁定争议。'
      const conflict = current.conflicts.find(entry => entry.id === conflictId)
      if (!conflict) return '这条争议已经不存在。'
      if (conflict.status === 'resolved' && conflict.selectedGroup === group) return ''
      const candidate = conflict.candidates.find(reading => reading.group === group)
      if (!candidate) return '请选择一组已有读数。'
      const resolved: Conflict = {
        ...conflict,
        status: 'resolved',
        selectedGroup: group,
        selectedDraftId: candidate.draftId,
        resolvedAt: new Date().toISOString(),
      }
      const conflicts = current.conflicts.map(entry => entry.id === conflictId ? resolved : entry)
      const items = applyResolved(current.items, current.readings, conflicts)
      return commit({ ...current, items, conflicts })
    },
    run(parameters: Parameters, scenario: string, selected: string[], trial?: { conflictId: string; group: string }) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      let items = current.items.filter(item => selected.includes(item.id))
      if (!items.length) return '请至少选择一条记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      let trialInfo: Trial | undefined
      let disputed: string[]
      if (trial) {
        const conflict = current.conflicts.find(entry => entry.id === trial.conflictId)
        const reading = conflict?.candidates.find(entry => entry.group === trial.group)
        if (!conflict || !reading) return '这条争议或读数已经不存在。'
        if (!selected.includes(conflict.itemId)) return '试算需把争议物件列入输入。'
        items = items.map(item => item.id === conflict.itemId ? { ...item, values: { ...item.values, ...reading.values } } : item)
        trialInfo = { conflictId: conflict.id, itemId: conflict.itemId, itemName: conflict.itemName, group: trial.group, draftId: reading.draftId }
        disputed = [conflict.itemId]
      } else {
        disputed = current.conflicts.filter(conflict => conflict.status === 'pending' && selected.includes(conflict.itemId))
          .map(conflict => conflict.itemId)
      }
      try {
        const run = createSnapshot(items, parameters, scenario, { trial: trialInfo, disputed })
        return commit({ ...current, runs: [run, ...current.runs] })
      } catch {
        return '演算未完成，请检查当前输入和参数。'
      }
    },
    sign(runId: string, note: string) {
      if (current.role !== 'reviewer') return '请切换到复核员后签发。'
      if (!note.trim()) return '请填写交接说明。'
      const run = current.runs.find(entry => entry.id === runId)
      if (!run) return '这份演算记录已经不存在。'
      if (current.handoffs.some(handoff => handoff.runId === runId)) return '这份记录已签发。'
      const problem = issuanceProblem(run, current.conflicts)
      if (problem) return problem
      const handoffs = [{ runId, at: new Date().toISOString(), note: note.trim() }, ...current.handoffs]
      return commit({ ...current, handoffs })
    },
  }
}

export const workspace = createWorkspace()
