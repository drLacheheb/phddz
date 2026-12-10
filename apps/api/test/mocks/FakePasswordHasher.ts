import type { IPasswordHasher } from '../../src/application/ports/IPasswordHasher'

export class FakePasswordHasher implements IPasswordHasher {
  hash(password: string): Promise<string> {
    return Promise.resolve(`hashed:${password}`)
  }
}
