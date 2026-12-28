import { ArrowLeft, AlertCircle, RotateCcw } from 'lucide-react'
import { formatReview } from './draft'
import CopyAction from './CopyAction'
import OutputEditor from './OutputEditor'
import OriginalMessage from './OriginalMessage'

export default function BriefStage({
  data,
  draft,
  original,
  updateBrief,
  updateChecklist,
  stale,
  onBack,
  onStartNew,
}) {
  return (
    <section className="stage-shell stage-brief" aria-labelledby="brief-heading">
      <div className="stage-header">
        <div>
          <p className="eyebrow">Brief</p>
          <h1 id="brief-heading">Your project brief & checklist</h1>
          <p className="stage-subtitle">
            Polish this document before sending it to your client, and tick off deliverables as you work.
          </p>
        </div>
        <div className="stage-header-actions">
          <CopyAction
            label="Copy complete review"
            variant="teal"
            format={() => formatReview(data, draft, original)}
          />
        </div>
      </div>

      {stale && (
        <div className="context-banner is-warning" role="status">
          <div className="context-banner-copy">
            <AlertCircle size={17} aria-hidden="true" />
            <span>Showing the brief from your previous analysis.</span>
          </div>
        </div>
      )}

      <div className="brief-jump" role="navigation" aria-label="Jump to section">
        <a href="#brief-doc" className="btn btn-secondary btn-sm">Project brief</a>
        <a href="#checklist-panel" className="btn btn-secondary btn-sm">Checklist ({draft.checklist.length})</a>
      </div>

      <div className="brief-layout">
        <div id="brief-doc" className="brief-doc-col">
          <OutputEditor
            kind="brief"
            variant="document"
            rows={draft.brief}
            original={original.brief}
            update={updateBrief}
          />
        </div>

        <aside id="checklist-panel" className="brief-checklist-col" aria-label="Deliverables checklist">
          <OutputEditor
            kind="checklist"
            rows={draft.checklist}
            original={original.checklist}
            update={updateChecklist}
          />
        </aside>
      </div>

      <div className="brief-source-wrap">
        <OriginalMessage text={data.originalRequest} collapsible compact />
      </div>

      <footer className="stage-footer">
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          <ArrowLeft size={16} aria-hidden="true" />
          Back to Clarify
        </button>
        <p className="stage-footer-note">
          Drafts stay in this browser tab. Review details with your client before starting work.
        </p>
        <button type="button" className="btn btn-secondary" onClick={onStartNew}>
          <RotateCcw size={15} aria-hidden="true" />
          Start new request
        </button>
      </footer>
    </section>
  )
}

