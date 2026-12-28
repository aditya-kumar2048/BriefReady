import { ArrowLeft, ArrowRight, AlertCircle, ChevronDown, Quote, LoaderCircle } from 'lucide-react'
import { STATUS_META, categoryLabel, plainReason, plural } from './copy'
import { formatReview } from './draft'
import CopyAction from './CopyAction'
import OriginalMessage from './OriginalMessage'

function RequirementCard({ row }) {
  const key = STATUS_META[row.classification] ? row.classification : 'rejected'
  const meta = STATUS_META[key]
  const Icon = meta.icon
  const reason = plainReason(row.reason)
  const category = categoryLabel(row.category, row.classification)
  const showQuote = row.match === 'exact' && row.evidence

  return (
    <article className={'req-card is-' + key}>
      <div className="req-meta">
        <span className={'status-pill is-' + key}>
          <Icon size={13} aria-hidden="true" />
          {meta.label}
        </span>
        {category && <span className="req-category">{category}</span>}
        {row.humanReview && key !== 'missing' && (
          <span className="review-flag">Needs a look</span>
        )}
      </div>

      <h3 className="req-statement">{row.statement}</h3>

      {showQuote && (
        <figure className="quote-box">
          <figcaption className="quote-label">
            <Quote size={12} aria-hidden="true" />
            Client’s exact words
          </figcaption>
          <blockquote className="verbatim">{row.evidence}</blockquote>
        </figure>
      )}

      <details className="req-details">
        <summary>
          <span>{meta.disclosure}</span>
          <ChevronDown size={15} className="disclosure-chevron" aria-hidden="true" />
        </summary>
        <div className="req-details-body">
          <p>{reason.text}</p>
          {reason.raw && reason.raw !== reason.text && (
            <p className="req-details-tech">Check note: {reason.raw}</p>
          )}
        </div>
      </details>
    </article>
  )
}

export function ReviewLoading() {
  return (
    <section className="stage-shell stage-loading" aria-busy="true" aria-labelledby="loading-heading">
      <div className="surface loading-card">
        <div className="loading-icon" aria-hidden="true">
          <LoaderCircle size={30} className="motion-safe:animate-spin" />
        </div>
        <h1 id="loading-heading">Reviewing your client’s message…</h1>
        <p>Checking each detail against exact quotes from the request. This usually takes a few seconds.</p>
        <div className="skeleton-stack" aria-hidden="true">
          <div className="skeleton-row">
            <span className="skeleton-pill" />
            <span className="skeleton-line is-wide" />
            <span className="skeleton-line is-quote" />
          </div>
          <div className="skeleton-row">
            <span className="skeleton-pill" />
            <span className="skeleton-line is-mid" />
          </div>
          <div className="skeleton-row">
            <span className="skeleton-pill" />
            <span className="skeleton-line is-wide" />
          </div>
        </div>
      </div>
    </section>
  )
}

const FILTER_KEYS = ['all', 'confirmed', 'unclear', 'missing']

export default function ReviewStage({ data, draft, original, filter, setFilter, stale, onBack, onNext }) {
  const total = data.confirmed.length + data.unclear.length + data.missing.length
  const visibleGroups = FILTER_KEYS.slice(1).filter(key => filter === 'all' || filter === key)
  const visibleCount = visibleGroups.reduce((sum, key) => sum + data[key].length, 0)
  const openCount = draft.questions.length

  return (
    <section className="stage-shell stage-review" aria-labelledby="review-heading">
      <div className="stage-header">
        <div>
          <p className="eyebrow">Review</p>
          <h1 id="review-heading">Check what’s clear and what’s missing</h1>
          <p className="stage-subtitle">
            Every finding below is checked against the client’s exact wording. Expand any item to see why it was sorted that way.
          </p>
        </div>
        <div className="stage-header-actions">
          <CopyAction
            label="Copy complete review"
            format={() => formatReview(data, draft, original)}
          />
        </div>
      </div>

      {stale && (
        <div className="context-banner is-warning" role="status">
          <div className="context-banner-copy">
            <AlertCircle size={17} aria-hidden="true" />
            <span>Showing your previous analysis. Edit or re-analyse the message to review your latest changes.</span>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
            Back to Request
          </button>
        </div>
      )}

      <div className="filter-bar" role="group" aria-label="Filter requirements by status">
        {FILTER_KEYS.map(key => {
          const active = filter === key
          const count = key === 'all' ? total : data[key].length
          const meta = STATUS_META[key]
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              className={'filter-pill' + (active ? ' is-active' : '') + (key !== 'all' ? ' is-' + key : '')}
              onClick={() => setFilter(key)}
            >
              {key !== 'all' && <span className="filter-dot" aria-hidden="true" />}
              <span>{meta ? meta.label : 'All findings'}</span>
              <span className="filter-count">{count}</span>
            </button>
          )
        })}
        {data.rejected.length > 0 && (
          <a href="#set-aside" className="filter-jump">
            {data.rejected.length} not verified
          </a>
        )}
      </div>

      <div className="review-layout">
        <div className="review-source-desktop">
          <OriginalMessage text={data.originalRequest} />
        </div>
        <div className="review-source-mobile">
          <OriginalMessage text={data.originalRequest} collapsible />
        </div>

        <div className="review-findings">
          {visibleCount === 0 ? (
            <div className="surface empty-inline" role="status">
              <h2>No {filter === 'all' ? 'findings' : STATUS_META[filter].label.toLowerCase() + ' items'} here</h2>
              <p>
                {filter === 'all'
                  ? 'No requirements were identified in this message. Try adding more detail on the Request step.'
                  : 'Try switching back to All findings to review the rest of the message.'}
              </p>
              {filter !== 'all' && (
                <button type="button" className="btn btn-secondary" onClick={() => setFilter('all')}>
                  Show all findings
                </button>
              )}
            </div>
          ) : (
            visibleGroups.map(key => {
              const items = data[key]
              if (!items.length) return null
              const meta = STATUS_META[key]
              return (
                <section key={key} className="finding-group" aria-labelledby={'group-' + key}>
                  <header className="finding-group-head">
                    <h2 id={'group-' + key} className={'finding-group-title is-' + key}>
                      {meta.summaryTitle}
                      <span className="finding-group-count">{items.length}</span>
                    </h2>
                    <p>{meta.description}</p>
                  </header>
                  <div className="finding-stack">
                    {items.map(row => <RequirementCard key={row.id} row={row} />)}
                  </div>
                </section>
              )
            })
          )}

          {data.rejected.length > 0 && (
            <section id="set-aside" className="rejected-section" aria-labelledby="rejected-heading">
              <header className="finding-group-head">
                <h2 id="rejected-heading" className="finding-group-title is-rejected">
                  Set aside — couldn’t verify
                  <span className="finding-group-count">{data.rejected.length}</span>
                </h2>
                <p>These suggestions weren’t backed by an exact quote from the client’s message, so they’re excluded from your draft.</p>
              </header>
              <div className="finding-stack">
                {data.rejected.map(row => <RequirementCard key={row.id} row={row} />)}
              </div>
            </section>
          )}
        </div>
      </div>

      <footer className="stage-footer">
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          <ArrowLeft size={16} aria-hidden="true" />
          Back to Request
        </button>
        <p className="stage-footer-note">
          {openCount > 0
            ? `${openCount} ${plural(openCount, 'question')} ready to review for your client.`
            : 'No open questions flagged — continue to your brief and checklist.'}
        </p>
        <button type="button" className="btn btn-primary" onClick={onNext}>
          Prepare questions
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      </footer>
    </section>
  )
}

