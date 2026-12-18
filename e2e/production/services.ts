import {
  adminPort,
  adminUrl,
  type AppName,
  type ServiceName,
  studentPort,
  studentUrl
} from './config.ts'

export interface Service {
  name: ServiceName
  image: string
  environment?: Record<string, string>
  publish?: { host: number; container: number }
}

const databasePassword = 'pdf-ci'

export function imageName(app: AppName) {
  return `localhost/phddz-pdf-${app}`
}

export const database: Service = {
  name: 'db',
  image: 'docker.io/library/postgres:17-alpine',
  environment: { POSTGRES_PASSWORD: databasePassword }
}

export const api: Service = {
  name: 'api',
  image: imageName('api'),
  environment: {
    AUTO_MIGRATE: 'true',
    DATABASE_URL: `postgresql://postgres:${databasePassword}@db:5432/postgres`,
    STORAGE_ROOT: '/app/storage',
    BETTER_AUTH_URL: adminUrl,
    ALLOWED_ORIGINS: `${adminUrl},${studentUrl}`,
    BETTER_AUTH_SECRET: 'isolated_preview_test_only_secret_for_ci'
  }
}

export const admin: Service = {
  name: 'admin',
  image: imageName('admin'),
  publish: { host: adminPort, container: 8080 }
}

export const student: Service = {
  name: 'student',
  image: imageName('student'),
  publish: { host: studentPort, container: 4321 },
  environment: {
    API_INTERNAL_URL: 'http://api:4000',
    PUBLIC_SITE_URL: studentUrl
  }
}
