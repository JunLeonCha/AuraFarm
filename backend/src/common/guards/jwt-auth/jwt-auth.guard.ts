import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  Inject,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../../prisma/prisma.service.js';
import type { AuthenticatedRequest } from '../../../application/types.js';
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    @Inject(JwtService) private readonly jwt: JwtService,
    @Inject(PrismaService) private readonly db: PrismaService,
  ) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const match = /^Bearer ([^\s]+)$/.exec(request.headers.authorization ?? '');
    if (!match) throw new UnauthorizedException('Authentification requise');
    try {
      const claims = await this.jwt.verifyAsync<{ sub: string }>(match[1]!, {
        secret: process.env.JWT_ACCESS_SECRET,
        algorithms: ['HS256'],
      });
      const user = await this.db.user.findUnique({
        where: { id: claims.sub },
        select: { id: true, email: true, role: true, isActive: true },
      });
      if (!user?.isActive) throw new Error('inactive');
      request.user = user;
      return true;
    } catch {
      throw new UnauthorizedException('Session expirée ou invalide');
    }
  }
}
