import { ArrowLeft, ArrowRight, AlertCircle, CircleHelp, CircleMinus } from 'lucide-react'
import { changed } from './draft'
import { plural } from './copy'
import OutputEditor from './OutputEditor'
import OriginalMessage from './OriginalMessage'

export default function ClarifyStage({ data, draft, original, updateQuestions, stale, onBack, onNext }) {
  const openItems = [...data.unclear, ...data.missing]
  const dirty = changed(draft.questions, original.questions)

  return (
    <section className="stage-shell stage-clarify" aria-labelledby="clarify-heading">
      <div className="stage-header">
        <div>
          <p className="eyebrow">Clarify</p>
          <h1 id="clarify-heading">Prepare questions for your client</h1>
          <p className="stage-subtitle">
            Tailor, remove, or add questions below. Copy them as a ready-to-send email or chat message.
          </p>
        </div>
      </div>

      {stale && (
        <div className="context-banner is-warning" role="status">
          <div className="context-banner-copy">
            <AlertCircle size={17} aria-hidden="true" />
            <span>These questions are based on your previous analysis.</span>
          </div>
        </div>
      )}

      <div className="clarify-layout">
        <div className="clarify-main">
          <OutputEditor
            kind="questions"
            rows={draft.questions}
            original={original.questions}
            update={updateQuestions}
          />
        </div>

        <aside className="clarify-rail" aria-label="Reference context">
          {openItems.length > 0 && (
            <section className="surface rail-card">
              <div className="rail-card-head">
                <h2>Open points from review</h2>
                <span className="rail-count">{openItems.length}</span>
              </div>
              <p className="rail-copy">Keep these unclear or missing details in mind as you refine your questions.</p>
              <ul className="open-points-list">
                {openItems.map(item => (
                  <li key={item.id}>
                    <span className={'open-point-icon is-' + item.classification} aria-hidden="true">
                      {item.classification === 'unclear' ? <CircleHelp size={14} /> : <CircleMinus size={14} />}
                    </span>
                    <div>
                      <span className="open-point-text">{item.statement}</span>
                      <span className="open-point-status">
                        {item.classification === 'unclear' ? 'Unclear' : 'Missing'}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <OriginalMessage text={data.originalRequest} collapsible compact />
        </aside>
      </div>

      <footer className="stage-footer">
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          <ArrowLeft size={16} aria-hidden="true" />
          Back to Review
        </button>
        <p className="stage-footer-note">
          {dirty
            ? 'Your question edits are saved in this tab.'
            : `${draft.questions.length} ${plural(draft.questions.length, 'question')} included in the copy message.`}
        </p>
        <button type="button" className="btn btn-primary" onClick={onNext}>
          Open brief & checklist
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      </footer>
    </section>
  )
}
