import { execFile } from 'node:child_process'
import process from 'node:process'
import { promisify } from 'node:util'

const execute = promisify(execFile)
export const repository = 'drLacheheb/phddz'

export function deploymentTag(ref: string, sha: string): string {
  if (!/^[a-f0-9]{40}$/.test(sha)) {
    throw new Error('Expected a full Git commit SHA')
  }
  const release = /^refs\/tags\/v((?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*))$/.exec(ref)
  if (!release?.[1] || release[1].length > 128) {
    throw new Error('Only stable vMAJOR.MINOR.PATCH tags can publish images')
  }
  return release[1]
}

interface GitHubRelease {
  sha: string
  tagName: string
  isDraft?: boolean
  isPrerelease?: boolean
  publishedAt: string | null
}

export async function publishedVersion(ref: string, sha: string, lookup = githubRelease) {
  const version = deploymentTag(ref, sha)
  const tag = `v${version}`
  const release = await lookup(tag)
  if (
    release.tagName !== tag ||
    release.sha !== sha ||
    release.isDraft !== false ||
    release.isPrerelease !== false ||
    !release.publishedAt
  ) {
    throw new Error(`Expected a published stable GitHub release for ${tag} at ${sha}`)
  }
  return version
}

export async function githubRelease(tag: string): Promise<GitHubRelease> {
  const { stdout } = await execute('gh', [
    'release',
    'view',
    tag,
    '--repo',
    repository,
    '--json',
    'tagName,isDraft,isPrerelease,publishedAt'
  ])
  // Resolve the tag itself (including annotated tags); targetCommitish may be a branch.
  const commit = await execute('gh', [
    'api',
    `repos/${repository}/commits/tags/${tag}`,
    '--jq',
    '.sha'
  ])
  return { ...(JSON.parse(stdout) as GitHubRelease), sha: commit.stdout.trim() }
}

export function releaseContext(env = process.env) {
  const { GITHUB_EVENT_NAME, GITHUB_REPOSITORY, GITHUB_REF, GITHUB_SHA } = env
  if (
    (GITHUB_EVENT_NAME !== 'release' && GITHUB_EVENT_NAME !== 'workflow_dispatch') ||
    GITHUB_REPOSITORY !== repository ||
    !GITHUB_REF ||
    !GITHUB_SHA
  ) {
    throw new Error('Publishing requires the PhDDZ release workflow')
  }
  return { ref: GITHUB_REF, sha: GITHUB_SHA }
}

if (import.meta.main) {
  const { ref, sha } = releaseContext()
  await publishedVersion(ref, sha)
}
