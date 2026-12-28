import { idFor } from './classify.js'

const prompts = {
  scope: 'What is included in the scope, and what is out of scope?',
  feature: 'Which functions must work at launch?',
  content: 'Who supplies and approves the content?',
  deadline: 'What is the required delivery date?',
  budget: 'What budget or spending limit applies?',
  responsibility: 'Who owns delivery tasks and final approval?',
  acceptance_criteria: 'What must pass before you accept delivery?',
  technical_constraint: 'Which technology or compatibility constraints apply?',
  objective: 'What outcome should this project achieve?',
  deliverable: 'What should be handed over?',
  project_type: 'What kind of project is this?',
  exclusion: 'What should be explicitly excluded?',
}

export function missingDecisions(source, rows, candidates) {
  const supported = rows.filter(row => row.match === 'exact')
  if (!supported.length && !/\b(build|develop|design|create|website|app|logo|project)\b/i.test(source)) return []
  const known = new Set(supported.map(row => row.category))
  const digital = /\b(site|website|web|homepage|webpage|app|platform|store|software|dashboard)\b/i.test(source)
  const needed = new Set(['scope', 'deadline', 'acceptance_criteria'])
  if (digital || /\b(function|functionality|features?)\b/i.test(source)) needed.add('feature')
  if (/\b(website|homepage|webpage|copy|photos?|content|text|images?|blog)\b/i.test(source)) needed.add('content')
  if (digital || /\b(cost|budget|price|paid|fee|funded|hire)\b/i.test(source)) needed.add('budget')
  if (/\b(team|handoff|client|approval|responsible|supply|provide|hosting|deploy)\b/i.test(source)) needed.add('responsibility')
  for (const c of candidates) {
    if (c.suggestedStatus !== 'missing') continue
    if (['objective', 'deliverable', 'responsibility', 'budget'].includes(c.category) ||
        (c.category === 'content' && digital) ||
        (digital && c.category === 'technical_constraint')) needed.add(c.category)
  }
  return [...needed].filter(category => !known.has(category)).map(category => ({
    id: idFor('missing', category), category, statement: prompts[category], classification: 'missing',
    match: 'absent', evidence: null, offsets: [], humanReview: true,
    reason: 'No supported candidate resolves this relevant decision.',
  }))
}

export function questions(rows) {
  const groups = new Map()
  const order = ['high', 'medium', 'low']
  for (const row of rows) {
    const { category, evidence } = row
    const preference = /\b(nice[ -]to[ -]have|optional|prefer\w*)\b/i.test(evidence)
    const design = /\b(modern|simple|style|design|user[ -]friendly)\b/i.test(evidence)
    const priority = preference ? 'low' : design || ['content', 'responsibility'].includes(category) ? 'medium' : 'high'
    let prompt = prompts[category]
    if (design && ['feature', 'scope', 'project_type', 'objective'].includes(category)) {
      prompt = 'Which examples or criteria define the desired result?'
    } else if (category === 'feature' && evidence) {
      prompt = 'Is this required at launch, optional, or excluded?'
    }
    const text = evidence ? 'Regarding "' + evidence + '": ' + prompt : prompt
    if (!groups.has(text)) groups.set(text, { priority, text, requirementIds: [] })
    groups.get(text).requirementIds.push(row.id)
  }
  return [...groups.values()].sort((a, b) => order.indexOf(a.priority) - order.indexOf(b.priority))
}
