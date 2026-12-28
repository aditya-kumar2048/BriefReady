export function draft(confirmed, unresolved, questions) {
  const section = (...categories) => confirmed.filter(row => categories.includes(row.category))
    .map(row => ({ requirementId: row.id, text: row.evidence }))
  const checklist = section('scope', 'deliverable', 'feature').map(item => ({ ...item, done: false }))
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
