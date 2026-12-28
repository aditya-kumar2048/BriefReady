import { useState } from 'react'
import { ListFilter, MessagesSquare, FileText, ListChecks, CircleCheck, CircleHelp, CircleMinus, LoaderCircle } from 'lucide-react'

const views = [
  ['Requirements', ListFilter, 'Your review will appear here', 'Analyse a client request to see what’s confirmed, unclear or missing.'],
  ['Questions', MessagesSquare, 'Client questions', 'Analyse a request to see clarification questions grouped by priority.'],
  ['Draft brief', FileText, 'Project brief', 'Analyse a request to see supported scope, exclusions and open decisions.'],
  ['Checklist', ListChecks, 'Deliverables checklist', 'Analyse a request to see the confirmed work to deliver.'],
]
const labels = { confirmed: 'Confirmed', unclear: 'Unclear', missing: 'Missing' }
const icons = { confirmed: CircleCheck, unclear: CircleHelp, missing: CircleMinus }
const readable = value => value.replaceAll('_', ' ').replace(/^./, c => c.toUpperCase())

function Requirement({ row }) {
  return <article>
    <div className="flex flex-wrap gap-2 items-center meta">
      <strong className={row.classification}>{labels[row.classification] || 'Unsupported'}</strong>
      {row.category === 'exclusion' ? 'Exclusion · out of scope' : readable(row.category)}
    </div>
    <h3>{row.statement}</h3>
    {row.match === 'exact' && row.evidence && <blockquote className="verbatim">{row.evidence}</blockquote>}
    <p>{row.humanReview && <b>Review needed · </b>}{row.reason}</p>
  </article>
}

function Requirements({ data }) {
  const [filter, setFilter] = useState('all')
  const rows = Object.keys(labels).filter(k => filter === 'all' || k === filter).flatMap(k => data[k])
  return <>
    <div className="flex flex-wrap gap-2">
      {['all', ...Object.keys(labels)].map(key => <button key={key} aria-pressed={filter === key}
        className={'chip ' + key} onClick={() => setFilter(key)}>{labels[key] || 'All'} {key !== 'all' && data[key].length}</button>)}
    </div>
    <p className="note">Check interpretations with your client. An exact quote doesn’t guarantee meaning or approval.</p>
    {!rows.length && <p role="status">No requirements in this view.</p>}
    {rows.map(row => <Requirement key={row.id} row={row}/>)}
    {!!data.rejected.length && <section className="rejected"><h2>Review required · {data.rejected.length}</h2>
      <p>These suggestions lack valid evidence and are excluded from the draft.</p>
      {data.rejected.map(row => <Requirement key={row.id} row={row}/>)}</section>}
  </>
}

function Questions({ items }) {
  if (!items.length) return <p>No clarification questions were generated.</p>
  return ['high', 'medium', 'low'].map(level => {
    const group = items.filter(q => q.priority === level)
    return group.length > 0 && <section key={level} className="group">
      <h3 className={level}>{readable(level)} priority</h3>
      <ol className="list-decimal pl-5">{group.map(q => <li key={q.text}>{q.text}</li>)}</ol>
    </section>
  })
}

const sections = { overview: 'Project overview', scope: 'Confirmed scope', features: 'Features',
  constraints: 'Constraints', exclusions: 'Explicit exclusions', deadlines: 'Deadlines',
  responsibilities: 'Responsibilities', acceptanceCriteria: 'Acceptance criteria', unresolved: 'Unresolved decisions' }

function Draft({ brief }) {
  const keys = Object.keys(sections).filter(k => brief[k]?.length)
  return keys.length ? keys.map(k => <section key={k} className="group">
    <h3>{sections[k]}</h3>
    <ul className="list-disc pl-5">{brief[k].map(item => <li key={item.requirementId}>
      {item.category && readable(item.category) + ' — '}{item.text}</li>)}</ul>
  </section>) : <p>No supported details for a draft yet.</p>
}

export default function ReviewWorkspace({ data, busy }) {
  const [view, setView] = useState(0)
  return <section className="panel output" aria-busy={busy}>
    <div className="views" role="group" aria-label="Review sections">
      {views.map(([label, Icon], i) => <button key={label} disabled={busy} aria-pressed={view === i}
        onClick={() => setView(i)}><Icon/>{label}</button>)}
    </div>
    {busy || !data ? <div className="empty">
      {busy ? <LoaderCircle size={40} className="motion-safe:animate-spin text-teal-700"/> : <img src="/review.svg" alt=""/>}
      <h2>{busy ? 'Analysing your request…' : views[view][2]}</h2>
      <p>{busy ? 'Extracting requirements and checking source quotations. This may take a moment.' : views[view][3]}</p>
      {!busy && !view && <div className="legend">{Object.entries(labels).map(([key, name]) => {
        const Icon = icons[key]
        return <span key={key} className={key}><Icon/>{name}</span>
      })}</div>}
    </div> : <div className="results">
      {view === 0 && <Requirements data={data}/>}
      {view === 1 && <Questions items={data.clarificationQuestions}/>}
      {view === 2 && <Draft brief={data.brief}/>}
      {view === 3 && (data.checklist.length ? <ul className="list-disc pl-6">{data.checklist.map(item =>
        <li key={item.requirementId}>{item.text}</li>)}</ul> : <p>No confirmed deliverables yet.</p>)}
    </div>}
  </section>
}
