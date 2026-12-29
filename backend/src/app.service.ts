import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service.js';
@Injectable()
export class AppService {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  async health() {
    await this.db.$queryRaw`SELECT 1`;
    return { status: 'ok', database: 'up', service: 'aura-api' };
  }
}
