import { defineUniversalComponent, universalPlan, universalValue } from 'octane/universal/native'
import { svgContent } from '@one/runtime/vector/svg-content.native'
import { useEvents } from './interaction'

const image = universalPlan('one', {
  kind: 'host',
  type: 'image',
  bindings: [
    ['media', 0],
    ['ref', 1],
  ],
})

const vector = universalPlan('one', { kind: 'host', type: 'vector', bindings: [['media', 0]] })

export const Image = defineUniversalComponent('one', (props) =>
  universalValue(image, [
    { src: props.src, width: props.width, height: props.height, alt: props.alt },
    useEvents(props),
  ]),
)

export const Icon = defineUniversalComponent(
  'one',
  ({ path, viewBox = '0 0 24 24', size = 24, color = '#162740', label = '' }) => {
    const bytes = svgContent({ props: { viewBox }, width: size, height: size, dark: false }, [
      { kind: 'path', props: { d: path, fill: color, fillRule: 'evenodd' }, children: [] },
    ])

    return universalValue(vector, [{ bytes, width: size, height: size, alt: label }])
  },
)
