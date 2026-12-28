import { createHash } from 'node:crypto'
import { locate } from './evidence.js'

export function idFor(...parts) {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 24)
}

const negative = /\b(no|none|neither|prohibit(?:ed)?|forbidden|never|not|without|exclude[ds]?|excluding|avoid|omit|forbid|cannot|out of scope)\b|n['’]t\b/i
const optional = /\b(possible|later|eventually|desirable|suggested|proposed|can|maybe|perhaps|might|could|may|optional|ideally|prefer\w*|nice[ -]to[ -]have|if|unless|provided|depending|subject to|possibly|consider|would|either|or|tbd|tentative|pending)\b|\?/i
const vague = /\b(modern|simple|asap|quickly|soon|fast|easy|user[ -]friendly|affordable|roughly|around|flexible|as soon as possible)\b/i
const restriction = /\b(only|solely|exclusively|exclusive|all|every|exactly|entire|unlimited|must|mandatory|always)\b/i
const words = s => s.toLowerCase().match(/[\p{L}\p{N}]+|[$€£₹%+#]/gu) ?? []
const filler = /^(a|an|the|is|be|to|project|requires|required|include|includes|functionality|provide|build|add|create|need|we|i|want|please)$/
const terms = s => words(s).filter(w => !filler.test(w))
const topic = s => terms(s).filter(w => !negative.test(w) && !optional.test(w)).join(' ')

function assess(item, contexts) {
  const { category, statement, evidence } = item
  if (contexts.some(c => restriction.test(c) && !restriction.test(evidence))) return 'Check omitted scope limits.'
  if (contexts.some(c => vague.test(c) && !vague.test(evidence) && !/\basap\b/i.test(c))) return 'Check omitted qualifiers.'
  if (restriction.test(statement) && !restriction.test(evidence)) return 'Unsupported scope or obligation.'
  if (contexts.some(c => optional.test(c)) || optional.test(statement)) return 'Optional, conditional or uncertain wording.'
  if (vague.test(evidence) || vague.test(statement)) return 'Vague wording needs a measurable definition.'
  if (contexts.some(c => negative.test(c) !== negative.test(evidence)) ||
      negative.test(statement) !== negative.test(evidence) ||
      (category === 'exclusion' && !negative.test(evidence))) return 'Check the direction of the exclusion.'
  if (negative.test(evidence) && /\b(and|but|except|however)\b|[,;]/i.test(evidence)) return 'Mixed exclusion and scope.'
  if (item.suggestedStatus !== 'confirmed') return 'Extractor requested clarification.'
  if (!terms(statement).length || terms(statement).join(' ') !== terms(evidence).join(' ')) {
    return 'Statement changes or omits source terms. Check values and commitments.'
  }
  // Numeric formatting and case can change meaning even when tokens agree.
  if (/[\d$€£₹%<>=]/.test(statement + evidence) && statement !== evidence) return 'Check the exact value and units.'
  return null
}

export function classify(source, candidates) {
  const rows = new Map()

  const cache = new Map()
  for (const item of candidates) {
    const { evidence, statement, suggestedStatus } = item
    if (suggestedStatus === 'missing' && evidence == null) continue
    if (!cache.has(evidence)) cache.set(evidence, locate(source, evidence))
    const { match, offsets } = cache.get(evidence)
    const exact = match === 'exact'
    const category = exact && negative.test(evidence) ? 'exclusion' : item.category
    const id = idFor(category, statement, evidence)
    const surrounding = exact && offsets.length <= 20 ? offsets.map(({ start, end }) => {
      const before = source.slice(0, start).split(/[.!?;\n]/).pop()
      const after = /[.!?;\n]\s*$/.test(evidence) ? '' : source.slice(end).match(/^[^.!?;\n]*\??/)[0]
      return before + evidence + after
    }) : []
    let issue = 'No exact supporting quotation.'
    if (exact) issue = surrounding.length ? assess(item, surrounding) : 'Too many occurrences to disambiguate.'
    const classification = !exact ? 'rejected' : issue ? 'unclear' : 'confirmed'
    const row = { id, category, statement, classification, match, evidence: exact ? evidence : null,
      offsets, reason: issue ?? 'Exact quote passed baseline checks.', humanReview: !!issue }
    if (!rows.has(id) || issue) rows.set(id, row)
  }

  const accepted = [...rows.values()].filter(r => r.match === 'exact')
  for (const row of accepted) {
    const conflict = accepted.some(other => other !== row && (
      (negative.test(row.evidence) !== negative.test(other.evidence) &&
        topic(row.evidence) && topic(row.evidence) === topic(other.evidence)) ||
      (['deadline', 'budget'].includes(row.category) && other.category === row.category &&
        row.evidence !== other.evidence && /\d/.test(row.evidence) && /\d/.test(other.evidence))
    ))
    if (conflict) Object.assign(row, { classification: 'unclear', humanReview: true, reason: 'Potentially conflicting source statements.' })
  }
  // Equivalent paraphrases of the same accepted quote produce one commitment.
  for (const row of accepted) {
    if (row.classification === 'confirmed' && accepted.some(other =>
      other.category === row.category && other.evidence === row.evidence &&
      other.classification === 'unclear' && other.reason === 'Extractor requested clarification.')) {
      Object.assign(row, { classification: 'unclear', humanReview: true, reason: 'Conflicting interpretations of this quote.' })
    }
  }
  const seen = new Set()
  return [...rows.values()].filter(row => {
    if (row.classification !== 'confirmed') return true
    const key = JSON.stringify([row.category, row.evidence])
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
