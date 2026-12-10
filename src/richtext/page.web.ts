import type { Command, Message, Request, SurfaceOptions } from './bridge.ts'
import { mountEditor } from './engine.web.ts'

declare const window: Window & {
  ReactNativeWebView: { postMessage(value: string): void }
  onyxiaEditor: (request: Request) => void
}

function send(message: Message) {
  window.ReactNativeWebView.postMessage(JSON.stringify(message))
}

function start() {
  const mount = document.getElementById('editor')
  const styles = document.getElementById('custom-style')
  const data = document.getElementById('initial')

  if (!mount || !styles || !data) {
    throw new Error('The rich-text editor page is incomplete.')
  }

  const initial: { html: string; options: SurfaceOptions } = JSON.parse(
    data.textContent ?? '',
  )

  styles.textContent = initial.options.nativeCSS ?? ''

  let ready = false
  const editor = mountEditor(
    mount,
    initial.html,
    initial.options,
    (html) => send({ type: 'change', html }),
    (state) => {
      if (ready) {
        send({ type: 'state', state })
      }
    },
  )

  // Link commands update the document. The embedded editor never navigates.
  mount.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('a')) {
      event.preventDefault()
    }
  })

  const execute = ([method, argument]: Command) => {
    const commands = editor.commands

    switch (method) {
      case 'configure':
        styles.textContent = argument.nativeCSS ?? ''
        editor.configure(argument)
        return true
      case 'setHTML':
        return commands.setHTML(argument)
      case 'setSelection':
        return commands.setSelection(argument)
      case 'apply':
        return commands.apply(argument)
      case 'linkTo':
        return commands.linkTo(argument)
      case 'removeLink':
      case 'indent':
      case 'outdent':
      case 'undo':
      case 'redo':
        return commands[method]()
      case 'focus':
      case 'blur':
        commands[method]()
        return true
    }
  }

  window.onyxiaEditor = ({ id, command }) => {
    try {
      const success = execute(command)

      send({ type: 'result', id, success })
    } catch (error) {
      send({ type: 'error', message: String(error) })
    }
  }

  ready = true
  send({
    type: 'ready',
    html: editor.commands.getHTML(),
    state: editor.commands.getState(),
  })
}

try {
  start()
} catch (error) {
  send({ type: 'error', message: String(error) })
}
