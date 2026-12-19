import assert from 'node:assert/strict'

function once(code: string, before: string, after: string) {
  assert.equal(code.split(before).length, 2, 'Review Octane conversion for ' + before)
  return code.replace(before, after)
}

// DOM text inputs report each edit on input. Change fires when editing ends.
const inputs = new Set([
  'controls/color-picker',
  'controls/select',
  'controls/pin-input',
  'controls/typeahead',
  'controls/coordinate-field',
  'app-commands/palette/index',
])

export function prepare(file: string, code: string) {
  code = code
    .replace(/from 'one\/values'/g, "from 'onyxia/octane-host.js'")
    .replace(
      /(import \{ (?:platform, )?use(?:WindowSize|KeyboardValues|ReducedMotion) \} from )'one'/g,
      "$1'onyxia/octane-host.js'",
    )

  code = code.replaceAll("from 'one/gestures'", "from 'onyxia/octane-one.js'")
  if (
    file.startsWith('data-grid/') ||
    file.startsWith('controls/') ||
    file === 'lightbox/viewer' ||
    file === 'app-commands/palette/parts'
  ) {
    code = code.replaceAll("from 'one/ui'", "from 'onyxia/octane-one.js'")
  }

  if (file.startsWith('files/react/')) {
    code = code.replaceAll("'onyxia/files/react/", "'./")
  }

  if (inputs.has(file)) {
    code = once(code, 'onChange:', 'onInput:')
    if (file === 'app-commands/palette/index') {
      code = once(
        code,
        'props.onChange?.(event)',
        'props.onInput?.(event)\n        props.onChange?.(event)',
      )

      code = once(code, 'value: query,', 'value: query,\n      onChange: undefined,')
    }
  }

  switch (file) {
    case 'polish/transitions':
      return once(
        code,
        "import { Presence } from 'one/ui'",
        "import { Presence } from 'onyxia/octane-host.js'",
      )
    case 'controls/widgets':
      code = once(
        code,
        "import { defineSkin, SkinProvider } from 'one/skin'",
        "import { defineSkin } from 'one/skin'\nimport { SkinContext } from 'onyxia/octane-one.js'",
      )

      // Onyxia uses a static skin with only declarations for these four parts.
      return code
        .replaceAll('<SkinProvider skin={shared}>', '<SkinContext value={shared}>')
        .replaceAll('</SkinProvider>', '</SkinContext>')
    case 'controls/editors':
      // Let One register the editor with its parent Field and handle reset,
      // validation and control IDs. Onyxia still owns the surrounding UI.
      code = once(code, '<input', '<OneInput')
      code = once(code, '<textarea', '<OneTextArea')
      code = once(
        code,
        'onChange={(event) => change(event.currentTarget.value)}',
        'onValueChange={change}',
      )

      code = once(
        code,
        'onChange={(event) => onValueChange?.(event.currentTarget.value)}',
        'onValueChange={onValueChange}',
      )

      return (
        "import { Input as OneInput, TextArea as OneTextArea } from 'onyxia/octane-one.js'\n" + code
      )
    case 'controls/typeahead':
    case 'lightbox/viewer':
      return once(code, 'event.nativeEvent.isComposing', 'event.isComposing')
    case 'valtio/pinned-proxy':
      return once(code, 'createElement(context.Provider,', 'createElement(context,')
    case 'valtio/state':
      return code.replaceAll('created by onyxia/valtio.', 'created by @onyxia-js/octane/valtio.')
    case 'json-render/catalog/index':
      return once(code, "'@json-render/react/schema'", "'./schema.js'")
    case 'json-render/index':
      code = once(
        code,
        "defineRegistry, useBoundProp, type Components } from '@json-render/react'",
        "defineRegistry, type Components } from './registry.js'",
      )

      code = once(code, 'Switch({ props, bindings })', 'Switch({ props, bindings, store })')
      code = once(
        code,
        'const [checked, setChecked] = useBoundProp(result.data?.checked, bindings?.checked)',
        'const checked = result.data?.checked\n      const path = bindings?.checked\n      const setChecked = (value: boolean) => { if (path) store?.set(path, value) }',
      )

      return once(code, 'disabled={!bindings?.checked}', 'disabled={!path || !store}')
    case 'unocss/index':
      return attributify(code)
    case 'icons/svg':
      // Icon code is generated after compilation, so provide a stable hook key here.
      code = once(
        code,
        'import { jsx, jsxs } from "one/jsx-runtime";',
        'import { createElement as jsx, createElement as jsxs } from "octane";',
      )

      code = once(
        code,
        'import { useId } from "react";',
        'import { useId } from "octane"; const idSlot = Symbol();',
      )

      return once(code, 'Array.from(useId(),', 'Array.from(useId(idSlot),')
    case 'app-commands/bun/strip-metadata':
      return once(code, "'onyxia/app-commands'", "'@onyxia-js/octane/app-commands'")
    case 'tweaks/bun/index':
      return once(code, String.raw`/^onyxia\/tweaks$/`, String.raw`/^@onyxia-js\/octane\/tweaks$/`)
    default:
      return code
  }
}

