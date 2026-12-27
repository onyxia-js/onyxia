import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { names } from '../gallery/catalog.ts'

const [baseline, current, ...selected] = process.argv.slice(2)
if (!current || resolve(current) === resolve(baseline))
  throw new Error(
    'Pass separate baseline and current screenshot folders, optionally followed by hosts',
  )
const hosts = ['web', 'macos', 'ios', 'android']
const top = { web: 0, macos: 64, ios: 180, android: 100 }
const bottom = { web: 0, macos: 12, ios: 90, android: 150 }
const browser = await chromium.launch()
let compared = 0
let changes = 0
let live = 0
try {
  const page = await browser.newPage()
  for (const host of selected.length ? selected : hosts) {
    if (!hosts.includes(host)) throw new Error('Unknown host ' + host)
    for (const theme of ['light', 'dark']) {
      for (const name of names) {
        const file = [host, theme, name].join('-') + '.png'
        const sources = [baseline, current].map(
          (dir) => 'data:image/png;base64,' + readFileSync(resolve(dir, file)).toString('base64'),
        )
        const diff = await page.evaluate(
          async ({ sources, start, end }) => {
            const images = await Promise.all(
              sources.map(async (src) => {
                const image = new Image()
                image.src = src
                await image.decode()
                return image
              }),
            )
            const { width, height } = images[0]
            if (images[1].width !== width || images[1].height !== height)
              return 'dimensions changed'
            const canvas = document.createElement('canvas')
            canvas.width = width
            canvas.height = height - start - end
            const context = canvas.getContext('2d', { willReadFrequently: true })
            const [before, after] = images.map((image) => {
              context.clearRect(0, 0, width, canvas.height)
              context.drawImage(image, 0, -start)
              return context.getImageData(0, 0, width, canvas.height).data
            })
            let pixels = 0
            for (let i = 0; i < before.length; i += 4) {
              for (let channel = i; channel < i + 4; channel++) {
                if (Math.abs(before[channel] - after[channel]) > 8) {
                  pixels++
                  break
                }
              }
            }
            return pixels
          },
          { sources, start: top[host], end: bottom[host] },
        )
        compared++
        if (diff) {
          const dynamic = typeof diff === 'number' && ['Spinner', 'Monitor'].includes(name)
          console.log(file, diff, dynamic ? 'live content, review manually' : 'changed')
          if (dynamic) live++
          else changes++
        }
      }
    }
  }
} finally {
  await browser.close()
}
console.log(changes, 'static changes and', live, 'live changes out of', compared)
if (changes) process.exitCode = 1
