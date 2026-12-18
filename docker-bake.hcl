variable "TARGET_ARCH" {}
variable "GITHUB_SHA" {}
variable "GITHUB_REPOSITORY" {}

target "default" {
  matrix = {
    app = ["api", "admin", "student"]
  }
  name       = app
  context    = "."
  dockerfile = "Dockerfile.${app}"
  platforms  = ["linux/${TARGET_ARCH}"]
  tags       = ["localhost/phddz-pdf-${app}:latest"]
  labels = {
    "org.opencontainers.image.source"   = "https://github.com/${GITHUB_REPOSITORY}"
    "org.opencontainers.image.revision" = GITHUB_SHA
    "org.opencontainers.image.title"    = "phddz-${app}"
  }
  cache-from = ["type=gha,scope=phddz-${app}-${TARGET_ARCH}"]
  cache-to   = ["type=gha,scope=phddz-${app}-${TARGET_ARCH},mode=max"]
  # One archive supports both Docker load and Buildx's OCI layout reader.
  output = ["type=docker,oci-mediatypes=true,dest=dist/${app}.tar"]
}
