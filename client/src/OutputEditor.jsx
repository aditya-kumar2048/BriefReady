import { useState, useRef } from 'react'
import { Pencil, Plus, RotateCcw, Trash2, Check } from 'lucide-react'
import { changed, formatSection, grouped, names, origin, readable } from './draft'
import CopyAction from './CopyAction'

// Session-local keys work even when a browser blocks secure-context APIs.
let nextManualKey = 0

export default function OutputEditor({ kind, rows, original, update }) {
  const [editing, setEditing] = useState(false)
  const [focusKey, setFocusKey] = useState(null)
  const title = useRef(null)
  const checklist = kind === 'checklist'
  const brief = kind === 'brief'
  const noun = checklist ? 'item' : brief ? 'field' : 'question'
  const dirty = changed(rows, original)
  const patch = (key, values) => update(rows.map(r => r.key === key ? { ...r, ...values } : r))

  function add() {
    const key = 'manual-' + nextManualKey++
    const fields = checklist ? { done: false } : { group: 'Additional questions', requirementIds: [] }
    update([...rows, { key, text: '', manual: true, ...fields }])
    setFocusKey(key)
    setEditing(true)
  }

  function restore() {
    if (!window.confirm('Discard changes to this section and restore its generated content?')) return
    title.current.focus()
    update(original.map(row => ({ ...row })))
    setEditing(false)
    setFocusKey(null)
  }

  return <section className="draft">
    <div className="draft-title">
      <h2 ref={title} tabIndex={-1}>{names[kind]}</h2>
      <span className="meta" role="status">{checklist && rows.filter(r => r.done).length + ' of ' + rows.length + ' complete'}</span>
    </div>
    <div className="tools">
      {!!rows.length && <button className="chip" onClick={() => { setFocusKey(null); setEditing(!editing) }}>
        {editing ? <><Check/>Done</> : <><Pencil/>Edit</>}
      </button>}
      {dirty && <button className="chip" onClick={restore}><RotateCcw/>Restore</button>}
      <CopyAction label={'Copy ' + kind} format={() => formatSection(kind, rows, original)}/>
    </div>
    {dirty && <p className="edit-note">Manually modified. Changes stay in this tab and do not change the source review or imply client approval.</p>}
    {!rows.length && <p className="note">No {brief ? 'draft details' : checklist ? 'deliverables' : 'questions'} yet.</p>}
    {grouped(rows).map(([group, items]) => <section key={group || kind} className="group">
      {group && <h3 className={items[0].priority}>{group}</h3>}
      {items.map(row => {
        const tag = origin(row, original)
        const label = row.category ? readable(row.category) : group || 'Deliverable'
        const number = rows.indexOf(row) + 1
        return <div key={row.key} className="draft-row">
          {checklist && <input type="checkbox" checked={row.done}
            aria-label={'Complete ' + (row.text || 'item ' + number)}
            onChange={e => patch(row.key, { done: e.target.checked })}/>}
          <div className="min-w-0 flex-1">
            {(tag || row.category) && <div className="row-label">
              {row.category && label}{tag && <span>{tag}</span>}
            </div>}
            {editing ? <textarea aria-label={label + ' ' + number} value={row.text}
              autoFocus={focusKey === row.key} placeholder="To be confirmed"
              onChange={e => patch(row.key, { text: e.target.value })}/> :
              <p className={'verbatim' + (row.done ? ' completed' : '')}>{row.text.trim() ? row.text : 'To be confirmed'}</p>}
          </div>
          {editing && !brief && <button className="remove" aria-label={'Remove ' + noun + ' ' + number}
            onClick={() => {
              title.current.focus()
              update(rows.filter(r => r.key !== row.key))
            }}><Trash2/></button>}
        </div>
      })}
    </section>)}
    {!brief && <button className="chip add" onClick={add}><Plus/>Add {noun}</button>}
  </section>
}
