import { getSchema } from '@tiptap/core'
import {
  lift,
  liftEmptyBlock,
  newlineInCode,
  setBlockType,
  splitBlock,
  toggleMark,
  wrapIn,
} from '@tiptap/pm/commands'

import { closeHistory, history, redo, undo } from '@tiptap/pm/history'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { liftListItem, sinkListItem, splitListItem, wrapInList } from '@tiptap/pm/schema-list'

import { EditorState, TextSelection, type Command } from '@tiptap/pm/state'
import StarterKit from '@tiptap/starter-kit'
import type { ReactNode } from 'react'
import type {
  RichTextEditorHandle,
  RichTextFormat,
  RichTextSelection,
  RichTextState,
} from 'onyxia/richtext/contract.js'

import { parseNativeHTML, serializeNativeHTML } from 'onyxia/richtext/native-dom.js'

const schema = getSchema([
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    horizontalRule: false,
    trailingNode: false,
    link: { openOnClick: false },
  }),
])

const enterBlock: Command = (state, dispatch) =>
  splitListItem(schema.nodes.listItem)(state, dispatch) ||
  newlineInCode(state, dispatch) ||
  liftEmptyBlock(state, dispatch) ||
  splitBlock(state, dispatch)

type TextPosition = { from: number; to: number }

function textPositions(doc: ProseMirrorNode) {
  const text: string[] = []
  const positions: TextPosition[] = []
  let previousBlockEnd: number | undefined

  function append(value: string, from: number) {
    for (let index = 0; index < value.length; index += 1) {
      text.push(value[index])
      positions.push({ from: from + index, to: from + index + 1 })
    }
  }

  function inline(node: ProseMirrorNode, position: number) {
    if (node.isText) {
      append(node.text ?? '', position)
      return
    }

    if (node.type.name === 'hardBreak') {
      append('\n', position)
      return
    }

    node.content.forEach((child, offset) => {
      inline(child, position + offset)
    })
  }

  function visit(node: ProseMirrorNode, position: number) {
    if (node.isTextblock) {
      const start = position + 1
      const end = position + node.nodeSize - 1

      if (previousBlockEnd !== undefined) {
        text.push('\n')
        positions.push({ from: previousBlockEnd, to: start })
      }

      node.content.forEach((child, offset) => {
        inline(child, start + offset)
      })

      previousBlockEnd = end
      return
    }

    node.content.forEach((child, offset) => {
      visit(child, position + (node.type.name === 'doc' ? 0 : 1) + offset)
    })
  }

  visit(doc, 0)
  return { text: text.join(''), positions }
}

function positionAtOffset(
  doc: ProseMirrorNode,
  positions: readonly TextPosition[],
  offset: number,
) {
  const first = positions[0]
  const last = positions.at(-1)

  if (!first || !last) {
    return TextSelection.atStart(doc).from
  }

  if (offset <= 0) {
    return first.from
  }

  if (offset >= positions.length) {
    return last.to
  }

  return positions[offset]?.from ?? last.to
}

function offsetAtPosition(positions: readonly TextPosition[], position: number) {
  const exact = positions.findIndex((item) => item.from >= position)

  if (exact >= 0) {
    return exact
  }

  return positions.length
}

function selectionOf(state: EditorState): RichTextSelection {
  return { anchor: state.selection.anchor, head: state.selection.head }
}

function activeFormats(state: EditorState): RichTextFormat[] {
  const selection = state.selection
  const marks = selection.empty
    ? selection.$from.marks()
    : (selection.$from.marksAcross(selection.$to) ?? [])

  const active: RichTextFormat[] = []

  for (const [mark, format] of [
    ['bold', 'bold'],
    ['italic', 'italic'],
    ['underline', 'underline'],
    ['strike', 'strikethrough'],
    ['code', 'code'],
    ['link', 'link'],
  ] as const) {
    if (state.schema.marks[mark].isInSet(marks)) {
      active.push(format)
    }
  }

  const parent = selection.$from.parent

  if (parent.type.name === 'heading') {
    active.push(`heading${parent.attrs.level}` as RichTextFormat)
  } else if (parent.type.name === 'paragraph') {
    active.push('paragraph')
  }

  if (parent.type.name === 'codeBlock') {
    active.push('codeBlock')
  }

  if (selection.$from.depth > 0) {
    for (let depth = 1; depth <= selection.$from.depth; depth += 1) {
      const name = selection.$from.node(depth).type.name

      if (name === 'blockquote') {
        active.push('blockquote')
      }

      if (name === 'bulletList') {
        active.push('bulletList')
      }

      if (name === 'orderedList') {
        active.push('orderedList')
      }
    }
  }

  return active
}

