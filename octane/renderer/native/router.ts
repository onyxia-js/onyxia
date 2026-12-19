import { defineUniversalComponent, universalPlan, universalValue } from 'octane/universal/native'
import { useRouter, Slot as RouteSlot } from '../router'

export * from '../router'

export const Slot = defineUniversalComponent('one', RouteSlot)

const link = universalPlan('one', {
  kind: 'host',
  type: 'button',
  bindings: [
    ['onPress', 0],
    ['className', 2],
  ],
  children: [{ kind: 'slot', slot: 1 }],
})

export const Link = defineUniversalComponent('one', ({ href, children, className }) => {
  const session = useRouter()

  return universalValue(link, [() => void session.navigate(href), children, className])
})
