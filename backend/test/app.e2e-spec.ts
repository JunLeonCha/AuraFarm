import { describe, it, expect } from 'vitest';
import { AppService } from '../src/app.service.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
describe('Health readiness boundary', () => {
  it('ne présente pas une base indisponible comme saine', async () => {
    const db = {
      $queryRaw: async () => {
        throw new Error('database unavailable');
      },
    } as unknown as PrismaService;
    await expect(new AppService(db).health()).rejects.toThrow(
      'database unavailable',
    );
  });
});
