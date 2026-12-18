import { colord } from 'colord'
import type { Gradient, GradientStop } from 'onyxia/controls/design.js'

function degrees(token: string) {
  const match = /^([+-]?(?:\d+\.?\d*|\.\d+))(deg|turn|rad|grad)$/.exec(token)

  if (!match) {
    return
  }

  const factor =
    match[2] === 'turn' ? 360 : match[2] === 'rad' ? 180 / Math.PI : match[2] === 'grad' ? 0.9 : 1

  return Number(match[1]) * factor
}

function percent(token: string) {
  if (/^(?:\d+\.?\d*|\.\d+)%$/.test(token)) {
    return Number(token.slice(0, -1))
  }
}

function coordinate(token: string, start: string, end: string) {
  return token === start ? 0 : token === end ? 100 : token === 'center' ? 50 : percent(token)
}

/** Parses linear, radial and conic CSS fills with solid colors and ascending stops. Returns undefined on invalid input. */
export function parseGradient(input: string): Gradient | undefined {
  const match = /^(linear|radial|conic)-gradient\(([\s\S]+)\)$/.exec(input.trim().toLowerCase())

  if (!match) {
    return
  }

  const kind = match[1] as Gradient['kind']
  const parts = match[2].split(/,(?![^()]*\))/).map((s) => s.trim())
  let angle = kind === 'linear' ? 180 : 0
  let shape: Gradient['shape']
  let center: Gradient['center'] = [50, 50]
  const first = parts[0]

  if (kind === 'linear') {
    const directions = new Map([
      ['to right', 90],
      ['to bottom', 180],
      ['to left', 270],
      ['to top', 0],
    ])

    const n = directions.get(first) ?? degrees(first)

    if (n !== undefined) {
      angle = n
      parts.shift()
    }
  } else if (/^(circle|ellipse|from|at)\b/.test(first)) {
    const tokens = parts.shift()!.split(/\s+/)

    if (kind === 'radial' && (tokens[0] === 'circle' || tokens[0] === 'ellipse')) {
      shape = tokens.shift() as Gradient['shape']
    }

    if (kind === 'conic' && tokens[0] === 'from') {
      tokens.shift()
      angle = degrees(tokens.shift() ?? '') ?? NaN
    }

    if (tokens.length) {
      if (tokens.shift() !== 'at' || !tokens.length || tokens.length > 2) {
        return
      }

      let [x, y = 'center'] = tokens

      if (x === 'top' || x === 'bottom' || y === 'left' || y === 'right') {
        ;[x, y] = [y, x]
      }

      const a = coordinate(x, 'left', 'right'),
        b = coordinate(y, 'top', 'bottom')

      if (a === undefined || b === undefined || a > 100 || b > 100) {
        return
      }

      center = [a, b]
    }
  }

  if (parts.length < 2 || !Number.isFinite(angle)) {
    return
  }

  const stops: GradientStop[] = []
  let last = 0

  for (const [i, part] of parts.entries()) {
    const parsed = /^(\S+\(.*\)|[^\s()]+)(?:\s+(\S+))?$/.exec(part)

    if (!parsed) {
      return
    }

    const color = parsed[1]

    if (!colord(color).isValid() && color !== 'transparent') {
      return
    }

    let position = parsed[2] ? percent(parsed[2]) : i === 0 ? 0 : i === parts.length - 1 ? 100 : NaN

    if (position === undefined && kind === 'conic') {
      position = (degrees(parsed[2]) ?? NaN) / 3.6
    }

    if (
      position === undefined ||
      (parsed[2] && !Number.isFinite(position)) ||
      position > 100 ||
      position < 0
    ) {
      return
    }

    stops.push({ color, position })
    if (Number.isFinite(position)) {
      const start = stops[last].position

      if (position < start) {
        return
      }

      for (let j = last + 1; j < i; j++) {
        stops[j].position = start + ((position - start) * (j - last)) / (i - last)
      }

      last = i
    }
  }

  return { kind, center, angle, stops, shape: kind === 'radial' ? (shape ?? 'ellipse') : undefined }
}
