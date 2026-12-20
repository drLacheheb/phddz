import { readdirSync } from 'node:fs'
import { setTimeout as sampleInterval } from 'node:timers/promises'

import { type Page } from '@playwright/test'

import type { PdfRuntime } from '../../packages/ui/src/lib/pdf-runtime'
import { student } from './seed'
import { test } from './test'

async function warmRuntime(page: Page, id: string) {
  await page.goto(`${student}/exams/${id}`)
  const url = await page
    .getByRole('link', { name: 'Download PDF' })
    .evaluate((el) => new URL((el as HTMLAnchorElement).href).pathname)
  const files = readdirSync('apps/students/.output/public/assets')
  const moduleUrl = `/assets/${String(files.find((f) => !f.includes('preview-modal') && /^pdf[.-][\w-]+\.js$/.test(f)))}`
  const worker = `/assets/${String(files.find((f) => /^pdf\.worker.*\.mjs$/.test(f)))}`
  await page.evaluate(
    async ({ entry, workerPath, fileUrl }) => {
      const pdf = (await import(entry)) as PdfRuntime
      pdf.GlobalWorkerOptions.workerSrc = workerPath
      const warm = pdf.getDocument({ url: fileUrl })
      await warm.promise
      await warm.destroy()
    },

    { entry: moduleUrl, workerPath: worker, fileUrl: url }
  )
  return { moduleUrl, url }
}

async function paintFirstPage(
  page: Page,
  options: { url: string; moduleUrl: string; strategy: string; large: boolean }
) {
  return await page.evaluate(
    async ({ url, moduleUrl, strategy, large }) => {
      const pdf = (await import(moduleUrl)) as PdfRuntime
      const onDemand = strategy === 'on-demand' || (strategy === 'adaptive' && large)
      const start = performance.now()
      const task = pdf.getDocument({
        url,
        disableAutoFetch: onDemand,
        disableStream: onDemand,
        rangeChunkSize: strategy === 'adaptive' && large ? 131072 : 65536,
        wasmUrl: new URL(`/assets/pdfjs/${pdf.version}/wasm/`, location.origin).href
      })
      const doc = await task.promise
      async function paint(number: number) {
        const p = await doc.getPage(number)
        const viewport = p.getViewport({ scale: 0.6 })
        const canvas = document.createElement('canvas')
        canvas.width = viewport.width
        canvas.height = viewport.height
        await p.render({ canvas, viewport }).promise
      }
      await paint(1)
      Object.assign(window, { jump: () => paint(45), closePreview: () => task.destroy() })
      return Math.round(performance.now() - start)
    },

    options
  )
}

async function measureJump(page: Page) {
  const jumpStart = Date.now()
  await page.evaluate(() =>
    (window as Window & typeof globalThis & { jump: () => Promise<void> }).jump()
  )
  const jump = Date.now() - jumpStart
  await page.evaluate(() =>
    (window as Window & typeof globalThis & { closePreview: () => Promise<void> }).closePreview()
  )

  return jump
}

// Diagnostic only: exercise the built PDF.js library against a range-capable
// Student URL. Warm the module, then clear the HTTP cache for each run.
test('compare PDF transfer policies', async ({ page, pdf }) => {
  test.setTimeout(600_000)

  const { moduleUrl, url } = await warmRuntime(page, pdf.id)
  const session = await page.context().newCDPSession(page)
  await session.send('Network.enable')
  const ids = new Set<string>()
  let bytes = 0
  session.on('Network.requestWillBeSent', ({ request: req, requestId }) => {
    if (req.url === student + url) {
      ids.add(requestId)
    }
  })
  session.on('Network.dataReceived', ({ requestId, dataLength }) => {
    if (ids.has(requestId)) {
      bytes += dataLength
    }
  })
  for (const [profile, kbps, latency] of [
    ['broadband', 25000, 20],
    ['4G', 8000, 70],
    ['constrained', 1500, 150],
    ['3G', 550, 300],
    ['high latency', 4000, 500]
  ] as const) {
    for (const strategy of ['default', 'on-demand', 'adaptive']) {
      ids.clear()
      bytes = 0
      await session.send('Network.clearBrowserCache')
      await session.send('Network.emulateNetworkConditions', {
        offline: false,
        latency,
        downloadThroughput: kbps * 125,
        uploadThroughput: kbps * 125
      })

      const first = await paintFirstPage(page, {
        url,
        moduleUrl,
        strategy,
        large: pdf.size > 1024 * 1024
      })
      const atPaint = bytes
      // Measure background transfer during a fixed observation window.
      await sampleInterval(5000)
      const afterFiveSeconds = bytes

      const jump = await measureJump(page)
      const atClose = bytes
      await sampleInterval(300)
      console.info({
        profile,
        strategy,
        first,
        atPaint,
        afterFiveSeconds,
        jump,
        requests: ids.size,
        afterClose: bytes - atClose
      })
    }
  }
})
