import { One } from 'one'
import { useEffect, useState } from 'react'

export function useCopyFeedback() {
  const [copied, setCopied] = useState<boolean>()

  useEffect(() => {
    if (copied === undefined) {
      return
    }

    const timer = setTimeout(() => setCopied(undefined), 2500)

    return () => clearTimeout(timer)
  }, [copied])

  async function copy(value: string) {
    setCopied(undefined)
    try {
      setCopied(await One.Clipboard.setString(value))
    } catch {
      setCopied(false)
    }
  }

  return { copied, copy }
}
