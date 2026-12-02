export type InputValue = string | number
export type Field = { key: string; label: string; type: 'number' | 'text' | 'select'; unit?: string; min?: number; max?: number; step?: number; options?: string[] }
export type Item = { id: string; name: string; group: string; values: Record<string, InputValue>; note: string }
export type Scenario = { name: string; description: string; values: Record<string, InputValue> }
export type Tone = 'good' | 'warn' | 'neutral'
export type Finding = { id: string; title: string; detail: string; value: string; tone: Tone }
export type Metric = { label: string; value: string; detail: string }
export type Mark = { label: string; value: number; limit?: number; group?: string }
export type Plot = { title: string; unit: string; marks: Mark[]; variant: 'bars' | 'line' | 'range' | 'matrix' | 'stack' }
export type Result = { headline: string; summary: string; metrics: Metric[]; findings: Finding[]; plot: Plot }
export type Parameters = Record<string, InputValue>

export type Origin = { east: number; north: number }
export type DraftItem = {
  targetId: string
  name: string
  group: string
  values: Record<string, InputValue>
  note: string
}
export type MeasurementDraft = {
  draftId: string
  group: string
  origin: Origin
  at: string
  fingerprint: string
  itemIds: string[]
}
export type Reading = {
  itemId: string
  group: string
  draftId: string
  at: string
  values: Record<string, InputValue>
  // 该物件合并前的底图读数，用来判断本组是否真的改过这一物件。
  base: Record<string, InputValue>
  note: string
}
export type Conflict = {
  id: string
  itemId: string
  itemName: string
  createdAt: string
  status: 'pending' | 'resolved'
  candidates: Reading[]
  selectedGroup?: string
  selectedDraftId?: string
  resolvedAt?: string
}
export type Trial = { conflictId: string; itemId: string; itemName: string; group: string; draftId: string }
export type Snapshot = {
  id: string
  at: string
  scenario: string
  parameters: Parameters
  inputs: string[]
  inputIds: string[]
  // 这份演算实际使用的每个物件读数，便于交接时核对。
  itemValues: Record<string, Record<string, InputValue>>
  result: Result
  trial?: Trial
  disputedItems?: string[]
}

export type Role = 'operator' | 'reviewer' | 'reader'
export type Handoff = { runId: string; at: string; note: string }
export type State = {
  items: Item[]
  runs: Snapshot[]
  handoffs: Handoff[]
  role: Role
  drafts: MeasurementDraft[]
  readings: Reading[]
  conflicts: Conflict[]
}
