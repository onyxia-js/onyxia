// Project release velocity in pixels per second onto the drag axis.
export function projectRelease(offset: number, velocity: number, seconds = 0.16) {
  return offset + velocity * seconds
}

export function resistTravel(
  raw: number,
  min: number,
  max: number,
  length: number,
  resistance = 3,
) {
  const bound = Math.max(min, Math.min(max, raw))
  const delta = raw - bound

  return bound + delta / (Math.max(1, resistance) + Math.abs(delta) / length)
}
