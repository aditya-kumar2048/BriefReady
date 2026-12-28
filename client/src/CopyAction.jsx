import { useEffect, useRef, useState } from 'react'
import { Copy } from 'lucide-react'

export default function CopyAction({ label, format }) {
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
    setStatus('Copying...')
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

  return <>
    <button className="chip copy" onClick={copy} disabled={status === 'Copying...'} aria-label={label}>
      <Copy/><span role="status">{status || label}</span>
    </button>
    <dialog ref={dialog} aria-label="Manual copy" className="fallback">
      <h2>Copy manually</h2>
      <p>Clipboard access failed. Press Ctrl+C or Command+C, or use your device’s Copy menu.</p>
      <textarea ref={field} readOnly aria-label="Text to copy" onFocus={e => e.target.select()}/>
      <button className="chip" onClick={() => dialog.current.close()}>Close</button>
    </dialog>
  </>
}
