import { One } from 'one'
import { createSoundBank } from 'onyxia/sounds'
import { useEffect, useRef, useState } from 'react'
import tapClip from '../public/sounds/tap.wav'

export default function SoundsDemo() {
  const bank = useRef<ReturnType<typeof createSoundBank> | null>(null)
  const [state, setState] = useState('Loading sound')

  useEffect(() => {
    const sounds = createSoundBank({ maxVoices: 2 })
    let active = true

    bank.current = sounds
    if (!sounds.capabilities().supported) {
      setState('Audio unavailable')
    } else {
      void sounds.load('tap', One.platform === 'web' ? '/sounds/tap.wav' : tapClip).then(
        () => { if (active) setState('Sound ready') },
        () => { if (active) setState('Sound failed') },
      )
    }
    return () => {
      active = false
      bank.current = null
      sounds.dispose()
    }
  }, [])

  function play() {
    const sounds = bank.current
    if (!sounds) return
    void Promise.all([sounds.play('tap'), sounds.play('tap', { volume: 0.5 })]).then(
      ([first, second]) => setState(first && second ? 'Sounds started' : 'Playback failed'),
    )
  }

  return (
    <main style={{ padding: 24, paddingTop: 'calc(24px + env(safe-area-inset-top))' }}>
      <h1>Sound effects</h1>
      <p>{state}</p>
      <button type="button" onClick={play}>Play sounds</button>
    </main>
  )
}
