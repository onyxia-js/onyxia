import type { TweakStore } from 'onyxia/tweaks'

export function DevtoolsBridge(_props: { tweaks: TweakStore }) {
  return <span>Local controls only. Use the web sandbox for live pairing.</span>
}
