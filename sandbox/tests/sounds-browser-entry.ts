import { createSoundBank, type SoundBank } from 'onyxia/sounds'

declare global {
  interface Window {
    soundURL: string
    soundResult: { ready: boolean; plays: boolean[]; error?: string }
    soundBank: SoundBank
  }
}

const bank = createSoundBank({ maxVoices: 2 })
window.soundBank = bank
window.soundResult = { ready: false, plays: [] }

try {
  await bank.load('tap', window.soundURL)
  window.soundResult.ready = true
} catch (error) {
  window.soundResult.error = String(error)
}

document.querySelector('button')?.addEventListener('click', () => {
  void Promise.all([bank.play('tap', { volume: 0.3 }), bank.play('tap')]).then(
    (plays) => { window.soundResult.plays = plays },
  )
})
