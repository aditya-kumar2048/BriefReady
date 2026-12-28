import { useEffect, useRef, useState } from 'react'
import { ArrowRight, LoaderCircle, ShieldCheck, Trash2, Store, Smartphone, PenTool, MessageSquareText } from 'lucide-react'

const examples = [
  ['Bakery website', Store, 'Build a bakery homepage ASAP. Add a contact form. No checkout.'],
  ['Mobile app', Smartphone, 'We need a simple habit tracker for Android. Users should create daily habits and see a weekly summary. Maybe add reminders if the budget allows. We will supply the icons.'],
  ['Brand design', PenTool, 'Design a logo and a colour palette for our new cycling club. Deliver the logo as SVG and PNG by 15 March 2027. No merchandise designs. We want a modern look.'],
]
const limit = __REQUEST_LIMIT__
const format = n => n.toLocaleString('en-US')

export default function RequestInput({ text, update, busy, submit, error }) {
  const [attempted, setAttempted] = useState(false)
  const input = useRef(null)
  const action = useRef(null)
  useEffect(() => { if (error) action.current.focus() }, [error])
  const count = Array.from(text).length
  const issue = count > limit ? 'Shorten the request to ' + format(limit) + ' characters.' :
    !text.trim() && (attempted || text) ? 'Enter a client request first.' : ''

  function populate(value) {
    setAttempted(false)
    update(value)
    input.current.focus()
  }

  return <form className="panel input" onSubmit={event => {
    event.preventDefault()
    setAttempted(true)
    if (issue || !text.trim()) return input.current.focus()
    submit()
  }}>
    <div className="flex items-center justify-between gap-2">
      <h2><label htmlFor="request"><MessageSquareText/>Client request</label></h2>
      <button type="button" className="link" disabled={!text || busy} onClick={() => populate('')}><Trash2/>Clear</button>
    </div>
    <div className="editor">
      <textarea id="request" ref={input} value={text} disabled={busy} aria-invalid={!!issue}
        aria-describedby="count privacy issue" placeholder="Paste your client’s email, chat message or project notes here…"
        onChange={event => update(event.target.value)}/>
      <div id="count" className={count > limit ? 'danger' : ''}>{format(count)} / {format(limit)}</div>
    </div>
    <div id="issue" role="alert" className="danger">{issue || error}</div>
    <p className="examples-label">Try an example</p>
    <div className="flex gap-2 flex-wrap" aria-label="Synthetic examples" role="group">
      {examples.map(([name, Icon, value]) => <button key={name} type="button" className="chip"
        disabled={busy} onClick={() => populate(value)}><Icon/>{name}</button>)}
    </div>
    <p id="privacy"><ShieldCheck/>Requests are sent to Google Gemini for analysis. Remove sensitive or confidential information first.</p>
    <button ref={action} className="primary" disabled={busy}>{busy ? <><LoaderCircle className="motion-safe:animate-spin"/>Analysing…</> :
      <>{error ? 'Retry analysis' : 'Analyse request'}<ArrowRight/></>}</button>
  </form>
}
