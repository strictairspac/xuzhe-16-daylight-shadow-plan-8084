import { useState } from 'react'
import { sampleDrafts } from '../domain/drafts'
import type { MeasurementDraft } from '../core/types'
import { meta, rowTime } from '../core/workspace'
import { originLabel } from '../core/merge'
import { Button } from '../library'
import { useWorkspace, workspace } from '../store'

function DraftRow({ draft }: { draft: MeasurementDraft }) {
  return <li>
    <div><h3>{draft.group}测量稿</h3>
      <p>{draft.itemIds.length} 处物件 · 原点 {originLabel(draft.origin)} · {rowTime(draft.at)}</p></div>
    <span className="pill neutral">已合并</span>
  </li>
}

export default function DraftMergePanel() {
  const { drafts, role } = useWorkspace()
  const [text, setText] = useState('')
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string }>()
  function merge(source: string) {
    const before = workspace.state().drafts.length
    const message = workspace.importDraft(source)
    const added = workspace.state().drafts.length > before
    if (added) {
      setFeedback({ ok: true, text: '测量稿已合并：读数已换回底图坐标，无争议的改动已入图。' })
      setText('')
    } else {
      setFeedback({ ok: false, text: message || '没有可合并的读数。' })
    }
  }  async function upload(file: File | undefined) {
    if (!file) return
    try {
      const source = await file.text()
      setText(source)
      merge(source)
    } catch {
      setFeedback({ ok: false, text: '无法读取这份文件，请改用粘贴。' })
    }
  }
  function sample(which: 'east' | 'west') {
    setText(sampleDrafts[which])
    setFeedback(undefined)
  }
  return <section className="panel merge-panel">
    <h2>合并离线测量稿</h2>
    <p>两组可各自另设测量原点。合并时把读数加上本组原点，换回底图坐标后再逐项比对。同一物件两组都改过且量得不同，先列为争议留待裁定；其余改动照常入图。</p>
    <label className="field"><span>测量稿 JSON</span>
      <textarea rows={7} spellCheck={false} value={text} placeholder='{"group":"东组","origin":{"east":0,"north":0},"items":[{"id":"C01","east":0,"north":0,"width":6,"depth":4,"height":3}]}'
        onChange={event => setText(event.target.value)} /></label>
    <div className="actions action-row">
      <Button primary type="button" disabled={role !== 'operator'} onClick={() => merge(text)}>合并测量稿</Button>
      <label className="app-button secondary file-button"><span>导入文件</span><input type="file" accept="application/json,.json" hidden disabled={role !== 'operator'}
        onChange={event => { void upload(event.target.files?.[0]); event.target.value = '' }} /></label>
      <Button type="button" onClick={() => sample('east')}>载入东组样例稿</Button>
      <Button type="button" onClick={() => sample('west')}>载入西组样例稿</Button>
    </div>
    {feedback && <p className={feedback.ok ? 'feedback success' : 'feedback'} role="status">{feedback.text}</p>}
    {drafts.length > 0 && <ul className="draft-list">{drafts.map(draft => <DraftRow key={draft.draftId} draft={draft} />)}</ul>}
    <small>{meta.modules[1]}已入图 {drafts.length} 份测量稿。重试同一份稿不会重复入图，也不会撤销已有裁定。</small>
  </section>
}
