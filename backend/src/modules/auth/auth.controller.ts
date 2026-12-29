import {
  Body,
  Controller,
  Get,
  Inject,
  Post,
  Req,
  Res,
  UseGuards,
  ForbiddenException,
  HttpCode,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service.js';
import { LoginDto, RegisterDto } from '../../application/dtos.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth/jwt-auth.guard.js';
import type { AuthenticatedRequest } from '../../application/types.js';
import { settings } from '../../application/config.js';

const cookieName = 'aura_refresh';
const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/api/v1/auth',
  maxAge: 7 * 86400000,
});
@ApiTags('Authentification')
@Controller('auth')
export class AuthController {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}
  private respond(
    session: Awaited<ReturnType<AuthService['login']>>,
    response: Response,
  ) {
    response.cookie(cookieName, session.refreshToken, cookieOptions());
    return { accessToken: session.accessToken, user: session.user };
  }
  private assertOrigin(request: Request) {
    if (request.headers.origin !== settings.webOrigin)
      throw new ForbiddenException('Origine de la requête interdite');
  }
  @Post('register')
  @Throttle({ default: { limit: 6, ttl: 60000 } })
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.respond(await this.auth.register(dto), response);
  }
  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 12, ttl: 60000 } })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.respond(await this.auth.login(dto), response);
  }
  @Post('refresh')
  @HttpCode(200)
  @Throttle({ default: { limit: 120, ttl: 60000 } })
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    this.assertOrigin(request);
    return this.respond(
      await this.auth.refresh(
        (request.cookies as Record<string, string> | undefined)?.[cookieName],
      ),
      response,
    );
  }
  @Post('logout')
  @HttpCode(200)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    this.assertOrigin(request);
    const result = await this.auth.logout(
      (request.cookies as Record<string, string> | undefined)?.[cookieName],
    );
    response.clearCookie(cookieName, { ...cookieOptions(), maxAge: undefined });
    return result;
  }
  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  me(@Req() request: AuthenticatedRequest) {
    return this.auth.me(request.user.id);
  }
}
