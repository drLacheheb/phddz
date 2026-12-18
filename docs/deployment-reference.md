# Deploy PhDDZ with GHCR and Dokploy

The VPS pulls the three application images. It needs Docker Compose, Dokploy, persistent disk space, and connectivity to GHCR and Docker Hub. Keep automatic deployment disabled. CI publishes images; a project operator chooses when to deploy.

## 1. Check the server and access

- The stack supports Linux **AMD64** (`x86_64`) and **ARM64** (`aarch64` or `arm64`). Check `uname -m` if unsure. Docker selects the matching image automatically from the same tag or index digest. Leave `platform` unset in Compose.
- Confirm available CPU, memory and disk with the VPS owner. The six container memory limits total about 2.31 GiB. Allow additional capacity for the OS, Dokploy, other projects, images, PostgreSQL and the PDF collection.
- Confirm you trust the server administrators with the data and credentials. Use a dedicated project and restrict access to its environment, shell, logs and backups.
- Reserve two hostnames. The examples use `example.com` for Student and `admin.example.com` for Admin. Point their DNS records at the VPS and allow Traefik to handle HTTPS on ports 80 and 443. Avoid stale IPv6 records.
- Protect `main` and release tags. Require the shared checks and both native production jobs in branch protection. Restrict who can change the publishing workflow and push `v*` tags. Keep production secrets out of Git, build arguments, CI artifacts and logs.

## 2. Create and choose a verified release

### Set up Release Please once

Under **Settings → Actions → General → Workflow permissions**, enable **Allow GitHub Actions to create and approve pull requests**. The default workflow permissions can stay read-only. The [Release Please workflow](../.github/workflows/release-please.yml) requests the permissions needed to manage releases, labels and pull requests. It uses the built-in `GITHUB_TOKEN`. The workflow never approves or merges its own pull request.

### Review a release

1. Merge changes into `main` using [Conventional Commits](git-commit-guidelines.md). Google's Release Please maintains one release pull request for the whole project. Its `simple` strategy updates `version.txt` and generates `CHANGELOG.md`. The starting `0.0.0` is a placeholder; the first proposed release is `1.0.0`. After that, `fix:` and `perf:` propose a patch and `feat:` proposes a minor release. Changes such as `docs:` or `test:` alone generally do not open a release PR.
2. Review the version and release notes. Approve any pending CI runs for the bot's PR in GitHub. If checks are missing, close and reopen the PR as a maintainer to trigger the pull request workflow. Wait for the checks to pass and merge when ready. Leave the generated title, body and release labels intact.
3. Release Please creates the tag and GitHub release. Since releases created by `GITHUB_TOKEN` do not trigger other release workflows, a separate job explicitly starts CI on that tag. Wait for the **tag's CI run** to finish before deploying. The `main` run verifies changes independently.

### Publication rules

The [CI workflow](../.github/workflows/ci.yml) runs formatting, lint, types, unit tests, builds, browser tests, PDF tests and Lighthouse in parallel with the native AMD64 and ARM64 jobs. Each native runner builds each application once, tests local storage, then runs the same images with PostgreSQL, Redis and RustFS and verifies persistence after container recreation.

| Trigger in `drLacheheb/phddz`                    | GHCR result                                        |
| ------------------------------------------------ | -------------------------------------------------- |
| Pull request or push to `main`                   | Verification only                                  |
| Bare tag push, draft or prerelease               | No publication                                     |
| Published stable GitHub release such as `v1.2.3` | All three images tagged `1.2.3` after verification |

CI verifies that the selected tag has a matching published, stable GitHub release. A manually published stable release also triggers CI. Each native release job uploads its three tested images to an Actions artifact retained for one day. Repository readers can download these artifacts. Treat all image contents as public.

If a release was created but its CI run did not start, or the artifacts expired, restart verification at the exact released tag, for example `gh workflow run ci.yml --ref v1.2.3`. Rerunning publication can update the image digests. Record the values from the latest successful run. Never move a release tag to include a fix; create a new patch release.

Only the [publishing job](../.github/workflows/publish-images.yml) requests `packages: write`. It waits for the shared checks and both native jobs to pass, downloads both artifacts from that run and checks their integrity. The [release scripts](../scripts/release/) recheck publication status and ensure the tag still points to the tested commit. For all six images, the publisher checks the platform, source, revision and application name before writing to GHCR. Docker Buildx merges the two tested manifests for each application directly from their OCI layouts. The publisher reads each index back and checks both platform digests before reporting the release.

- `ghcr.io/drlacheheb/phddz-api`
- `ghcr.io/drlacheheb/phddz-admin`
- `ghcr.io/drlacheheb/phddz-student`

GitHub supplies `GITHUB_TOKEN` for this job. If a package already exists, check that the repository has write access to it. In GitHub Packages, check visibility for all three packages. For private packages, configure Dokploy's registry login for `ghcr.io` with a dedicated GitHub username and a classic personal access token with `read:packages` and read access to those packages. Store it in the registry settings only. Public packages can be pulled anonymously.

