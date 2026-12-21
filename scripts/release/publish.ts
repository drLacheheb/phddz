import { execFile } from 'node:child_process'
import { appendFile } from 'node:fs/promises'
import process from 'node:process'
import { promisify } from 'node:util'

import { githubRelease, publishedVersion, releaseContext, repository } from './release.ts'

const execute = promisify(execFile)
const registry = `ghcr.io/${repository.toLowerCase()}`
const source = `https://github.com/${repository}`
const digestPattern = /^sha256:[a-f0-9]{64}$/

interface Release {
  ref: string
  sha: string
  directory: string
}

async function imagetools(args: string[]) {
  const result = await execute('docker', ['buildx', 'imagetools', ...args])
  return result.stdout.trim()
}

async function inspectVariants(app: string, { sha, directory }: Release, run: typeof imagetools) {
  const format = [
    '{{.Manifest.Digest}}',
    '{{.Image.OS}}/{{.Image.Architecture}}',
    '{{index .Image.Config.Labels "org.opencontainers.image.source"}}',
    '{{index .Image.Config.Labels "org.opencontainers.image.revision"}}',
    '{{index .Image.Config.Labels "org.opencontainers.image.title"}}'
  ].join(' ')
  const variants = []
  for (const arch of ['amd64', 'arm64']) {
    const layout = `oci-layout://${directory}/verified-${arch}/${app}`
    const actual = await run(['inspect', layout, '--format', format])
    const [digest] = actual.split(' ')
    if (
      !digest ||
      !digestPattern.test(digest) ||
      actual !== `${digest} linux/${arch} ${source} ${sha} phddz-${app}`
    ) {
      throw new Error(`Unexpected image identity for ${app} on linux/${arch}`)
    }
    variants.push({ layout: `${layout}@${digest}`, manifest: `linux/${arch}@${digest}` })
  }
  return { app, variants }
}

async function latestRelease() {
  const { stdout } = await execute('gh', [
    'api',
    `repos/${repository}/releases/latest`,
    '--jq',
    '.tag_name'
  ])
  return stdout.trim()
}

async function publishIndexes(release: Release, tag: string, run: typeof imagetools) {
  const images = []
  // Inspect both artifacts in full before the first registry write.
  for (const app of ['api', 'admin', 'student']) {
    images.push(await inspectVariants(app, release, run))
  }
  const indexes = []
  const format =
    '{{.Manifest.Digest}}{{range .Manifest.Manifests}} {{.Platform.OS}}/{{.Platform.Architecture}}@{{.Digest}}{{end}}'
  for (const { app, variants } of images) {
    const target = `${registry}-${app}:${tag}`
    await run([
      'create',
      '--tag',
      target,
      '--annotation',
      `index:org.opencontainers.image.source=${source}`,
      '--annotation',
      `index:org.opencontainers.image.revision=${release.sha}`,
      ...variants.map(({ layout }) => layout)
    ])
    const [digest, ...members] = (await run(['inspect', target, '--format', format])).split(' ')
    const expected = variants.map(({ manifest }) => manifest)
    if (!digest || !digestPattern.test(digest) || members.sort().join(' ') !== expected.join(' ')) {
      throw new Error(`Unexpected multi-platform index for ${target}`)
    }
    indexes.push({ app, digest })
  }
  return indexes
}

export async function publishImages(
  release: Release,
  run = imagetools,
  { lookup, latest } = { lookup: githubRelease, latest: latestRelease }
) {
  const tag = await publishedVersion(release.ref, release.sha, lookup)
  const indexes = await publishIndexes(release, tag, run)
  // Only promote verified indexes, and never promote a retry of a previous release.
  const promoted = (await latest()) === `v${tag}`
  if (promoted) {
    for (const { app, digest } of indexes) {
      const image = `${registry}-${app}`
      const target = `${image}:latest`
      await run(['create', '--tag', target, `${image}@${digest}`])
      if ((await run(['inspect', target, '--format', '{{.Manifest.Digest}}'])) !== digest) {
        throw new Error(`Unexpected digest for ${target}`)
      }
    }
  }
  const settings = [
    `IMAGE_TAG=${tag}`,
    ...indexes.map(({ app, digest }) => `${app.toUpperCase()}_DIGEST=${digest}`)
  ].join('\n')
  return { settings, promoted }
}

if (import.meta.main) {
  const { ref, sha } = releaseContext()
  const { GITHUB_OUTPUT, GITHUB_STEP_SUMMARY, RUNNER_TEMP } = process.env
  if (!GITHUB_STEP_SUMMARY || !RUNNER_TEMP) {
    throw new Error('Missing GitHub Actions summary or artifact directory')
  }
  const { settings, promoted } = await publishImages({ ref, sha, directory: RUNNER_TEMP })
  if (GITHUB_OUTPUT) {
    await appendFile(GITHUB_OUTPUT, `promoted=${String(promoted)}\n`)
  }
  const status = promoted
    ? 'Updated `latest`. Omit all four variables to follow it on each deployment.'
    : 'Left `latest` unchanged. This release is not marked Latest on GitHub.'
  await appendFile(
    GITHUB_STEP_SUMMARY,
    `## Dokploy release (${sha})\n\n${status}\n\nTo pin this release (Linux amd64 and arm64):\n\n\`\`\`dotenv\n${settings}\n\`\`\`\n`
  )
}
