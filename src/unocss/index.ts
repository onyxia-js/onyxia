import {
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises'

import { dirname, join, resolve } from 'node:path'
import { createGenerator, type UserConfig } from '@unocss/core'
import {
  type BasicAttributes,
  presetAttributify,
} from '@unocss/preset-attributify'

import { presetWind3 } from '@unocss/preset-wind3'
import type { BunPlugin } from 'bun'

// One's React JSX pragma uses these types for files with bare Attributify props.
declare module 'react' {
  interface HTMLAttributes<T>
    extends Partial<
      Record<Exclude<BasicAttributes, 'disabled' | 'size'>, string>
    > {}
}

/** Configure UnoCSS generation for a Bun or One app. */
export interface UnoCSSPluginOptions {
  /** Base directory for resolving source directories. Defaults to the working directory. */
  root?: string
  /** Directories scanned for static utilities. Defaults to routes, components, app, and src. */
  sources?: readonly string[]
  /** UnoCSS presets, rules, shortcuts, theme, and safelist added to the plugin defaults. */
  config?: Pick<
    UserConfig,
    'presets' | 'rules' | 'shortcuts' | 'theme' | 'safelist'
  >
}

const namespace = 'onyxia-unocss'
const stylesheet = /^onyxia:uno\.css$/

async function listSources(
  directory: string,
  files: Set<string>,
  directories: Set<string>,
) {
  if (directories.has(directory)) {
    return
  }

  // Track missing directories via their parent so One sees newly added source trees.
  const entries = await readdir(directory, { withFileTypes: true }).catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT') {
        throw error
      }

      return null
    },
  )

  if (!entries) {
    return
  }

  directories.add(directory)
  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') {
      continue
    }

    const path = join(directory, entry.name)

    if (entry.isDirectory()) {
      await listSources(path, files, directories)
    } else if (
      entry.isFile() &&
      /\.[jt]sx?$/.test(entry.name) &&
      !entry.name.endsWith('.d.ts')
    ) {
      files.add(path)
    }
  }
}

async function readSource(file: string) {
  try {
    return await readFile(file, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw error
    }
  }
}

async function writeStylesheet(file: string, css: string) {
  if ((await readSource(file)) === css) {
    return
  }

  const temporary = `${file}.${crypto.randomUUID()}.tmp`

  await mkdir(dirname(file), { recursive: true })
  try {
    await writeFile(temporary, css)
    await rename(temporary, file)
  } finally {
    await rm(temporary, { force: true })
  }
}

/**
 * Generate `onyxia:uno.css` from static utility classes and valued Attributify JSX props.
 *
 * @featured
 */
export function unoCSSPlugin({
  root = process.cwd(),
  sources = ['routes', 'components', 'app', 'src'],
  config,
}: UnoCSSPluginOptions = {}): BunPlugin {
  const projectRoot = resolve(root)
  const generatedCSS = join(projectRoot, '.one', 'onyxia', 'uno.css')
  const sourceDirectories = sources.map((directory) =>
    resolve(projectRoot, directory),
  )

  return {
    name: namespace,
    setup(build) {
      build.onResolve({ filter: stylesheet }, () => ({
        path: 'uno.js',
        namespace,
      }))

      build.onLoad({ filter: /^uno\.js$/, namespace }, async () => {
        const uno = await createGenerator({
          ...config,
          presets: [
            // Wind3's preflight uses ::backdrop, which One's native cascade rejects.
            presetWind3({ preflight: false }),
            presetAttributify({ strict: true, nonValuedAttribute: false }),
            ...(config?.presets ?? []),
          ],
        })

        const files = new Set<string>()
        const directories = new Set<string>()

        for (const directory of sourceDirectories) {
          await listSources(directory, files, directories)
        }

        const tokens = new Set<string>()

        for (const file of [...files].sort()) {
          const source = await readSource(file)

          if (source !== undefined) {
            await uno.applyExtractors(source, file, tokens)
          }
        }

        const { css } = await uno.generate(tokens)

        // One's dev engine loads stylesheets from disk to support SSR and native CSS.
        await writeStylesheet(generatedCSS, css)

        return {
          contents: `import ${JSON.stringify(generatedCSS)}`,
          loader: 'js',
          watchFiles: [...files],
          watchDirectories: [
            ...new Set([
              projectRoot,
              ...sourceDirectories.map(dirname),
              ...directories,
            ]),
          ],
        }
      })
    },
  }
}
