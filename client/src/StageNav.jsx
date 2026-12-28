import { Check } from 'lucide-react'
import { STAGES } from './copy'

export default function StageNav({ stage, hasResult, busy, modified, onSelect }) {
  const activeIndex = STAGES.findIndex(item => item.id === stage)

  return (
    <nav className="stage-nav" aria-label="Workflow stages">
      <ol className="stage-list">
        {STAGES.map((item, index) => {
          const Icon = item.icon
          const current = item.id === stage
          const unlocked = item.id === 'request' || hasResult
          const completed = hasResult && index < activeIndex
          const hasEdits = Boolean(modified?.[item.id])

          return (
            <li key={item.id} className="stage-item">
              <button
                type="button"
                className={
                  'stage-btn' +
                  (current ? ' is-current' : '') +
                  (completed ? ' is-complete' : '') +
                  (!unlocked ? ' is-locked' : '')
                }
                aria-current={current ? 'step' : undefined}
                disabled={busy || !unlocked}
                onClick={() => onSelect(item.id)}
              >
                <span className="stage-marker" aria-hidden="true">
                  {completed && !current ? <Check size={14} strokeWidth={2.5} /> : <Icon size={15} strokeWidth={2} />}
                </span>
                <span className="stage-copy">
                  <span className="stage-label">
                    {item.label}
                    {hasEdits && (
                      <span className="stage-dot" title="Contains manual edits" aria-label="(edited)" />
                    )}
                  </span>
                  <span className="stage-detail">{item.detail}</span>
                </span>
              </button>
              {index < STAGES.length - 1 && (
                <span
                  className={'stage-connector' + (index < activeIndex && hasResult ? ' is-filled' : '')}
                  aria-hidden="true"
                />
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

