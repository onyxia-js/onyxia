import { chromium } from '@playwright/test'
import { createServer } from 'node:http'
import { mkdirSync, writeFileSync } from 'node:fs'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { homedir } from 'node:os'
import { names } from '../gallery/catalog.ts'

const run = promisify(execFile)
const out = process.env.PANDA_REPORT_DIR ?? homedir() + '/dev/reports/onyxia/panda'
mkdirSync(out, { recursive: true })
const tasks = ['light', 'dark'].flatMap((theme) => names.map((name) => theme + '-' + name))
const hosts = process.argv.slice(2)
if (!hosts.length || hosts.some((host) => !['web', 'ios', 'macos', 'android'].includes(host)))
  throw new Error('Pass one or more of web macos ios android')
const serial = process.env.ANDROID_SERIAL
if (hosts.includes('android') && !serial)
  throw new Error('Set ANDROID_SERIAL to the gallery emulator')
const windowId = hosts.includes('macos')
  ? (
      await run('swift', [
        '-e',
        `
import CoreGraphics
let windows = CGWindowListCopyWindowInfo([.optionOnScreenOnly,.excludeDesktopElements],0) as! [[String:Any]]
let matches = windows.filter { $0["kCGWindowOwnerName"] as? String == "PandaGallery" && $0["kCGWindowLayer"] as? Int == 0 }
guard matches.count == 1 else { fatalError("Open one PandaGallery window") }
print(matches[0]["kCGWindowNumber"]!)
`,
      ])
    ).stdout.trim()
  : null
const browser = hosts.includes('web') ? await chromium.launch() : null
const page = await browser?.newPage({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 2 })
page?.on('pageerror', (error) => {
  throw error
})

async function capture(host, path) {
  if (host === 'web') await page.screenshot({ path })
  else if (host === 'android') {
    const { stdout } = await run('adb', ['-s', serial, 'shell', 'dumpsys', 'window'])
    if (
      !stdout
        .split('\n')
        .some(
          (line) => line.includes('mCurrentFocus') && line.includes('dev.one.app.pandagallery/'),
        )
    )
      throw new Error('Android gallery lost focus')
    const image = await run('adb', ['-s', serial, 'exec-out', 'screencap', '-p'], {
      encoding: 'buffer',
      maxBuffer: 16 * 1024 * 1024,
    })
    writeFileSync(path, image.stdout)
  } else if (host === 'macos') await run('screencapture', ['-x', '-o', '-l', windowId, path])
  else
    await run('xcrun', [
      'simctl',
      'io',
      '776C9DF1-2853-4636-93E4-EF125CF9B24C',
      'screenshot',
      '--mask=ignored',
      path,
    ])
}

// A host stays on the current example until its screenshot has been written.
const pending = new Map(hosts.map((host) => [host, 0]))
const active = new Set()
const timeout = setTimeout(() => {
  throw new Error('Waiting for ' + [...pending.keys()].join(', '))
}, 90000)
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost')
  const host = url.pathname.slice(1)
  const index = pending.get(host)
  res.setHeader('Access-Control-Allow-Origin', 'http://127.0.0.1:46782')
  res.setHeader('Cache-Control', 'no-store')
  if (index === undefined) return res.end('-1')
  if (!active.has(host) && url.searchParams.get('shown') === String(index)) {
    active.add(host)
    const task = tasks[index]
    console.log(host, index, task)
    // Wait for keyboard presentation and the resulting viewport resize.
    if (task.endsWith('-CommandPalette')) await new Promise((resolve) => setTimeout(resolve, 2200))
    await capture(host, out + '/' + host + '-' + task + '.png')
    timeout.refresh()
    if (index + 1 === tasks.length) pending.delete(host)
    else pending.set(host, index + 1)
    active.delete(host)
  }
  res.end(String(pending.get(host) ?? -1))
  if (!pending.size) {
    clearTimeout(timeout)
    server.close()
    await browser?.close()
  }
}).listen(46781, '127.0.0.1')
await page?.goto('http://127.0.0.1:46782/')
