const sections = {
  overview: 'Project overview', scope: 'Scope', features: 'Features', constraints: 'Constraints',
  exclusions: 'Explicit exclusions', deadlines: 'Deadlines', responsibilities: 'Responsibilities',
  acceptanceCriteria: 'Acceptance criteria', unresolved: 'Unresolved decisions',
}

export const names = { brief: 'Project brief', questions: 'Questions', checklist: 'Checklist' }
export const readable = value => value.replaceAll('_', ' ').replace(/^./, c => c.toUpperCase())

// Never edit the API arrays. Each update replaces a row in a separate list.
export function createDraft(data) {
  const withKeys = rows => rows.map((row, index) => ({ ...row, key: index }))
  return {
    brief: withKeys(Object.entries(sections).flatMap(([key, group]) =>
      (data.brief[key] || []).map(item => ({ ...item, group })))),
    questions: withKeys(data.clarificationQuestions.map(q => ({
      ...q, requirementIds: [...q.requirementIds], group: readable(q.priority) + ' priority',
    }))),
    checklist: withKeys(data.checklist),
  }
}

export function changed(rows, original) {
  return rows.length !== original.length || rows.some((row, i) =>
    row.key !== original[i].key || row.text !== original[i].text || row.done !== original[i].done)
}

export function origin(row, original) {
  if (row.manual) return 'Manual'
  return row.text !== original[row.key].text ? 'Edited' : ''
}

export function grouped(rows) {
  const groups = new Map()
  for (const row of rows) {
    if (!groups.has(row.group)) groups.set(row.group, [])
    groups.get(row.group).push(row)
  }
  return [...groups]
}

export function formatSection(kind, rows, original) {
  const edited = changed(rows, original)
  const lines = [names[kind] + (edited ? ' (manually modified)' : '')]
  if (kind === 'questions' && rows.length) {
    lines.push('', 'Hi, could you clarify the following before we agree on the scope?')
  }
  if (!rows.length) lines.push('No items.')
  for (const [group, items] of grouped(rows)) {
    if (group) lines.push('', group)
    items.forEach((item, i) => {
      const marker = kind === 'checklist' ? (item.done ? '[x]' : '[ ]') :
        kind === 'questions' ? (i + 1) + '.' : '-'
      const label = item.category ? readable(item.category) + ' - ' : ''
      const source = kind === 'questions' ? '' : origin(item, original)
      lines.push(marker + ' ' + label + (item.text.trim() ? item.text : 'To be confirmed') +
        (source ? ' [' + source + ']' : ''))
    })
  }
  if (kind === 'questions' && rows.length) lines.push('', 'Thank you!')
  return lines.join('\n')
}

export function formatReview(data, draft, original) {
  const lines = ['BriefReady - Project review', 'For human review. Draft changes do not imply approval.',
    '', 'Original request', data.originalRequest]
  for (const [key, title] of Object.entries({
    confirmed: 'Confirmed requirements', unclear: 'Unclear requirements',
    missing: 'Missing decisions', rejected: 'Rejected candidates - review required',
  })) {
    lines.push('', title)
    if (!data[key].length) lines.push('None')
    for (const row of data[key]) {
      lines.push('- ' + readable(row.category) + ' - ' + row.statement)
      if (key !== 'rejected' && row.match === 'exact' && row.evidence) {
        lines.push('  Evidence: "' + row.evidence + '"')
      }
      lines.push('  ' + row.reason)
    }
  }
  lines.push('', 'Draft outputs')
  for (const key of Object.keys(names)) lines.push('', formatSection(key, draft[key], original[key]))
  return lines.join('\n')
}
