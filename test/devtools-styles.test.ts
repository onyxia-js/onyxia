import { expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  connectDevtoolsBridge,
  type DevtoolsSocket,
} from 'onyxia/devtools/bridge'

import { devtoolsStylesPlugin } from 'onyxia/devtools/styles'
import { createTweakStore } from 'onyxia/tweaks'
import {
  encodeFrame,
  isSnapshot,
  parseFrame,
} from '../src/devtools/protocol.ts'

test('the Bun plugin preserves css calls and publishes executed sites through the bridge', async () => {
  const root = await mkdtemp(join(import.meta.dir, '.devtools-styles-'))

  try {
    await mkdir(join(root, 'styled-system'))
    await writeFile(
      join(root, 'styled-system', 'css.ts'),
      `export function css(value: string) { return "class-" + value; }`,
    )

    const entrypoint = join(root, 'app.ts')

    await writeFile(
      entrypoint,
      `
import { css as style } from "./styled-system/css";
import * as theme from "./custom-css";
import { css } from "./unrelated";
export const nested = style(theme.css("token"));
export const other = css("other");
export const shadow = ((style: (value: string) => string) => style("hidden"))(css);
export const inactive = () => style("inactive");
    `,
    )

    for (const name of ['custom-css', 'unrelated']) {
      await writeFile(
        join(root, `${name}.ts`),
        `export { css } from "./styled-system/css";`,
      )
    }

    const build = await Bun.build({
      entrypoints: [entrypoint],
      outdir: join(root, 'build'),
      external: ['onyxia/devtools/bridge'],
      plugins: [
        devtoolsStylesPlugin({ root, cssImportSources: ['./custom-css'] }),
      ],
    })

    expect(build.success).toBe(true)

    const app = await import(build.outputs[0].path)

    expect(app.nested).toBe('class-class-token')
    expect(app.other).toBe('class-other')
    expect(app.shadow).toBe('class-hidden')

    const messages: string[] = []
    const socket: DevtoolsSocket = {
      onopen: null,
      onmessage: null,
      onclose: null,
      send: (text) => messages.push(text),
      close() {},
    }

    const stop = connectDevtoolsBridge({
      endpoint: 'ws://127.0.0.1:43210',
      grant: 'a'.repeat(64),
      label: 'Test',
      tweaks: createTweakStore(),
      openSocket: () => socket,
    })

    try {
      socket.onmessage?.({
        data: encodeFrame('ready', { resumeGrant: 'b'.repeat(64) }),
      })

      const snapshot = parseFrame(messages[0])?.snapshot

      expect(isSnapshot(snapshot)).toBe(true)
      expect(snapshot).toEqual({
        actions: [],
        tweaks: [],
        styles: [
          {
            location: 'app.ts:5:23',
            className: 'class-class-token',
            source: 'style(theme.css("token"))',
          },
          {
            location: 'app.ts:5:29',
            className: 'class-token',
            source: 'theme.css("token")',
          },
        ],
      })
    } finally {
      stop()
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
