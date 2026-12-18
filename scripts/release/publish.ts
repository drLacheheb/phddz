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

export async function publishImages(release: Release, run = imagetools, lookup = githubRelease) {
  const tag = await publishedVersion(release.ref, release.sha, lookup)
  const images = []
  // Inspect both artifacts in full before the first registry write.
  for (const app of ['api', 'admin', 'student']) {
    images.push(await inspectVariants(app, release, run))
  }
  const settings = [`IMAGE_TAG=${tag}`]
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
    settings.push(`${app.toUpperCase()}_DIGEST=${digest}`)
  }
  return settings.join('\n')
}

if (import.meta.main) {
  const { ref, sha } = releaseContext()
  const { GITHUB_STEP_SUMMARY, RUNNER_TEMP } = process.env
  if (!GITHUB_STEP_SUMMARY || !RUNNER_TEMP) {
    throw new Error('Missing GitHub Actions summary or artifact directory')
  }
  const settings = await publishImages({ ref, sha, directory: RUNNER_TEMP })
  await appendFile(
    GITHUB_STEP_SUMMARY,
    `## Dokploy release (${sha})\n\nLinux amd64 and arm64. Update all four variables together:\n\n\`\`\`dotenv\n${settings}\n\`\`\`\n`
  )
}