function attributify(code: string) {
  return code
    .replace(
      "Exclude<BasicAttributes, 'disabled' | 'size'>",
      "Exclude<BasicAttributes, 'disabled' | 'size' | 'children' | 'content' | 'color' | 'translate' | 'slot' | 'class' | 'style' | 'ref' | 'default' | 'hidden' | 'dir'>",
    )
    .replace(
      /declare module 'react' \{([\s\S]*?)\n\}/,
      "declare module 'octane/jsx-runtime' {\n namespace Octane { $1\n }\n}",
    )
}

export function adapt(file: string, code: string, server: boolean) {
  if (server && file === 'icons/svg') {
    return code.replaceAll('from "octane";', 'from "octane/server";')
  }

  if (file === 'polish/transitions') {
    code = once(
      code,
      'export function Stagger(',
      "import { descriptorChildren } from 'octane'\nexport const Stagger = descriptorChildren(function Stagger(",
    )

    code = once(code, '))\n}\n\n/** Animate intrinsic', '))\n})\n\n/** Animate intrinsic')
  }

  // On the server read the vanilla snapshot without activating a subscription.
  if (server && (file === 'valtio/state-react' || file === 'valtio/form/controller')) {
    const name = file === 'valtio/state-react' ? 'valtioUseSnapshot' : 'useSnapshot'
    const alias = name === 'useSnapshot' ? '' : ' as ' + name

    return once(
      code,
      'import { useSnapshot' + alias + " } from '@octanejs/valtio/react'",
      'import { snapshot as ' + name + " } from '@octanejs/valtio/vanilla'",
    )
  }

  return code
}

// Start from the strict One build's public signatures, preserving host-specific types.
export function declarations(file: string, code: string) {
  if (file === 'unocss/index') {
    code = attributify(code)
  }

  if (inputs.has(file) || file === 'controls/tokenizer') {
    code = code.replaceAll('onChange:', 'onInput:')
  }

  return code
    .replaceAll('"prosemirror-model"', '"@tiptap/pm/model"')
    .replaceAll('@json-render/react', './registry.js')
    .replaceAll(/(['"])react\1/g, "'octane'")
    .replaceAll(/(['"])valtio\/vanilla\1/g, "'@octanejs/valtio/vanilla'")
    .replaceAll(/\bReact\.(?=[A-Z])/g, 'import("octane").')
    .replaceAll(
      /import\(["']one\/jsx["']\)\.JSX\.Element\b/g,
      'import("octane/jsx-runtime").JSX.Element',
    )
    .replaceAll(
      /import type \{ JSX \} from 'one\/jsx(?:-runtime)?'/g,
      "import type { JSX } from 'octane/jsx-runtime'",
    )
    .replaceAll('.ForwardRefExoticComponent<', '.ComponentType<')
    .replaceAll('.FunctionComponentElement<', '.ElementDescriptor<')
    .replaceAll(/\.(ChangeEvent|FocusEvent|MouseEvent)<(\w+), \w+>/g, '.$1<$2>')
    .replaceAll('.SyntheticEvent<HTMLImageElement, Event>', '.ChangeEvent<HTMLImageElement>')
    .replaceAll(
      "import('octane').HTMLInputAutoCompleteAttribute",
      "import('octane').JSX.IntrinsicElements['input']['autoComplete']",
    )
    .replaceAll('One.CSSProperties', 'import("one/jsx").CSSProperties')
    .replaceAll(' from React', ' from Octane')
}
