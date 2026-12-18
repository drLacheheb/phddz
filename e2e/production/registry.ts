import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execute = promisify(execFile)
const apps = ['api', 'admin', 'student'] as const
const architectures = ['amd64', 'arm64'] as const
const registry = 'ghcr.io/drlacheheb/phddz'
const source = 'https://github.com/drLacheheb/phddz'
const digestPattern = /^sha256:[a-f0-9]{64}$/

interface Release {
  ref: string
  sha: string
  directory: string
}

export function deploymentTag(ref: string, sha: string): string {
  if (!/^[a-f0-9]{40}$/.test(sha)) {
    throw new Error('Expected a full Git commit SHA')
  }
  if (ref === 'refs/heads/main') {
    return `sha-${sha}`
  }
  const release = /^refs\/tags\/v((?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*))$/.exec(ref)
  if (!release?.[1] || release[1].length > 128) {
    throw new Error('Only main and stable vMAJOR.MINOR.PATCH tags can publish images')
  }
  return release[1]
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
  for (const arch of architectures) {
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

export async function publishImages(release: Release, run = imagetools) {
  const tag = deploymentTag(release.ref, release.sha)
  const images = []
  // Inspect both artifacts in full before the first registry write.
  for (const app of apps) {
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
