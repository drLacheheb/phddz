import { type ChildProcess, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, rm } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'

import { chromium } from '@playwright/test'

const API_PORT = '4101'
const STUDENT_PORT = '4323'
const API_URL = `http://127.0.0.1:${API_PORT}`
const STUDENT_URL = `http://127.0.0.1:${STUDENT_PORT}`
const TMP_DIR = '/tmp/phddz-lhci'
const ADMIN_EMAIL = 'lighthouse@phddz.org'
const ADMIN_PASSWORD = 'strongpassword123'
const SAMPLE_PDF = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF')

function runCommand(command: string, args: string[], env: NodeJS.ProcessEnv): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env, stdio: 'inherit' })
    child.on('error', reject)
    child.on('exit', (code) => {
      if (code === 0) {
        resolve()
        return
      }
      reject(new Error(`${command} ${args.join(' ')} exited with code ${String(code ?? -1)}`))
    })
  })
}

async function waitForUrl(url: string, timeoutMs = 30_000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url)
      if (response.ok) {
        return
      }
    } catch {
      // Server still starting
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  throw new Error(`Timed out waiting for ${url}`)
}

async function postJson(
  url: string,
  body: unknown,
  cookie?: string
): Promise<{ status: number; json: Record<string, unknown>; cookie: string }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Origin: API_URL
  }
  if (cookie) {
    headers.Cookie = cookie
  }
  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body)
  })
  const nextCookie = response.headers
    .getSetCookie()
    .map((entry) => entry.split(';')[0] ?? '')
    .filter((entry) => entry.length > 0)
    .join('; ')
  const raw: unknown = await response.json()
  const json = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}
  return { status: response.status, json, cookie: nextCookie }
}

async function seedForLighthouse(): Promise<{ examPath: string; coursePackPath: string }> {
  const setupRes = await postJson(`${API_URL}/api/setup/admin`, {
    name: 'Lighthouse Curator',
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD
  })
  if (setupRes.status !== 201) {
    throw new Error(`Setup failed with status ${String(setupRes.status)}`)
  }

  const signInRes = await postJson(`${API_URL}/api/auth/sign-in/email`, {
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD
  })
  if (signInRes.status !== 200 || !signInRes.cookie) {
    throw new Error(`Sign-in failed with status ${String(signInRes.status)}`)
  }
  const cookie = signInRes.cookie

  const uni = await postJson(
    `${API_URL}/api/admin/categories/universities`,
    { name: 'USTHB' },
    cookie
  )
  const spec = await postJson(
    `${API_URL}/api/admin/categories/specialties`,
    { name: 'Artificial Intelligence' },
    cookie
  )
  const mat = await postJson(
    `${API_URL}/api/admin/categories/materials`,
    { name: 'Machine Learning' },
    cookie
  )

  const form = new FormData()
  form.set('universityId', String(uni.json.id))
  form.set('specialtyId', String(spec.json.id))
  form.set('year', '2025')
  form.set('coeff', '3')
  form.set('language', 'FR')
  form.set('materialIds', JSON.stringify([String(mat.json.id)]))
  form.set('file', new File([SAMPLE_PDF], 'usthb_2025_ai.pdf', { type: 'application/pdf' }))

  const publishRes = await fetch(`${API_URL}/api/admin/exams`, {
    method: 'POST',
    headers: { Cookie: cookie, Origin: API_URL },
    body: form
  })
  if (publishRes.status !== 201) {
    throw new Error(`Publish exam failed with status ${String(publishRes.status)}`)
  }
  const exam = (await publishRes.json()) as { id: string }

  const packRes = await postJson(
    `${API_URL}/api/admin/courses`,
    {
      universityId: String(uni.json.id),
      materialId: String(mat.json.id),
      semester: 'S7',
      academicYear: '2024/2025',
      language: 'FR',
      track: 'LMD'
    },
    cookie
  )
  if (packRes.status !== 201) {
    throw new Error(`Create course pack failed with status ${String(packRes.status)}`)
  }
  const sheetForm = new FormData()
  sheetForm.set('category', 'td')
  sheetForm.set('title', 'TD 01: Linear Models')
  sheetForm.append('files', new File([SAMPLE_PDF], 'td01.pdf', { type: 'application/pdf' }))
  const sheetRes = await fetch(`${API_URL}/api/admin/courses/${String(packRes.json.id)}/sheets`, {
    method: 'POST',
    headers: { Cookie: cookie, Origin: API_URL },
    body: sheetForm
  })
  if (sheetRes.status !== 201) {
    throw new Error(`Upload course sheet failed with status ${String(sheetRes.status)}`)
  }

  const examSlug = `usthb-artificial-intelligence-2025-coeff-3-${exam.id}`
  const coursePackSlug = `usthb-machine-learning-s7-2024-2025-${String(packRes.json.id)}`

  return { examPath: `/exams/${examSlug}`, coursePackPath: `/courses/${coursePackSlug}` }
}

