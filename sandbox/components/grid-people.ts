export type Person = { id: string; name: string; team: string; points: number }
export const people: Person[] = Array.from({ length: 1200 }, (_, i) => ({
  id: String(i + 1),
  name: `Person ${String(i + 1).padStart(4, '0')}`,
  team: ['Design', 'Engineering', 'Operations'][i % 3]!,
  points: i + 1,
}))
