import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  LoaderCircle,
  ShieldCheck,
  Trash2,
  Store,
  Smartphone,
  PenTool,
  AlertCircle,
  CheckCircle2,
  ListChecks,
  MessagesSquare,
  FileText,
} from 'lucide-react'

const examples = [
  ['Bakery website', Store, 'Build a bakery homepage ASAP. Add a contact form. No checkout.'],
  ['Mobile app', Smartphone, 'We need a simple habit tracker for Android. Users should create daily habits and see a weekly summary. Maybe add reminders if the budget allows. We will supply the icons.'],
  ['Brand design', PenTool, 'Design a logo and a colour palette for our new cycling club. Deliver the logo as SVG and PNG by 15 March 2027. No merchandise designs. We want a modern look.'],
]

const limit = __REQUEST_LIMIT__
const format = n => n.toLocaleString('en-US')

export default function RequestInput({ text, update, busy, submit, error, hasResult, stale, onViewReview }) {
  const [attempted, setAttempted] = useState(false)
  const input = useRef(null)
  const action = useRef(null)

  useEffect(() => {
    if (error) action.current?.focus()
  }, [error])

  const count = Array.from(text).length
  const overLimit = count > limit
  const issue = overLimit
    ? 'Shorten the request to ' + format(limit) + ' characters.'
    : !text.trim() && (attempted || text)
      ? 'Enter a client request first.'
      : ''

  function populate(value) {
    setAttempted(false)
    update(value)
    input.current?.focus()
  }

  return (
    <section className="stage-shell stage-request" aria-labelledby="request-heading">
      <div className="stage-intro">
        <p className="eyebrow">Request</p>
        <h1 id="request-heading">Paste your client’s message</h1>
        <p className="stage-subtitle">
          Drop in an email, chat thread, or meeting note. BriefReady turns it into clear requirements, follow-up questions, and an editable project brief.
        </p>
      </div>

      {hasResult && !busy && (
        <div className={'context-banner' + (stale ? ' is-warning' : '')} role="status">
          <div className="context-banner-copy">
            {stale ? <AlertCircle size={17} aria-hidden="true" /> : <CheckCircle2 size={17} aria-hidden="true" />}
            <span>
              {stale
                ? 'Your previous review is still saved. Analyse again to update it for your changes.'
                : 'You already have a review saved for this message.'}
            </span>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onViewReview}>
            Back to review
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="request-layout">
        <form
          className="surface composer-card"
          onSubmit={event => {
            event.preventDefault()
            setAttempted(true)
            if (issue || !text.trim()) return input.current?.focus()
            submit()
          }}
        >
          <div className="composer-head">
            <label htmlFor="request" className="composer-label">Client message</label>
            <button
              type="button"
              className="btn-link"
              disabled={!text || busy}
              onClick={() => populate('')}
            >
              <Trash2 size={15} aria-hidden="true" />
              Clear
            </button>
          </div>

          <div className={'composer-editor' + (issue ? ' has-error' : '')}>
            <textarea
              id="request"
              ref={input}
              value={text}
              disabled={busy}
              aria-invalid={!!issue}
              aria-describedby="count privacy issue"
              placeholder="Paste your client’s email, chat message, or project notes here…"
              onChange={event => update(event.target.value)}
            />
            <div className="composer-editor-foot">
              <span className="composer-hint">Include goals, features, deadlines, or exclusions if mentioned.</span>
              <span id="count" className={overLimit ? 'is-danger' : ''}>
                {format(count)} / {format(limit)}
              </span>
            </div>
          </div>

          <div id="issue" role="alert" className="inline-error">
            {issue || error ? (
              <>
                <AlertCircle size={16} aria-hidden="true" />
                <span>{issue || error}</span>
              </>
            ) : null}
          </div>

          <div className="examples-block">
            <p className="examples-label">Or try a sample request</p>
            <div className="examples-row" aria-label="Synthetic examples" role="group">
              {examples.map(([name, Icon, value]) => (
                <button
                  key={name}
                  type="button"
                  className="btn btn-example"
                  disabled={busy}
                  onClick={() => populate(value)}
                >
                  <Icon size={15} aria-hidden="true" />
                  {name}
                </button>
              ))}
            </div>
          </div>

          <div className="composer-actions">
            <p id="privacy" className="privacy-note">
              <ShieldCheck size={16} aria-hidden="true" />
              <span>Requests are sent to Google Gemini for analysis. Remove sensitive or confidential information first.</span>
            </p>
            <button ref={action} className="btn btn-primary btn-lg composer-submit" disabled={busy}>
              {busy ? (
                <>
                  <LoaderCircle size={18} className="motion-safe:animate-spin" aria-hidden="true" />
                  Analysing…
                </>
              ) : (
                <>
                  {error ? 'Retry analysis' : 'Analyse request'}
                  <ArrowRight size={18} aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </form>

        <aside className="guide-rail" aria-label="What happens next">
          <h2 className="guide-title">What you’ll get</h2>
          <ul className="guide-list">
            <li>
              <span className="guide-icon" aria-hidden="true"><ListChecks size={17} /></span>
              <div>
                <strong>Requirements checked against quotes</strong>
                <p>See what’s confirmed, unclear, or missing before you quote or start work.</p>
              </div>
            </li>
            <li>
              <span className="guide-icon" aria-hidden="true"><MessagesSquare size={17} /></span>
              <div>
                <strong>Client-ready follow-up questions</strong>
                <p>Edit, remove, or add questions, then copy a polite message to send back.</p>
              </div>
            </li>
            <li>
              <span className="guide-icon" aria-hidden="true"><FileText size={17} /></span>
              <div>
                <strong>Editable brief and checklist</strong>
                <p>Turn agreed scope, exclusions, and deliverables into a clean document.</p>
              </div>
            </li>
          </ul>
          <p className="guide-foot">
            BriefReady matches findings to exact quotes from your text. Always confirm meaning and commitments with your client.
          </p>
        </aside>
      </div>
    </section>
  )
}
