import type {
  RichTextEditorHandle,
  RichTextEditorProps,
  RichTextState,
} from './contract.ts'

export type SurfaceOptions = Pick<
  RichTextEditorProps,
  'label' | 'placeholder' | 'editable' | 'nativeCSS'
>

type RemoteMethods = Omit<RichTextEditorHandle, 'getHTML' | 'getState'>

export type Command =
  | ['configure', SurfaceOptions]
  | {
      [Key in keyof RemoteMethods]: [Key, ...Parameters<RemoteMethods[Key]>]
    }[keyof RemoteMethods]

export type Request = { id: number; command: Command }
export type Message =
  | { type: 'ready'; html: string; state: RichTextState }
  | { type: 'change'; html: string }
  | { type: 'state'; state: RichTextState }
  | { type: 'result'; id: number; success: boolean }
  | { type: 'error'; message: string }
