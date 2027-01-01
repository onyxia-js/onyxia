// Match each word in any field, so the group and the item can be searched together.
export function wordFilter(query: string) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean)

  return (...fields: string[]) => {
    if (!terms.length) {
      return true
    }

    const text = fields.join(' ').toLowerCase()

    return terms.every((term) => text.includes(term))
  }
}
