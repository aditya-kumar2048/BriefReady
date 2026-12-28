export function draft(confirmed, unresolved, questions) {
  const section = (...categories) => confirmed.filter(row => categories.includes(row.category))
    .map(row => ({ requirementId: row.id, text: row.evidence }))
  // A provider can label an explicit work order as project type. Preserve
  // its source link and wording, but never turn a bare project label into a task.
  const tasks = new Map()
  for (const { category, evidence, id } of confirmed) {
    const order = category === 'project_type' && /^(build|create|design|deliver|develop|print)\s+/i.test(evidence)
    if (!order && !['scope', 'deliverable', 'feature'].includes(category)) continue
    if (!tasks.has(evidence)) tasks.set(evidence, { requirementId: id, text: evidence, done: false })
  }
  const checklist = [...tasks.values()]
  return {
    checklist,
    brief: {
      overview: section('project_type', 'objective'),
      scope: section('scope', 'deliverable'),
      features: section('feature'),
      constraints: section('technical_constraint', 'budget'),
      exclusions: section('exclusion'),
      deadlines: section('deadline'),
      responsibilities: section('responsibility', 'content'),
      acceptanceCriteria: section('acceptance_criteria'),
      unresolved: unresolved.map(({ id, category }) => ({ requirementId: id, category, text: 'To be confirmed' })),
      questions, checklist,
    },
  }
}
