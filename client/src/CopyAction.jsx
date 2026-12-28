import { useEffect, useRef, useState } from 'react'
import { Check, Copy, X } from 'lucide-react'

export default function CopyAction({ label, format, variant = 'secondary', className = '' }) {
  const dialog = useRef(null)
  const field = useRef(null)
  const [status, setStatus] = useState('')

  useEffect(() => {
    if (status !== 'Copied') return
    const timer = setTimeout(() => setStatus(''), 2200)
    return () => clearTimeout(timer)
  }, [status])

  async function copy() {
    const text = format()
    setStatus('Copying…')
    try {
      await navigator.clipboard.writeText(text)
      setStatus('Copied')
    } catch {
      setStatus('')
      if (!dialog.current) return
      field.current.value = text
      dialog.current.showModal()
      field.current.select()
    }
  }

  const classes = [
    'btn',
    variant === 'teal' ? 'btn-teal-soft' : variant === 'primary' ? 'btn-primary' : 'btn-secondary',
    status === 'Copied' ? 'is-copied' : '',
    className,
  ].filter(Boolean).join(' ')

  return (
    <>
      <button
        type="button"
        className={classes}
        onClick={copy}
        disabled={status === 'Copying…'}
        aria-label={label}
      >
        {status === 'Copied' ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
        <span role="status">{status || label}</span>
      </button>
      <dialog ref={dialog} aria-label="Manual copy" className="modal fallback-modal">
        <div className="modal-head">
          <h2>Copy manually</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={() => dialog.current.close()}>
            <X size={18} />
          </button>
        </div>
        <p className="modal-copy">
          Clipboard access isn’t available here. Press Ctrl+C or Command+C, or use your device’s Copy menu.
        </p>
        <textarea
          ref={field}
          readOnly
          aria-label="Text to copy"
          className="fallback-field"
          onFocus={e => e.target.select()}
        />
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={() => dialog.current.close()}>
            Close
          </button>
        </div>
      </dialog>
    </>
  )
}
