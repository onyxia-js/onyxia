/** Formatting commands and active formats reported by the editor. */
export type RichTextFormat =
  | 'bold'
  | 'italic'
  | 'underline'
  | 'strikethrough'
  | 'code'
  | 'paragraph'
  | 'heading1'
  | 'heading2'
  | 'heading3'
  | 'blockquote'
  | 'bulletList'
  | 'orderedList'
  | 'codeBlock'
  | 'link'

/** Selection endpoints in document positions. Text counts UTF-16 units and block boundaries also occupy positions. */
export interface RichTextSelection {
  /** The fixed endpoint. */
  anchor: number
  /** The moving endpoint. Equal to anchor for a caret. */
  head: number
}

/** A toolbar snapshot. The selection is retained when the editor blurs. */
export interface RichTextState {
  /** Current selection. */
  selection: RichTextSelection
  /** Formats active at the current selection. */
  active: readonly RichTextFormat[]
  /** Whether the editing surface has focus. */
  focused: boolean
  /** Whether user edits and mutation commands are enabled. */
  editable: boolean
  /** Whether a selected list item can be nested. */
  canIndent: boolean
  /** Whether a selected list item can be lifted. */
  canOutdent: boolean
  /** Whether an edit is available to undo. */
  canUndo: boolean
  /** Whether an edit is available to redo. */
  canRedo: boolean
}

/** Commands for a mounted editor. Await mutation commands for a success result. They resolve to false when unavailable, including during composition or in read-only mode. */
export interface RichTextEditorHandle {
  /** Read the latest normalized document HTML reported by the editing surface. */
  getHTML(): string
  /** Replace the document as an undoable edit and notify onChange. */
  setHTML(html: string): Promise<boolean>
  /** Read the latest selection, formatting, focus and history state reported by the editing surface. */
  getState(): RichTextState
  /** Apply a document selection. Resolves to false for invalid or unavailable endpoints. */
  setSelection(selection: RichTextSelection): Promise<boolean>
  /** Apply or toggle formatting and focus the editor on success. */
  apply(format: Exclude<RichTextFormat, 'link'>): Promise<boolean>
  /** Add or update a link at the selection. */
  linkTo(url: string): Promise<boolean>
  /** Remove the link at the selection. */
  removeLink(): Promise<boolean>
  /** Nest the selected list item. */
  indent(): Promise<boolean>
  /** Lift the selected list item. */
  outdent(): Promise<boolean>
  /** Undo the previous edit or group of edits. */
  undo(): Promise<boolean>
  /** Redo the previous undone edit or group of edits. */
  redo(): Promise<boolean>
  /** Focus the editor. */
  focus(): void
  /** Blur the editor. */
  blur(): void
}

/** Inputs and events for the headless editing surface. */
export interface RichTextEditorProps {
  /** Initial document HTML. Change the React key to open a different document with fresh history. */
  defaultHTML?: string
  /** Accessible name for the editable textbox. */
  label: string
  /** Empty document hint exposed to assistive technology and displayed by default on native. */
  placeholder?: string
  /** Class applied to the outer mount element. On web, style its .onyxia-richtext-content child to customize the editor. */
  className?: string
  /** CSS text for the native editor document. Web apps style the content with their app stylesheet. */
  nativeCSS?: string
  /** Receives an error when the native editing surface becomes unavailable or fails to start. Change the React key to retry. */
  onError?: (error: Error) => void
  /** Whether the document can be edited. Defaults to true. */
  editable?: boolean
  /** Receives normalized HTML after document changes, including undo and redo. */
  onChange?: (html: string) => void
  /** Receives the initial toolbar snapshot and subsequent changes to it. */
  onStateChange?: (state: RichTextState) => void
}
