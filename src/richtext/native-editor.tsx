import {
  forwardRef,
  lazy,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'

import type { Request } from './bridge.ts'
import type { RichTextEditorHandle, RichTextEditorProps } from './contract.ts'
import { openNativeSession } from './native-session.ts'
import { documentHTML } from './native-document.ts'
import styles from './surface.module.css'

const Surface =
  process.env.ONE_PLATFORM === 'ios'
    ? lazy(() => import('./ios-surface.tsx'))
    : process.env.ONE_PLATFORM === 'android'
      ? lazy(() => import('./android-surface.tsx'))
      : process.env.ONE_PLATFORM === 'macos'
        ? lazy(() => import('./mac-surface.tsx'))
        : lazy(() => import('./surface.tsx'))

type Session = ReturnType<typeof openNativeSession>

export default forwardRef<RichTextEditorHandle, RichTextEditorProps>(
  function NativeEditor(props, ref) {
    const options = useRef(props)
    const { editable, label, placeholder, nativeCSS } = props
    const [initial] = useState(() =>
      documentHTML(props.defaultHTML ?? '', {
        editable,
        label,
        placeholder,
        nativeCSS,
      }),
    )

    const send = useRef<((script: string) => void) | null>(null)
    const [session, setSession] = useState<Session | null>(null)
    const [handle, setHandle] = useState<RichTextEditorHandle | null>(null)
    const attach = useCallback(
      (evaluate: ((script: string) => void) | null) => {
        send.current = evaluate
      },
      [],
    )

    useEffect(() => {
      options.current = props
    })

    useImperativeHandle<
      RichTextEditorHandle | null,
      RichTextEditorHandle | null
    >(ref, () => handle, [handle])

    useEffect(() => {
      const session = openNativeSession({
        send(request: Request) {
          if (!send.current) {
            throw new Error('The rich-text editing surface is detached.')
          }

          send.current(`globalThis.onyxiaEditor(${JSON.stringify(request)})`)
        },
        ready: setHandle,
        onChange: (html) => options.current.onChange?.(html),
        onStateChange: (state) => options.current.onStateChange?.(state),
        onError: (error) => {
          setHandle(null)
          setSession(null)
          options.current.onError?.(error)
        },
      })

      setSession(session)
      return session.close
    }, [])

    useEffect(() => {
      if (handle) {
        void session?.configure({ editable, label, placeholder, nativeCSS })
      }
    }, [session, handle, editable, label, placeholder, nativeCSS])

    return (
      <div
        className={
          props.className
            ? `${styles.nativeSurface} ${props.className}`
            : styles.nativeSurface
        }
      >
        {session && (
          <Surface
            html={initial}
            receive={session.message}
            fail={session.fail}
            attach={attach}
          />
        )}
      </div>
    )
  },
)
