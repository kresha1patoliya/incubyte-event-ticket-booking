import { ConflictError, UnauthorizedError } from '../domain/errors.js';
import type { UserRecord, UserRole } from '../domain/types.js';
import type { IUserRepository } from '../repositories/interfaces.js';
import type { IPasswordHasher } from './passwordHasher.js';
import type { ITokenService } from './tokenService.js';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: Date;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
}

function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

/**
 * Handles user registration and credential verification.
 */
export class AuthService {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly passwordHasher: IPasswordHasher,
    private readonly tokenService: ITokenService,
  ) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const normalizedName = input.name.trim();

    const existing = await this.userRepository.findByEmail(normalizedEmail);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await this.passwordHasher.hash(input.password);

    // Public registration always assigns standard USER privileges regardless of payload.
    const createdUser = await this.userRepository.create({
      name: normalizedName,
      email: normalizedEmail,
      passwordHash,
      role: 'USER',
    });

    const token = this.tokenService.sign({
      id: createdUser.id,
      email: createdUser.email,
      role: createdUser.role,
    });

    return {
      user: toPublicUser(createdUser),
      token,
    };
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const user = await this.userRepository.findByEmail(normalizedEmail);

    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const passwordMatches = await this.passwordHasher.compare(
      input.password,
      user.passwordHash,
    );
    if (!passwordMatches) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const token = this.tokenService.sign({
      id: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      user: toPublicUser(user),
      token,
    };
  }
}
