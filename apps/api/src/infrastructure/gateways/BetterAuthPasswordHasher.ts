import { hashPassword } from 'better-auth/crypto'

import type { IPasswordHasher } from '../../application/ports/IPasswordHasher'

export class BetterAuthPasswordHasher implements IPasswordHasher {
  hash(password: string): Promise<string> {
    return hashPassword(password)
  }
}
