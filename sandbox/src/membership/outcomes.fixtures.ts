export const explanation = 'Please review this finding'

export function suspended(conflict: boolean) {
  return {
    path: '/pouches',
    fetch: {
      '/api/me': { body: JSON.stringify({ suspended: true }) },
      '/api/appeal': { status: conflict ? 409 : 201, body: '{}' },
    },
  }
}
