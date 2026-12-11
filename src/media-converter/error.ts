/** The requested conversion or encoder is unavailable on this host. */
export class UnavailabilityError extends Error {
  constructor(feature: string) {
    super(`${feature} is unavailable on this host`)
    this.name = 'UnavailabilityError'
  }
}
