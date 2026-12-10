import type { Command, Message, Request, SurfaceOptions } from './bridge.ts'
import type { RichTextEditorHandle, RichTextEditorProps } from './contract.ts'

export function openNativeSession({
  send,
  ready,
  onChange,
  onStateChange,
  onError,
}: {
  send(request: Request): void
  ready(handle: RichTextEditorHandle): void
  onChange: NonNullable<RichTextEditorProps['onChange']>
  onStateChange: NonNullable<RichTextEditorProps['onStateChange']>
  onError: NonNullable<RichTextEditorProps['onError']>
}) {
  let closed = false
  let snapshot: Extract<Message, { type: 'ready' }> | undefined
  let nextId = 0
  let queue = Promise.resolve(false)
  let pending: { id: number; resolve(success: boolean): void } | undefined
  let timer = setTimeout(
    () => fail('The rich-text editor did not start.'),
    15000,
  )

  function close() {
    closed = true
    clearTimeout(timer)
    pending?.resolve(false)
    pending = undefined
  }

  function fail(message: string) {
    if (!closed) {
      close()
      onError(new Error(message))
    }
  }

  function invoke(...command: Command) {
    const result = queue.then(
      () =>
        new Promise<boolean>((resolve) => {
          if (closed || !snapshot) {
            resolve(false)
            return
          }

          const id = ++nextId

          pending = { id, resolve }
          timer = setTimeout(
            () => fail('The rich-text editor stopped responding.'),
            5000,
          )

          try {
            send({ id, command })
          } catch (error) {
            fail(String(error))
          }
        }),
    )

    queue = result
    return result
  }

  function message(raw: string) {
    if (closed) {
      return
    }

    let event: Message

    try {
      event = JSON.parse(raw)
    } catch {
      return
    }

    switch (event?.type) {
      case 'ready': {
        if (snapshot) {
          return
        }

        clearTimeout(timer)

        const current = event

        snapshot = current
        ready({
          getHTML: () => current.html,
          getState: () => current.state,
          setHTML: (html) => invoke('setHTML', html),
          setSelection: (selection) => invoke('setSelection', selection),
          apply: (format) => invoke('apply', format),
          linkTo: (url) => invoke('linkTo', url),
          removeLink: () => invoke('removeLink'),
          indent: () => invoke('indent'),
          outdent: () => invoke('outdent'),
          undo: () => invoke('undo'),
          redo: () => invoke('redo'),
          focus: () => {
            void invoke('focus')
          },
          blur: () => {
            void invoke('blur')
          },
        })

        onStateChange(current.state)
        break
      }
      case 'change':
        if (snapshot) {
          snapshot.html = event.html
          onChange(event.html)
        }

        break
      case 'state':
        if (snapshot) {
          snapshot.state = event.state
          onStateChange(event.state)
        }

        break
      case 'result':
        if (pending?.id === event.id) {
          clearTimeout(timer)
          pending.resolve(event.success)
          pending = undefined
        }

        break
      case 'error':
        fail(event.message)
        break
    }
  }

  return {
    message,
    fail,
    close,
    configure: (options: SurfaceOptions) => invoke('configure', options),
  }
}
