/** Formatting commands and active formats reported by the editor. */
export type RichTextFormat =
  | "bold"
  | "italic"
  | "underline"
  | "strikethrough"
  | "code"
  | "paragraph"
  | "heading1"
  | "heading2"
  | "heading3"
  | "blockquote"
  | "bulletList"
  | "orderedList"
  | "codeBlock"
  | "link";

/** Selection endpoints in document positions. Text counts UTF-16 units and block boundaries also occupy positions. */
export interface RichTextSelection {
  /** The fixed endpoint. */
  anchor: number;
  /** The moving endpoint. Equal to anchor for a caret. */
  head: number;
}

/** A toolbar snapshot. The selection is retained when the editor blurs. */
export interface RichTextState {
  /** Current selection. */
  selection: RichTextSelection;
  /** Formats active at the current selection. */
  active: readonly RichTextFormat[];
  /** Whether the editing surface has focus. */
  focused: boolean;
  /** Whether user edits and mutation commands are enabled. */
  editable: boolean;
  /** Whether a selected list item can be nested. */
  canIndent: boolean;
  /** Whether a selected list item can be lifted. */
  canOutdent: boolean;
  /** Whether an edit is available to undo. */
  canUndo: boolean;
  /** Whether an edit is available to redo. */
  canRedo: boolean;
}

/** Commands for a mounted editor. Mutation commands return false when unavailable, including during composition or in read-only mode. */
export interface RichTextEditorHandle {
  /** Read normalized document HTML. */
  getHTML(): string;
  /** Replace the document as an undoable edit and notify onChange. */
  setHTML(html: string): boolean;
  /** Read current selection, formatting, focus and history state. */
  getState(): RichTextState;
  /** Apply a document selection. Returns false for invalid or unavailable endpoints. */
  setSelection(selection: RichTextSelection): boolean;
  /** Apply or toggle formatting and focus the editor on success. */
  apply(format: Exclude<RichTextFormat, "link">): boolean;
  /** Add or update a link at the selection. */
  linkTo(url: string): boolean;
  /** Remove the link at the selection. */
  removeLink(): boolean;
  /** Nest the selected list item. */
  indent(): boolean;
  /** Lift the selected list item. */
  outdent(): boolean;
  /** Undo the previous edit or group of edits. */
  undo(): boolean;
  /** Redo the previous undone edit or group of edits. */
  redo(): boolean;
  /** Focus the editor. */
  focus(): void;
  /** Blur the editor. */
  blur(): void;
}

/** Inputs and events for the headless editing surface. */
export interface RichTextEditorProps {
  /** Initial document HTML. Change the React key to open a different document with fresh history. */
  defaultHTML?: string;
  /** Accessible name for the editable textbox. */
  label: string;
  /** Empty document hint made available to CSS and assistive technology. */
  placeholder?: string;
  /** Class applied to the outer mount element. Style its .onyxia-richtext-content child to customize the editor. */
  className?: string;
  /** Whether the document can be edited. Defaults to true. */
  editable?: boolean;
  /** Receives normalized HTML after document changes, including undo and redo. */
  onChange?: (html: string) => void;
  /** Receives the initial toolbar snapshot and subsequent changes to it. */
  onStateChange?: (state: RichTextState) => void;
}