async function stopServer(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null || child.pid === undefined) {
    return
  }
  const exited = once(child, 'exit')
  child.kill('SIGTERM')
  await exited
}

async function main(): Promise<void> {
  await rm(TMP_DIR, { recursive: true, force: true })

  const apiEnv: NodeJS.ProcessEnv = {
    ...process.env,
    PORT: API_PORT,
    DATABASE_URL: `${TMP_DIR}/pglite`,
    STORAGE_ROOT: `${TMP_DIR}/storage`,
    BETTER_AUTH_URL: API_URL,
    ALLOWED_ORIGINS: `${API_URL},${STUDENT_URL}`,
    BETTER_AUTH_SECRET: 'lighthouse_secret_key_must_be_at_least_32_characters_long'
  }

  const studentEnv: NodeJS.ProcessEnv = {
    ...process.env,
    HOST: '127.0.0.1',
    PORT: STUDENT_PORT,
    API_INTERNAL_URL: API_URL,
    PUBLIC_API_URL: API_URL,
    PUBLIC_SITE_URL: STUDENT_URL
  }

  await runCommand('pnpm', ['--filter', 'api', 'db:migrate'], apiEnv)

  const children: ChildProcess[] = []
  try {
    const apiServer = spawn('node', ['apps/api/dist/index.js'], { env: apiEnv, stdio: 'inherit' })
    children.push(apiServer)
    await waitForUrl(`${API_URL}/api/health`)

    const { examPath, coursePackPath } = await seedForLighthouse()

    const studentServer = spawn('node', ['apps/student/dist/server/entry.mjs'], {
      env: studentEnv,
      stdio: 'inherit'
    })
    children.push(studentServer)
    await waitForUrl(`${STUDENT_URL}/exams`)

    const xdgConfig = `${TMP_DIR}/xdg-config`
    const xdgCache = `${TMP_DIR}/xdg-cache`
    await Promise.all([mkdir(xdgConfig, { recursive: true }), mkdir(xdgCache, { recursive: true })])

    const lhciBin = path.resolve('node_modules/.bin/lhci')
    await runCommand(
      lhciBin,
      [
        'autorun',
        '--config=lighthouserc.json',
        `--collect.url=${STUDENT_URL}/`,
        `--collect.url=${STUDENT_URL}/exams`,
        `--collect.url=${STUDENT_URL}${examPath}`,
        `--collect.url=${STUDENT_URL}/courses`,
        `--collect.url=${STUDENT_URL}${coursePackPath}`,
        `--collect.url=${STUDENT_URL}/materials`,
        `--collect.url=${STUDENT_URL}/materials/machine-learning`,
        `--collect.url=${STUDENT_URL}/contribute`
      ],
      {
        ...process.env,
        CHROME_PATH: chromium.executablePath(),
        XDG_CONFIG_HOME: xdgConfig,
        XDG_CACHE_HOME: xdgCache
      }
    )
  } finally {
    // PGlite writes its final checkpoint while the API shuts down.
    await Promise.all(children.map(stopServer))
    await rm(TMP_DIR, { recursive: true, force: true })
  }
}

await main()
