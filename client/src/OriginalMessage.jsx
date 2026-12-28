import { MessageSquareQuote, ChevronDown } from 'lucide-react'

export default function OriginalMessage({ text, collapsible = false, defaultOpen = false, compact = false }) {
  const note = 'Quotes on each finding come directly from this wording. Always confirm shared meaning with your client.'

  if (collapsible) {
    return (
      <details className={'source-card is-collapsible' + (compact ? ' is-compact' : '')} open={defaultOpen || undefined}>
        <summary className="source-summary">
          <span className="source-title">
            <MessageSquareQuote size={16} aria-hidden="true" />
            Original client message
          </span>
          <ChevronDown size={16} className="disclosure-chevron" aria-hidden="true" />
        </summary>
        <div className="source-body">
          <p className="verbatim source-text">{text}</p>
          <p className="source-note">{note}</p>
        </div>
      </details>
    )
  }

  return (
    <section className={'source-card' + (compact ? ' is-compact' : '')} aria-label="Original client message">
      <div className="source-head">
        <span className="source-title">
          <MessageSquareQuote size={16} aria-hidden="true" />
          Original client message
        </span>
        <span className="source-badge">Exact wording</span>
      </div>
      <p className="verbatim source-text">{text}</p>
      <p className="source-note">{note}</p>
    </section>
  )
}