export class NativeRichTextModel {
  readonly schema = schema
  state: EditorState
  editable: boolean
  focused = false
  composing = false
  private listeners = new Set<() => void>()

  constructor(html: string, editable = true) {
    this.editable = editable
    this.state = EditorState.create({
      schema,
      doc: parseNativeHTML(html, schema),
      plugins: [history()],
    })
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private publish(documentChanged: boolean) {
    for (const listener of this.listeners) {
      listener()
    }

    return documentChanged
  }

  private dispatch(transaction: Parameters<EditorState['apply']>[0]) {
    const previous = this.state.doc

    this.state = this.state.apply(transaction)

    const changed = !previous.eq(this.state.doc)

    this.publish(changed)
    return changed
  }

  getHTML() {
    return serializeNativeHTML(this.state.doc, schema)
  }

  getText() {
    return textPositions(this.state.doc).text
  }

  getState(): RichTextState {
    const state = this.state
    const canApply = (
      command: (
        state: EditorState,
        dispatch?: (tr: Parameters<EditorState['apply']>[0]) => void,
      ) => boolean,
    ) => this.editable && !this.composing && command(state)

    return {
      selection: selectionOf(state),
      active: activeFormats(state),
      focused: this.focused,
      editable: this.editable,
      canIndent: canApply(sinkListItem(schema.nodes.listItem)),
      canOutdent: canApply(liftListItem(schema.nodes.listItem)),
      canUndo: this.editable && !this.composing && undo(state),
      canRedo: this.editable && !this.composing && redo(state),
    }
  }

  setFocused(focused: boolean) {
    if (focused === this.focused) {
      return
    }

    this.focused = focused
    this.publish(false)
  }

  setEditable(editable: boolean) {
    if (editable === this.editable) {
      return
    }

    this.editable = editable
    this.publish(false)
  }

  setComposing(composing: boolean) {
    if (composing === this.composing) {
      return
    }

    this.composing = composing
    this.publish(false)
  }

  private run(
    command: (
      state: EditorState,
      dispatch?: (tr: Parameters<EditorState['apply']>[0]) => void,
    ) => boolean,
    requireEditable = true,
  ) {
    if (requireEditable && (!this.editable || this.composing)) {
      return false
    }

    return command(this.state, (transaction) => {
      this.dispatch(transaction)
    })
  }

  setHTML(html: string) {
    if (!this.editable || this.composing) {
      return false
    }

    const next = parseNativeHTML(html, schema)
    const transaction = this.state.tr.replaceWith(0, this.state.doc.content.size, next.content)

    transaction.setSelection(TextSelection.atStart(transaction.doc))
    this.dispatch(transaction)
    return true
  }

  setSelection(selection: RichTextSelection) {
    if (this.composing) {
      return false
    }

    const { doc } = this.state
    const valid = (position: number) =>
      Number.isInteger(position) &&
      position >= 0 &&
      position <= doc.content.size &&
      doc.resolve(position).parent.inlineContent

    if (!valid(selection.anchor) || !valid(selection.head)) {
      return false
    }

    this.state = this.state.apply(
      this.state.tr.setSelection(TextSelection.create(doc, selection.anchor, selection.head)),
    )

    this.publish(false)
    return true
  }

  apply(format: Exclude<RichTextFormat, 'link'>) {
    const selection = this.state.selection.$from
    const command = (() => {
      switch (format) {
        case 'bold':
          return toggleMark(schema.marks.bold)
        case 'italic':
          return toggleMark(schema.marks.italic)
        case 'underline':
          return toggleMark(schema.marks.underline)
        case 'strikethrough':
          return toggleMark(schema.marks.strike)
        case 'code':
          return toggleMark(schema.marks.code)
        case 'paragraph':
          return setBlockType(schema.nodes.paragraph)
        case 'heading1':
          return selection.parent.type.name === 'heading' && selection.parent.attrs.level === 1
            ? setBlockType(schema.nodes.paragraph)
            : setBlockType(schema.nodes.heading, { level: 1 })
        case 'heading2':
          return selection.parent.type.name === 'heading' && selection.parent.attrs.level === 2
            ? setBlockType(schema.nodes.paragraph)
            : setBlockType(schema.nodes.heading, { level: 2 })
        case 'heading3':
          return selection.parent.type.name === 'heading' && selection.parent.attrs.level === 3
            ? setBlockType(schema.nodes.paragraph)
            : setBlockType(schema.nodes.heading, { level: 3 })
        case 'blockquote':
          return activeFormats(this.state).includes('blockquote')
            ? lift
            : wrapIn(schema.nodes.blockquote)
        case 'bulletList':
          return this.toggleList('bulletList')
        case 'orderedList':
          return this.toggleList('orderedList')
        case 'codeBlock':
          return setBlockType(
            selection.parent.type.name === 'codeBlock'
              ? schema.nodes.paragraph
              : schema.nodes.codeBlock,
          )
      }
    })()

    return this.run(command)
  }

  private toggleList(name: 'bulletList' | 'orderedList') {
    const target = schema.nodes[name]
    const { $from } = this.state.selection
    let currentDepth = 0

    for (let depth = $from.depth; depth > 0; depth -= 1) {
      const type = $from.node(depth).type

      if (type === schema.nodes.bulletList || type === schema.nodes.orderedList) {
        currentDepth = depth
        break
      }
    }

    if (!currentDepth) {
      const wrapSelection = wrapInList(target)

      return (state: EditorState, dispatch?: (tr: Parameters<EditorState['apply']>[0]) => void) => {
        if (wrapSelection(state, dispatch)) {
          return true
        }

        const { $from, $to } = state.selection
        const range = $from.blockRange($to)

        if (!range) {
          return false
        }

        const paragraph = schema.nodes.paragraph
        const transaction = state.tr
        let normalized = false

        state.doc.nodesBetween(
          range.start,
          range.end,
          (node: ProseMirrorNode, position: number) => {
            if (
              node.isTextblock &&
              node.type !== paragraph &&
              paragraph.validContent(node.content)
            ) {
              transaction.setNodeMarkup(position, paragraph)
              normalized = true
            }
          },
        )

        if (!normalized) {
          return false
        }

        const normalizedState = state.apply(transaction)

        if (!wrapInList(target)(normalizedState)) {
          return false
        }

        if (!dispatch) {
          return true
        }

        dispatch(transaction)
        return wrapInList(target)(normalizedState, dispatch)
      }
    }

    if ($from.node(currentDepth).type === target) {
      return liftListItem(schema.nodes.listItem)
    }

    return (
      state: EditorState,
      dispatch?: (transaction: Parameters<EditorState['apply']>[0]) => void,
    ) => {
      if (!dispatch) {
        return true
      }

      const transaction = state.tr.setNodeMarkup($from.before(currentDepth), target)

      dispatch(transaction)
      return true
    }
  }

  linkTo(url: string) {
    const href = url.trim()

    if (!href || !this.editable || this.composing) {
      return false
    }

    const { state } = this
    const range = state.selection.empty ? this.linkRangeAtSelection() : state.selection

    const mark = schema.marks.link.create({ href })

    if (range.from === range.to) {
      const marks = state.storedMarks ?? state.selection.$from.marks()

      if (
        !state.selection.$from.parent.type.allowsMarkType(mark.type) ||
        marks.some((existing) => existing.type.excludes(mark.type) && existing.type !== mark.type)
      ) {
        return false
      }

      this.dispatch(state.tr.addStoredMark(mark))
      return true
    }

    return this.dispatch(state.tr.addMark(range.from, range.to, mark))
  }

  private linkRangeAtSelection() {
    const { $from } = this.state.selection
    const link = $from.marks().find((mark) => mark.type === schema.marks.link)

    if (!link) {
      return this.state.selection
    }

    const parent = $from.parent
    const offsets: number[] = []
    let offset = 0
    let first = -1
    let last = -1

    for (let index = 0; index < parent.childCount; index += 1) {
      const node = parent.child(index)

      offsets.push(offset)

      const end = offset + node.nodeSize
      const hasLink = node.marks.some((mark) => mark.type === schema.marks.link && mark.eq(link))

      if (hasLink && offset <= $from.parentOffset && end >= $from.parentOffset) {
        first = index
        last = index
      }

      offset = end
    }

    if (first < 0) {
      return this.state.selection
    }

    const hasSameLink = (index: number) =>
      parent.child(index).marks.some((mark) => mark.type === schema.marks.link && mark.eq(link))

    while (first > 0 && hasSameLink(first - 1)) {
      first -= 1
    }

    while (last + 1 < parent.childCount && hasSameLink(last + 1)) {
      last += 1
    }

    return {
      from: $from.start() + offsets[first],
      to: $from.start() + offsets[last] + parent.child(last).nodeSize,
    }
  }

  removeLink() {
    if (!this.editable || this.composing) {
      return false
    }

    const state = this.state
    const { from, to, empty } = state.selection

    if (empty) {
      const range = this.linkRangeAtSelection()

      if (range.from < range.to) {
        return this.dispatch(state.tr.removeMark(range.from, range.to, schema.marks.link))
      }

      const mark =
        state.storedMarks?.find((item) => item.type === schema.marks.link) ??
        state.selection.$from.marks().find((item) => item.type === schema.marks.link)

      if (!mark) {
        return false
      }

      this.dispatch(state.tr.removeStoredMark(mark))
      return true
    }

    return this.dispatch(state.tr.removeMark(from, to, schema.marks.link))
  }

  indent() {
    return this.run(sinkListItem(schema.nodes.listItem))
  }

  outdent() {
    return this.run(liftListItem(schema.nodes.listItem))
  }

  undo() {
    return this.run(undo)
  }

  redo() {
    return this.run(redo)
  }

  enter() {
    return this.run(enterBlock)
  }

  replaceText(value: string, caret?: number | null) {
    if (!this.editable || this.composing) {
      return false
    }

    const { doc, selection } = this.state
    const { text: previous, positions } = textPositions(doc)

    if (previous === value) {
      return false
    }

    // Identical adjacent characters can have different marks. Prefer the selected
    // range, then the textarea's new caret, before inferring a change from text alone.
    let prefix = offsetAtPosition(positions, selection.from)
    let previousEnd = offsetAtPosition(positions, selection.to)
    const delta = value.length - previous.length
    const matches = () =>
      prefix >= 0 &&
      previousEnd >= prefix &&
      previousEnd <= previous.length &&
      previousEnd + delta >= prefix &&
      previous.slice(0, prefix) === value.slice(0, prefix) &&
      previous.slice(previousEnd) === value.slice(previousEnd + delta)

    if (!matches() && caret != null) {
      prefix = caret - Math.max(delta, 0)
      previousEnd = caret - delta
    }

    if (!matches()) {
      prefix = 0
      while (
        prefix < previous.length &&
        prefix < value.length &&
        previous[prefix] === value[prefix]
      ) {
        prefix++
      }

      previousEnd = previous.length
      while (
        previousEnd > prefix &&
        previousEnd + delta > prefix &&
        previous[previousEnd - 1] === value[previousEnd + delta - 1]
      ) {
        previousEnd--
      }
    }

    const from = positionAtOffset(doc, positions, prefix)
    const to = positionAtOffset(doc, positions, previousEnd)
    const inserted = value.slice(prefix, previousEnd + delta)

    if (!inserted.includes('\n')) {
      const transaction = this.state.tr.insertText(inserted, from, to)
      const cursor = Math.min(from + inserted.length, transaction.doc.content.size)

      transaction.setSelection(TextSelection.near(transaction.doc.resolve(cursor), 1))

      return this.dispatch(transaction)
    }

    // Run block-specific Enter commands against the evolving document, but commit
    // only the completed paste to history and subscribers.
    const transaction = closeHistory(this.state.tr.delete(from, to))

    transaction.setSelection(
      TextSelection.near(transaction.doc.resolve(Math.min(from, transaction.doc.content.size)), 1),
    )

    for (const [index, line] of inserted.split('\n').entries()) {
      if (index) {
        const interim = EditorState.create({
          doc: transaction.doc,
          selection: transaction.selection,
        })

        const split = enterBlock(interim, (change) => {
          for (const step of change.steps) {
            transaction.step(step)
          }

          transaction.setSelection(change.selection.getBookmark().resolve(transaction.doc))
        })

        if (!split) {
          return false
        }
      }

      if (line) {
        transaction.insertText(line)
      }
    }

    return this.dispatch(transaction)
  }

  offsetAtPosition(position: number) {
    return offsetAtPosition(textPositions(this.state.doc).positions, position)
  }

  positionAtOffset(offset: number) {
    const { doc } = this.state

    return positionAtOffset(doc, textPositions(doc).positions, offset)
  }

  focus() {
    this.focused = true
    this.publish(false)
  }
  blur() {
    this.setFocused(false)
  }

  handle(focus: () => void, blur: () => void): RichTextEditorHandle {
    const runAndFocus = async (command: () => boolean) => {
      const success = command()

      if (success) {
        focus()
      }

      return success
    }

    return {
      getHTML: () => this.getHTML(),
      getState: () => this.getState(),
      setHTML: async (html) => this.setHTML(html),
      setSelection: async (selection) => this.setSelection(selection),
      apply: async (format) => runAndFocus(() => this.apply(format)),
      linkTo: async (url) => runAndFocus(() => this.linkTo(url)),
      removeLink: async () => runAndFocus(() => this.removeLink()),
      indent: async () => runAndFocus(() => this.indent()),
      outdent: async () => runAndFocus(() => this.outdent()),
      undo: async () => this.undo(),
      redo: async () => this.redo(),
      focus,
      blur,
    }
  }
}

export function renderRichText(
  node: ProseMirrorNode,
  position: number,
  selection: RichTextSelection,
  styles: Record<string, string>,
  React: typeof import('react'),
  caretPlaced = { value: false },
): ReactNode {
  const { createElement } = React
  const selectionFrom = Math.min(selection.anchor, selection.head)
  const selectionTo = Math.max(selection.anchor, selection.head)

  if (node.isText) {
    const value = node.text ?? ''
    const cuts = new Set([0, value.length])

    if (selectionFrom > position && selectionFrom < position + value.length) {
      cuts.add(selectionFrom - position)
    }

    if (selectionTo > position && selectionTo < position + value.length) {
      cuts.add(selectionTo - position)
    }

    const boundaries = [...cuts].sort((a, b) => a - b)
    const pieces: ReactNode[] = []

    for (let index = 0; index < boundaries.length - 1; index += 1) {
      const from = boundaries[index]
      const to = boundaries[index + 1]

      if (!caretPlaced.value && position + from === selection.head) {
        pieces.push(
          createElement('span', {
            key: `caret-${from}`,
            className: styles.caret,
            'aria-hidden': true,
          }),
        )

        caretPlaced.value = true
      }

      let offset = from
      const characters = Array.from(value.slice(from, to), (character) => {
        const start = position + offset

        offset += character.length
        return createElement(
          'span',
          {
            key: `character-${start}`,
            'data-doc-from': start,
            'data-doc-to': position + offset,
          },
          character,
        )
      })

      pieces.push(
        createElement(
          'span',
          {
            key: `text-${from}`,
            className:
              position + from < selectionTo && position + to > selectionFrom
                ? styles.selectedText
                : undefined,
          },
          characters,
        ),
      )
    }

    if (!caretPlaced.value && selection.head === position + value.length) {
      pieces.push(
        createElement('span', {
          key: 'caret-end',
          className: styles.caret,
          'aria-hidden': true,
        }),
      )

      caretPlaced.value = true
    }

    let content: ReactNode = pieces

    for (const mark of [...node.marks].reverse()) {
      const tag =
        mark.type.name === 'bold'
          ? 'strong'
          : mark.type.name === 'italic'
            ? 'em'
            : mark.type.name === 'underline'
              ? 'u'
              : mark.type.name === 'strike'
                ? 's'
                : mark.type.name === 'code'
                  ? 'code'
                  : mark.type.name === 'link'
                    ? 'a'
                    : 'span'

      content = createElement(
        tag,
        { key: `${mark.type.name}-${position}`, href: mark.attrs.href },
        content,
      )
    }

    return content
  }

  if (node.type.name === 'hardBreak') {
    return createElement('br', { key: `break-${position}` })
  }

  const children: ReactNode[] = []

  node.content.forEach((child, offset) => {
    children.push(
      renderRichText(
        child,
        position + (node.isBlock && !node.isTextblock ? 1 : node.isTextblock ? 1 : 0) + offset,
        selection,
        styles,
        React,
        caretPlaced,
      ),
    )
  })

  if (node.type.name === 'doc') {
    return createElement(React.Fragment, { key: 'doc' }, children)
  }

  const tag =
    node.type.name === 'doc'
      ? 'div'
      : node.type.name === 'heading'
        ? `h${node.attrs.level}`
        : node.type.name === 'codeBlock'
          ? 'pre'
          : node.type.name === 'orderedList'
            ? 'ol'
            : node.type.name === 'bulletList'
              ? 'ul'
              : node.type.name === 'listItem'
                ? 'li'
                : node.type.name === 'blockquote'
                  ? 'blockquote'
                  : 'p'

  const className =
    node.type.name === 'paragraph'
      ? styles.paragraph
      : node.type.name === 'heading'
        ? styles.heading
        : node.type.name === 'blockquote'
          ? styles.blockquote
          : node.type.name === 'codeBlock'
            ? styles.codeBlock
            : undefined

  const startCaret =
    !caretPlaced.value &&
    selection.head === position + 1 &&
    node.isTextblock &&
    node.childCount === 0
      ? createElement('span', {
          key: 'caret-empty',
          className: styles.caret,
          'aria-hidden': true,
        })
      : null

  if (startCaret) {
    caretPlaced.value = true
  }

  return createElement(
    tag,
    {
      key: `${node.type.name}-${position}`,
      className,
      'data-doc-start': node.isTextblock ? position + 1 : undefined,
      'data-doc-empty': node.isTextblock && node.childCount === 0 ? '' : undefined,
    },
    startCaret,
    children,
  )
}
