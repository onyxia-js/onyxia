/** A URI string or an object containing the URI of an audio clip. */
export type SoundSource = string | { uri: string }

/** Playback support and limits for a sound bank. */
export type SoundCapabilities = {
  /** Whether this host provides an audio player. */
  supported: boolean
  /** Whether playback may require a user gesture. */
  userGestureRequired: boolean
  /** Maximum simultaneous voices in this bank. */
  maxVoices: number
  /** Explanation when playback is unavailable. */
  reason?: string
}

/** Options for creating a sound bank. */
export type SoundBankOptions = {
  /** Maximum simultaneous voices. Defaults to six, with a minimum of one. */
  maxVoices?: number
}

/** Options for one playback. */
export type PlaySoundOptions = {
  /** Linear volume, clamped to 0–1. Defaults to 1. */
  volume?: number
}

/** An owned collection of named sound clips. */
export interface SoundBank {
  /** Describe host support and this bank's voice limit. */
  capabilities(): SoundCapabilities
  /** Prepare a clip, replacing and stopping any clip with the same name. */
  load(name: string, source: SoundSource): Promise<void>
  /** Start a voice; resolve false if it cannot start, is stopped, or is unknown. */
  play(name: string, options?: PlaySoundOptions): Promise<boolean>
  /** Stop all voices, or only the voices playing the given name. */
  stop(name?: string): void
  /** Stop voices and release all clips. A disposed bank cannot be reused. */
  dispose(): void
}
