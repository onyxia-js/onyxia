import { cp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { posix } from 'node:path'
import { exports as moduleExports } from '../package.json'
import { moduleStatusAssets, withModuleStatus } from './module-status'

const root = new URL('../', import.meta.url)
const assets = new URL('docs/assets/module-status/', root)
const sourceIcons = 'assets/readme-icons'
const publishedIcons = `docs/${sourceIcons}`

await mkdir(assets, { recursive: true })
await Promise.all([
  cp(new URL(sourceIcons, root), new URL(publishedIcons, root), {
    recursive: true,
  }),
  ...Object.keys(moduleExports).map(async (subpath) => {
    const modulePath = subpath.slice(2)
    const source = new URL(`src/${modulePath}/README.md`, root)
    const readme = await readFile(source, 'utf8')
    const sourceIconPath = posix.relative(`src/${modulePath}`, sourceIcons)
    const targets = [`docs/${modulePath}.md`]

    // The build also copies Robot's vendored tree, including its READMEs.
    if (modulePath === 'robot' || modulePath.startsWith('robot/')) {
      targets.push(`dist/${modulePath}/README.md`)
    }

    await Promise.all(
      targets.map(async (targetPath) => {
        const target = new URL(targetPath, root)
        const targetDirectory = posix.dirname(targetPath)
        const assetDirectory = posix.relative(
          targetDirectory,
          'docs/assets/module-status',
        )

        const iconPath = posix.relative(targetDirectory, publishedIcons)
        const publishedReadme = readme.replaceAll(
          `![](${sourceIconPath}/`,
          `![](${iconPath}/`,
        )

        await mkdir(new URL('.', target), { recursive: true })
        await writeFile(
          target,
          withModuleStatus(publishedReadme, subpath, assetDirectory),
        )
      }),
    )
  }),
  ...moduleStatusAssets().map(({ filename, svg }) =>
    writeFile(new URL(filename, assets), svg),
  ),
])