**Wait for a successful publish job.** A failed or cancelled run can leave a partial set of tags. Copy the four values from the Actions summary as a set:

```dotenv
IMAGE_TAG=1.2.3
API_DIGEST=sha256:<api-index-hash>
ADMIN_DIGEST=sha256:<admin-index-hash>
STUDENT_DIGEST=sha256:<student-index-hash>
```

`IMAGE_TAG` is required. The three digest variables are optional in Compose but recommended for production. Tags can move on a rerun. Use the **multi-platform index digests** from the summary to pin both architectures. An individual platform digest would restrict that service to a single architecture. Save all four values and the matching Compose file for rollback. Never carry old digests into a new release.

## 3. Create the Dokploy service

1. Create a **Docker Compose** service in a dedicated Dokploy project. Use the raw contents of [`docker-compose.dokploy.yml`](../docker-compose.dokploy.yml) from the chosen revision. No repository checkout or build is required on the VPS. Alternatively, use that exact file path from the matching revision with automatic deployments disabled.
2. Confirm the external `dokploy-network` exists. Keep the project name stable: Compose uses it to identify its persistent volumes. Start with the default one replica per application.
3. Enter the four release values above and the following settings in Dokploy's environment editor. Replace every placeholder and both example domains.

```dotenv
POSTGRES_PASSWORD=<independent-random-hex-value>
S3_ACCESS_KEY_ID=<independent-20-character-hex-value>
S3_SECRET_ACCESS_KEY=<independent-40-character-hex-value>
BETTER_AUTH_SECRET=<independent-random-hex-value>
BETTER_AUTH_URL=https://admin.example.com
PUBLIC_SITE_URL=https://example.com
ALLOWED_ORIGINS=https://example.com,https://admin.example.com
```

Generate separate values with a password manager or `openssl rand -hex 32` for PostgreSQL and Better Auth. Use `openssl rand -hex 10` and `openssl rand -hex 20` for the two RustFS values. Hex avoids reserved characters in the database URL. Keep the secrets stable on subsequent deploys. Changing `POSTGRES_PASSWORD` in Compose alone does not rotate the password in an initialized database.

The stack uses the bundled PostgreSQL 17, Redis 7 and RustFS 1.0.7 images pinned by digest. Review upstream security updates regularly and test new digests in CI. The API applies migrations at startup and creates the default `phddz` bucket on first upload. Redis holds cache, session and rate-limit data. Persistent application data lives in `postgres_data` and `rustfs_data`.

## 4. Protect the first administrator

**On an empty database, the first successful `POST /api/setup/admin` creates the administrator.** Protect the entire Admin service, including `/api/`, before starting it. A secret hostname alone provides no protection.

1. Arrange a private route or an HTTPS route restricted to your IP or VPN before first access. Check that other projects on the shared proxy network cannot directly reach the uninitialized Admin service. If the VPS hosts untrusted workloads, have the operator isolate the initial setup network first.
2. Deploy with public access blocked. Wait for all six services to be healthy. Verify the restricted route is denied from an unauthorized client.
3. On the protected Admin hostname, open `/setup` and create your account with a unique password. Confirm `/api/setup/status` returns `{"needsSetup":false}` and verify sign-in. Stop if a fresh deployment unexpectedly reports setup already complete.
4. Configure the final routes below with HTTPS. Keep the Admin restriction where practical. Only the two frontends should receive public traffic.

| Host                | Compose service | Container port |
| ------------------- | --------------- | -------------: |
| `example.com`       | `student`       |           4321 |
| `admin.example.com` | `admin`         |           8080 |

Keep API port 4000, PostgreSQL 5432, Redis 6379 and RustFS 9000/9001 private. No separate API domain is needed.

## 5. Verify, back up and roll back

- Check HTTPS redirects, Admin `/healthz` and `/api/health`, Student `/robots.txt`, canonical links and the sitemap. Confirm login, logout and secure cookies. Verify proxy headers provide reliable client addresses for rate limiting and that the proxy strips untrusted forwarded headers.
- Publish a sample PDF, preview and download it from Student, then verify a contribution reaches the Admin inbox. Recheck persistence after a controlled restart. Ensure the server has adequate free space and monitor service health.
- Before accepting real data, schedule encrypted off-server backups of PostgreSQL and the RustFS objects. Pause writes for a coordinated snapshot or backup, and test restoring the pair into an isolated project. Keep a secure copy of the corresponding configuration and credentials.
- Before an upgrade, record the current four release values, review migrations and take a fresh backup. Update all four values and the Compose configuration together, redeploy manually, then repeat the checks.
- For a compatible schema, restore the previous release values and Compose configuration and redeploy. For incompatible migrations, stop writes and restore the matching database and object backups in an isolated recovery environment before switching traffic. Never remove production volumes during a rollback.
