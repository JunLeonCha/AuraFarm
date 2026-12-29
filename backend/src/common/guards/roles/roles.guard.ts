import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  Inject,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequest } from '../../../application/types.js';
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<string[]>('roles', [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles?.length) return true;
    if (
      !roles.includes(
        context.switchToHttp().getRequest<AuthenticatedRequest>().user?.role,
      )
    )
      throw new ForbiddenException('Accès administrateur requis');
    return true;
  }
}
