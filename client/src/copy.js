import { CircleCheck, CircleHelp, CircleMinus, ShieldAlert, MessageSquareText, ListChecks, FileText, MessagesSquare } from 'lucide-react'

export const STAGES = [
  { id: 'request', label: 'Request', detail: 'Paste message', icon: MessageSquareText },
  { id: 'review', label: 'Review', detail: 'Check findings', icon: ListChecks },
  { id: 'clarify', label: 'Clarify', detail: 'Client questions', icon: MessagesSquare },
  { id: 'brief', label: 'Brief', detail: 'Brief & checklist', icon: FileText },
]

export const STATUS_META = {
  confirmed: {
    label: 'Confirmed',
    summaryTitle: 'Confirmed',
    description: 'Clearly stated in the client’s message',
    disclosure: 'Why is this confirmed?',
    explanationLead: 'Matched an exact quote from the client’s message.',
    icon: CircleCheck,
  },
  unclear: {
    label: 'Unclear',
    summaryTitle: 'Unclear',
    description: 'Mentioned, but needs a clearer agreement',
    disclosure: 'Why is this unclear?',
    explanationLead: 'This detail needs confirmation before committing to scope.',
    icon: CircleHelp,
  },
  missing: {
    label: 'Missing',
    summaryTitle: 'Missing',
    description: 'Not mentioned yet — worth confirming',
    disclosure: 'Why is this missing?',
    explanationLead: 'No clear answer to this decision appeared in the message.',
    icon: CircleMinus,
  },
  rejected: {
    label: 'Not verified',
    summaryTitle: 'Not verified',
    description: 'Set aside because no exact quote backed it',
    disclosure: 'Why was this set aside?',
    explanationLead: 'This suggestion wasn’t backed by an exact quote, so it’s excluded from your draft.',
    icon: ShieldAlert,
  },
}

const REASON_MAP = {
  'Exact quote passed baseline checks.':
    'Found directly in the client’s message and passed our exact quote check.',
  'Statement changes or omits source terms. Check values and commitments.':
    'The summary wording differs slightly from the exact quote. Double-check the client’s wording before agreeing.',
  'Vague wording needs a measurable definition.':
    'This phrasing is open to interpretation and needs a specific target, limit, or date.',
  'No supported candidate resolves this relevant decision.':
    'No clear answer was found in the message, so it’s worth asking the client directly.',
}

export function plainReason(reason) {
  if (!reason) return { text: 'No additional details recorded.', raw: null }
  const mapped = REASON_MAP[reason]
  if (mapped) return { text: mapped, raw: reason }
  return { text: reason, raw: null }
}

export function categoryLabel(category, classification) {
  if (category === 'exclusion' && classification === 'confirmed') return 'Out of scope'
  if (category === 'exclusion') return 'Possible exclusion'
  if (!category) return ''
  return category.replaceAll('_', ' ').replace(/^./, c => c.toUpperCase())
}

export function priorityLabel(priority) {
  if (priority === 'high') return 'Ask first'
  if (priority === 'medium') return 'Worth confirming'
  if (priority === 'low') return 'Optional'
  return ''
}

export function plural(count, singular, pluralForm = singular + 's') {
  return count === 1 ? singular : pluralForm
}

