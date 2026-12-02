import { useState } from 'react'
import type { Conflict } from '../core/types'
import { readingLabel } from '../core/merge'
import { rowTime } from '../core/workspace'
import { Button } from '../library'
import { useWorkspace, workspace } from '../store'

function Candidate({ conflict, readingGroup, chosen }: { conflict: Conflict; readingGroup: string; chosen: string }) {
  const reading = conflict.candidates.find(entry => entry.group === readingGroup)
  if (!reading) return null
  return <div className="reading-choice" data-group={readingGroup}>
    <strong>{readingGroup}</strong>
    <small>{readingLabel(reading)}</small>
    <small>{rowTime(reading.at)}</small>
    {chosen === readingGroup && <span className="pill good">已选</span>}
  </div>
}

export default function ConflictPanel() {
  const { conflicts, role } = useWorkspace()
  const [error, setError] = useState('')
  const pending = conflicts.filter(conflict => conflict.status === 'pending')
  return <section className="panel conflicts">
    <h2>读数争议</h2>
    {!conflicts.length && <p>暂无争议。两组读数换回底图坐标后逐项比对，同一物件量得不同才会列为争议。</p>}
    {conflicts.map(conflict => <article key={conflict.id} className="conflict-card" data-status={conflict.status}>
      <header><h3>{conflict.itemName} <small>{conflict.itemId}</small></h3>
        <span className={'pill ' + (conflict.status === 'resolved' ? 'good' : 'warn')}>{conflict.status === 'resolved' ? '已裁定' : '待裁定'}</span></header>
      <div className="reading-grid">{conflict.candidates.map(reading => <Candidate key={reading.group} conflict={conflict}
        readingGroup={reading.group} chosen={conflict.selectedGroup ?? ''} />)}</div>
      {conflict.status === 'resolved'
        ? <small>按{conflict.selectedGroup}读数入图 · {conflict.resolvedAt && rowTime(conflict.resolvedAt)}</small>
        : <div className="actions action-row">
            {conflict.candidates.map(reading => <Button key={reading.group} disabled={role !== 'reviewer'}
              onClick={() => setError(workspace.decide(conflict.id, reading.group))}>按{reading.group}读数裁定</Button>)}
          </div>}
    </article>)}
    {pending.length > 0 && <p className="feedback" role="status">{pending.length} 处争议待裁定：其余改动已照常入图，这些物件暂按原有读数保留。</p>}
    {error && <p className="feedback" role="alert">{error}</p>}
    {!pending.length && conflicts.length > 0 && <small>其余改动已照常入图；已裁定物件按选定读数重新演算后才可签发。</small>}
  </section>
}
