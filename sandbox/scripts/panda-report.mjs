import { chromium } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { groups, names } from '../gallery/catalog.ts'

const out = process.env.PANDA_REPORT_DIR ?? homedir() + '/dev/reports/onyxia/panda'
const browser = await chromium.launch()
const page = await browser.newPage()
const images = {}
const hosts = ['web', 'macos', 'ios', 'android']
for (const theme of ['light', 'dark']) {
  for (const name of names) {
    for (const host of hosts) {
      const key = [host, theme, name].join('-')
      const src =
        'data:image/png;base64,' + readFileSync(out + '/' + key + '.png').toString('base64')
      // Keep all of the original image for zoom. Trim only the previews.
      const preview = await page.evaluate(
        async ({ src, host, name }) => {
          const image = new Image()
          image.src = src
          await image.decode()
          const scale = host === 'ios' ? 3 : host === 'android' ? 2.625 : 2
          const wide = [
            'Dialog',
            'AlertDialog',
            'BottomSheet',
            'ToastViewport',
            'Lightbox',
            'CommandPalette',
          ].includes(name)
          const canvas = document.createElement('canvas')
          const ctx = canvas.getContext('2d')
          canvas.width = Math.min(image.width, 402 * scale)
          const top = scale * { web: 92, macos: 116, ios: 84, android: 84 }[host]
          canvas.height = image.height - top - (host === 'ios' ? 72 : host === 'android' ? 150 : 12)
          ctx.drawImage(image, (canvas.width - image.width) / 2, -top)
          const { width, height } = canvas
          const data = ctx.getImageData(0, 0, width, height).data
          let bottom = height
          // Find the last painted row against the top-left background.
          outer: while (bottom > 0) {
            for (let x = Math.round(5 * scale); x < width - 5 * scale; x += Math.round(scale)) {
              const i = ((bottom - 1) * width + x) * 4
              if (data[i] !== data[0] || data[i + 1] !== data[1] || data[i + 2] !== data[2])
                break outer
            }
            bottom--
          }
          const output = document.createElement('canvas')
          const full =
            wide || !bottom || (name === 'SelectOpen' && ['ios', 'android'].includes(host))
          output.width = full ? Math.min(804, image.width) : 804
          output.height = full
            ? Math.round((output.width * image.height) / image.width)
            : Math.round((Math.min(bottom + 24 * scale, height) * 804) / width)
          if (full) output.getContext('2d').drawImage(image, 0, 0, output.width, output.height)
          else
            output.getContext('2d').drawImage(canvas, 0, 0, 804, Math.round((height * 804) / width))
          return output.toDataURL()
        },
        { src, host, name },
      )
      images[key] = { src, preview }
    }
  }
}
await browser.close()
const template = readFileSync(new URL('./panda-report.html', import.meta.url), 'utf8')
writeFileSync(
  out + '/index.html',
  template.replace('GALLERY_DATA', () => JSON.stringify({ groups, hosts, images })),
)
