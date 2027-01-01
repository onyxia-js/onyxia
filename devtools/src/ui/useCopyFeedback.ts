import { One } from 'one'
import { useEffect, useState } from 'react'

type Feedback = { scope: unknown; copied?: boolean }

export function useCopyFeedback(scope?: unknown) {
  const [feedback, setFeedback] = useState<Feedback>()

  useEffect(() => {
    if (feedback?.copied === undefined) {
      return
    }

    const timer = setTimeout(() => {
      setFeedback((current) => (current === feedback ? undefined : current))
    }, 2500)

    return () => clearTimeout(timer)
  }, [feedback])

  async function copy(value: string) {
    const request = { scope }

    setFeedback(request)

    let copied: boolean

    try {
      copied = await One.Clipboard.setString(value)
    } catch {
      copied = false
    }

    // Clipboard permission prompts can complete after another copy has started.
    setFeedback((current) => (current === request ? { scope, copied } : current))
  }

  return { copied: feedback?.scope === scope ? feedback?.copied : undefined, copy }
}
