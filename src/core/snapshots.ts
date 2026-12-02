import { evaluate } from '../domain/analysis'
import type { Item, Parameters, Snapshot, Trial } from './types'

export function createSnapshot(items: Item[], values: Parameters, scenario: string, extra?: { trial?: Trial; disputed?: string[] }): Snapshot {
  const parameters = { ...values }
  return {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    scenario,
    parameters,
    inputs: items.map(item => item.name + ' · ' + item.id),
    inputIds: items.map(item => item.id),
    itemValues: Object.fromEntries(items.map(item => [item.id, { ...item.values }])),
    result: evaluate(items, parameters),
    trial: extra?.trial,
    disputedItems: extra?.disputed?.length ? extra.disputed : undefined,
  }
}
