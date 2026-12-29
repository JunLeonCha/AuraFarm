import {
  Inject,
  Injectable,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import * as argon2 from 'argon2';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { RegisterDto, LoginDto } from '../../application/dtos.js';

const publicUser = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
} as const;
const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');
@Injectable()
export class AuthService {
  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(JwtService) private readonly jwt: JwtService,
  ) {}
  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();
    if (await this.db.user.findUnique({ where: { email } }))
      throw new ConflictException('Impossible de créer ce compte');
    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });
    const user = await this.db.user.create({
      data: {
        email,
        passwordHash,
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
        role: 'CUSTOMER',
      },
      select: publicUser,
    });
    return this.issue(user, randomUUID());
  }
  async login(dto: LoginDto) {
    const user = await this.db.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
    });
    // Even absent accounts perform Argon2 work to reduce account enumeration through timing.
    const valid = user
      ? await argon2.verify(user.passwordHash, dto.password)
      : (await argon2.hash(dto.password, { type: argon2.argon2id }), false);
    if (!user?.isActive || !valid)
      throw new UnauthorizedException('Identifiants invalides');
    return this.issue(
      {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
      randomUUID(),
    );
  }
  private async issue(
    user: {
      id: string;
      email: string;
      firstName: string;
      lastName: string;
      role: string;
    },
    familyId: string,
  ) {
    const refreshToken = randomBytes(48).toString('base64url');
    await this.db.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        familyId,
        expiresAt: new Date(Date.now() + 7 * 86400000),
      },
    });
    const accessToken = await this.jwt.signAsync(
      { sub: user.id },
      {
        secret: process.env.JWT_ACCESS_SECRET!,
        expiresIn: '15m',
        algorithm: 'HS256',
      },
    );
    return { accessToken, user, refreshToken };
  }
  async refresh(token: string | undefined) {
    if (!token) throw new UnauthorizedException('Session expirée');
    const tokenHash = hashToken(token);
    const existing = await this.db.refreshToken.findUnique({
      where: { tokenHash },
    });
    if (!existing) throw new UnauthorizedException('Session expirée');
    if (existing.revokedAt) {
      await this.db.refreshToken.updateMany({
        where: { familyId: existing.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Session révoquée');
    }
    const refreshToken = randomBytes(48).toString('base64url');
    const user = await this.db.transaction(async (tx) => {
      const changed = await tx.refreshToken.updateMany({
        where: {
          id: existing.id,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: { revokedAt: new Date() },
      });
      if (!changed.count) throw new UnauthorizedException('Session expirée');
      const owner = await tx.user.findUnique({
        where: { id: existing.userId },
        select: { ...publicUser, isActive: true },
      });
      if (!owner?.isActive) throw new UnauthorizedException('Session expirée');
      await tx.refreshToken.create({
        data: {
          userId: owner.id,
          tokenHash: hashToken(refreshToken),
          familyId: existing.familyId,
          expiresAt: new Date(Date.now() + 7 * 86400000),
        },
      });
      const { isActive: _, ...safe } = owner;
      return safe;
    });
    const accessToken = await this.jwt.signAsync(
      { sub: user.id },
      {
        secret: process.env.JWT_ACCESS_SECRET!,
        expiresIn: '15m',
        algorithm: 'HS256',
      },
    );
    return { accessToken, user, refreshToken };
  }
  async logout(token: string | undefined) {
    if (token)
      await this.db.refreshToken.updateMany({
        where: { tokenHash: hashToken(token), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    return { message: 'Déconnexion effectuée' };
  }
  me(id: string) {
    return this.db.user.findUniqueOrThrow({
      where: { id },
      select: publicUser,
    });
  }
}
