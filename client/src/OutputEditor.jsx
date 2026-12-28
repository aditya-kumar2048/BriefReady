import { useState, useRef } from 'react'
import { Pencil, Plus, RotateCcw, Trash2, Check } from 'lucide-react'
import { changed, formatSection, grouped, names, origin, readable } from './draft'
import { priorityLabel } from './copy'
import CopyAction from './CopyAction'

// Session-local keys work even when a browser blocks secure-context APIs.
let nextManualKey = 0

function groupVariant(group, kind) {
  if (kind !== 'brief') return ''
  if (group === 'Explicit exclusions') return ' is-exclusion'
  if (group === 'Unresolved decisions') return ' is-unresolved'
  return ''
}

export default function OutputEditor({ kind, rows, original, update, variant = 'card', headingRef }) {
  const [editing, setEditing] = useState(false)
  const [focusKey, setFocusKey] = useState(null)
  const internalTitle = useRef(null)
  const title = headingRef || internalTitle

  const isChecklist = kind === 'checklist'
  const isBrief = kind === 'brief'
  const isQuestions = kind === 'questions'
  const noun = isChecklist ? 'item' : isBrief ? 'field' : 'question'
  const dirty = changed(rows, original)
  const completedCount = isChecklist ? rows.filter(r => r.done).length : 0
  const percent = isChecklist && rows.length ? Math.round((completedCount / rows.length) * 100) : 0

  const patch = (key, values) => update(rows.map(r => r.key === key ? { ...r, ...values } : r))

  function add() {
    const key = 'manual-' + nextManualKey++
    const fields = isChecklist ? { done: false } : { group: 'Additional questions', requirementIds: [] }
    update([...rows, { key, text: '', manual: true, ...fields }])
    setFocusKey(key)
    setEditing(true)
  }

  function restore() {
    if (!window.confirm('Discard changes to this section and restore its original wording?')) return
    title.current?.focus()
    update(original.map(row => ({ ...row })))
    setEditing(false)
    setFocusKey(null)
  }

  const copyLabel = isBrief ? 'Copy brief' : isChecklist ? 'Copy checklist' : 'Copy questions'

  return (
    <section className={'surface editor-card is-' + kind + (variant === 'document' ? ' is-document' : '')}>
      <div className="editor-card-head">
        <div className="editor-title-wrap">
          <h2 ref={title} tabIndex={-1}>{isChecklist ? 'Deliverables checklist' : names[kind]}</h2>
          {dirty && <span className="modified-badge">Edited</span>}
        </div>
        <div className="editor-tools">
          {rows.length > 0 && (
            <button
              type="button"
              className={'btn btn-sm ' + (editing ? 'btn-teal-solid' : 'btn-secondary')}
              onClick={() => { setFocusKey(null); setEditing(!editing) }}
            >
              {editing ? <><Check size={14} aria-hidden="true" />Done</> : <><Pencil size={14} aria-hidden="true" />Edit</>}
            </button>
          )}
          {dirty && (
            <button type="button" className="btn btn-sm btn-ghost" onClick={restore}>
              <RotateCcw size={14} aria-hidden="true" />
              Restore
            </button>
          )}
          <CopyAction
            label={copyLabel}
            variant={isQuestions ? 'teal' : 'secondary'}
            className="btn-sm"
            format={() => formatSection(kind, rows, original)}
          />
        </div>
      </div>

      {isChecklist && rows.length > 0 && (
        <div className="checklist-progress" aria-live="polite">
          <div className="checklist-progress-meta">
            <span role="status">{completedCount} of {rows.length} complete</span>
            <span>{percent}%</span>
          </div>
          <div className="progress-track" aria-hidden="true">
            <div className="progress-fill" style={{ width: percent + '%' }} />
          </div>
        </div>
      )}

      {dirty && (
        <p className="edit-banner">
          Updated in this tab only. Your original review isn’t changed, and edits don’t mean the client has approved them.
        </p>
      )}

      {isQuestions && rows.length > 0 && !editing && (
        <p className="message-salutation">
          “Hi, could you clarify the following before we agree on the scope?”
        </p>
      )}

      {!rows.length && (
        <div className="empty-section">
          <p>
            {isBrief
              ? 'No draft details yet.'
              : isChecklist
                ? 'No deliverables added yet. You can add your own items below.'
                : 'No questions left to ask. Add a question below or restore the defaults.'}
          </p>
        </div>
      )}

      <div className="editor-groups">
        {grouped(rows).map(([group, items]) => {
          const priority = items[0]?.priority
          const hint = isQuestions ? priorityLabel(priority) : ''
          return (
            <section key={group || kind} className={'editor-group' + groupVariant(group, kind)}>
              {group && (
                <div className="editor-group-head">
                  <h3 className={priority ? 'priority-title is-' + priority : ''}>
                    {priority && <span className="priority-dot" aria-hidden="true" />}
                    {group}
                  </h3>
                  {hint && <span className="priority-hint">{hint}</span>}
                </div>
              )}
              <div className="editor-rows">
                {items.map(row => {
                  const tag = origin(row, original)
                  const label = row.category ? readable(row.category) : group || 'Deliverable'
                  const number = rows.indexOf(row) + 1
                  return (
                    <div key={row.key} className={'editor-row' + (editing ? ' is-editing' : '') + (row.done ? ' is-done' : '')}>
                      {isChecklist && (
                        <input
                          type="checkbox"
                          checked={row.done}
                          aria-label={'Complete ' + (row.text || 'item ' + number)}
                          onChange={e => patch(row.key, { done: e.target.checked })}
                        />
                      )}
                      {isQuestions && !editing && (
                        <span className="question-index" aria-hidden="true">{items.indexOf(row) + 1}.</span>
                      )}
                      <div className="editor-row-main">
                        {(tag || row.category) && (
                          <div className="editor-row-meta">
                            {row.category && <span className="row-category">{label}</span>}
                            {tag && <span className="row-origin">{tag}</span>}
                          </div>
                        )}
                        {editing ? (
                          <textarea
                            aria-label={label + ' ' + number}
                            value={row.text}
                            autoFocus={focusKey === row.key}
                            placeholder="To be confirmed"
                            onChange={e => patch(row.key, { text: e.target.value })}
                          />
                        ) : (
                          <p className={'verbatim editor-text' + (row.done ? ' is-completed' : '') + (!row.text.trim() ? ' is-placeholder' : '')}>
                            {row.text.trim() ? row.text : 'To be confirmed'}
                          </p>
                        )}
                      </div>
                      {editing && !isBrief && (
                        <button
                          type="button"
                          className="icon-btn is-danger"
                          aria-label={'Remove ' + noun + ' ' + number}
                          onClick={() => {
                            title.current?.focus()
                            update(rows.filter(r => r.key !== row.key))
                          }}
                        >
                          <Trash2 size={16} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>

      {isQuestions && rows.length > 0 && !editing && (
        <p className="message-signoff">“Thank you!”</p>
      )}

      {!isBrief && (
        <button type="button" className="btn btn-add" onClick={add}>
          <Plus size={16} aria-hidden="true" />
          Add {noun}
        </button>
      )}
    </section>
  )
}
