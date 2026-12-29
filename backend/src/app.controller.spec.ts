import { describe, it, expect } from 'vitest';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
describe('AppController', () => {
  it('retourne uniquement la santé publique du service', async () => {
    const service = {
      health: async () => ({
        status: 'ok',
        database: 'up',
        service: 'aura-api',
      }),
    } as AppService;
    expect(await new AppController(service).health()).toEqual({
      status: 'ok',
      database: 'up',
      service: 'aura-api',
    });
  });
});
