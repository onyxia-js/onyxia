export type {
  /** Imperative HTML and editing commands. */
  RichTextEditorHandle,
  /** Inputs and callbacks for the editing surface. */
  RichTextEditorProps,
  /** Formatting commands and active formats. */
  RichTextFormat,
  /** Directional document selection. */
  RichTextSelection,
  /** Toolbar state snapshot. */
  RichTextState,
} from "./contract.ts";
/** Headless React editor for browser hosts. */
export { RichTextEditor } from "./editor.web.tsx";
