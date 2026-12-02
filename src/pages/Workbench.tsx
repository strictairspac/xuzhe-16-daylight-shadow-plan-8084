import { useState } from 'react'
import { Link } from 'react-router-dom'
import { meta } from '../core/workspace'
import { controls, scenarios } from '../domain/controls'
import { useWorkspace, workspace } from '../store'
import { Button } from '../library'
import FieldInput from '../components/FieldInput'
import ResultPanel from '../components/ResultPanel'
import ScenarioPicker from '../components/ScenarioPicker'
import SectionHead from '../components/SectionHead'

export default function Workbench() {
  const { items, role, runs, conflicts } = useWorkspace()
  const [scenarioIndex, setScenario] = useState(0)
  const [values, setValues] = useState({ ...scenarios[0].values })
  const [excluded, setExcluded] = useState<string[]>([])
  const [trialGroup, setTrialGroup] = useState('')
  const [trialConflictId, setTrialConflictId] = useState('')
  const [error, setError] = useState('')
  const run = runs[0]
  const selected = items.filter(item => !excluded.includes(item.id)).map(item => item.id)
  const pending = conflicts.filter(conflict => conflict.status === 'pending' && selected.includes(conflict.itemId))
  const trialConflict = conflicts.find(conflict => conflict.id === trialConflictId && conflict.status === 'pending')
  const selectedIds = new Set(selected)
  const excludedPending = conflicts.filter(conflict => conflict.status === 'pending' && !selectedIds.has(conflict.itemId))
  function choose(index: number) {
    setScenario(index)
    setValues({ ...scenarios[index].values })
    setError('')
  }
  function toggle(id: string) {
    setExcluded(excluded.includes(id) ? excluded.filter(value => value !== id) : [...excluded, id])
  }
  const trial = trialConflict && trialGroup ? { conflictId: trialConflict.id, group: trialGroup } : undefined
  return <main>
    <SectionHead title={meta.modules[2]} hint="选择方案与输入记录，生成可以复核的结果。有争议的物件可先按两组读数分别试算。" />
    <div className="work-grid">
      <form className="panel" noValidate onSubmit={event => {
        event.preventDefault()
        setError(workspace.run(values, scenarios[scenarioIndex].name, selected, trial))
      }}>
        <h2>演算方案</h2><ScenarioPicker active={scenarioIndex} onChoose={choose} />
        <div className="form-grid compact">
          {controls.map(field => <FieldInput key={field.key} field={field} value={values[field.key] ?? ''}
            onValue={value => setValues({ ...values, [field.key]: value })} />)}
        </div>
        <fieldset className="checklist"><legend>输入记录</legend>
          {items.map(item => <label key={item.id}><input type="checkbox" checked={!excluded.includes(item.id)} onChange={() => toggle(item.id)} />{item.name}</label>)}
        </fieldset>
        {pending.length > 0 && <fieldset className="checklist trial-picker"><legend>争议物件试算（可选）</legend>
          <select value={trialConflictId} onChange={event => { setTrialConflictId(event.target.value); setTrialGroup('') }}>
            <option value="">不指定，按底图当前读数演算</option>
            {pending.map(conflict => <option key={conflict.id} value={conflict.id}>{conflict.itemName}（{conflict.itemId}）</option>)}
          </select>
          {trialConflict && <div className="reading-grid">{trialConflict.candidates.map(reading => <label key={reading.group} className="reading-choice trial-choice">
            <input type="radio" name="trial-group" checked={trialGroup === reading.group} onChange={() => setTrialGroup(reading.group)} />
            <strong>{reading.group}</strong>
            <small>东 {Number(reading.values.east).toFixed(2)} · 北 {Number(reading.values.north).toFixed(2)} · 宽 {Number(reading.values.width).toFixed(2)} · 深 {Number(reading.values.depth).toFixed(2)} · 高 {Number(reading.values.height).toFixed(2)}</small>
          </label>)}</div>}
        </fieldset>}
        <div className="actions"><Button primary type="submit" disabled={role === 'reader'}>{trial ? '按选定读数试算' : meta.action}</Button>
          {run && <Link className="app-link" to="/handoff">转到{meta.modules[3]}</Link>}
        </div>
        {pending.length > 0 && <p className="feedback" role="status">{pending.map(conflict => conflict.itemName).join('、')}仍有争议：整场演算只作草稿，裁定后须按选定读数重新演算才可签发。{excludedPending.length > 0 && ' 未列入输入的争议物件不参与本次演算。'}</p>}
        {trial && <p className="feedback" role="status">本次按{trialConflict?.candidates.find(reading => reading.group === trialGroup)?.group}读数试算{trialConflict?.itemName}，保存为试算稿，仅供两组比对。</p>}
        {error && <p className="feedback" role="alert">{error}</p>}
      </form>
      {run ? <div className="result-stack">
        {run.trial && <section className="panel trial-note"><span className="pill warn">试算稿</span>
          <p>按{run.trial.group}读数试算{run.trial.itemName}。试算结果仅供比对，不能签发；裁定后需按选定读数重新演算。</p></section>}
        <ResultPanel result={run.result} />
      </div> : <section className="panel"><h2>等待演算</h2><p>{meta.method}</p></section>}
    </div>
  </main>
}
