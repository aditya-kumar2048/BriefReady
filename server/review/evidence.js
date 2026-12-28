export function locate(source, quote) {
  const offsets = []
  if (quote == null) return { match: 'absent', offsets }
  if (typeof quote === 'string' && quote.trim()) {
    // Advance one UTF-16 unit to include overlapping occurrences.
    for (let start = source.indexOf(quote); start !== -1; start = source.indexOf(quote, start + 1)) {
      offsets.push({ start, end: start + quote.length })
    }
  }
  return { match: offsets.length ? 'exact' : 'invalid', offsets }
}
